import { supabase } from '../lib/supabase';

export async function registerUser({ fullName, email, password, fitnessGoal }) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        fitness_goal: fitnessGoal,
      },
    },
  });

  if (error) {
    throw new Error(error.message);
  }

  const user = data.user;

  if (!user) {
    throw new Error('Registration failed. Please try again.');
  }

  const { error: profileError } = await supabase.from('profiles').upsert(
    {
      user_id: user.id,
      full_name: fullName,
      email,
      fitness_goal: fitnessGoal,
      experience_level: null,
      height_cm: null,
      weight_kg: null,
    },
    {
      onConflict: 'user_id',
    }
  );

  if (profileError) {
    throw new Error(profileError.message);
  }

  if (data.session) {
    localStorage.setItem('spotter_auth', 'true');
  }

  return data;
}

export async function loginUser({ email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    localStorage.removeItem('spotter_auth');
    throw new Error(error.message);
  }

  if (!data.session || !data.user) {
    localStorage.removeItem('spotter_auth');
    throw new Error('Login succeeded but no active session was created.');
  }

  localStorage.setItem('spotter_auth', 'true');

  return data;
}

export async function logoutUser() {
  const { error } = await supabase.auth.signOut();

  localStorage.removeItem('spotter_auth');

  if (error) {
    throw new Error(error.message);
  }

  return true;
}

export async function getCurrentSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    console.error('Get current session error:', error.message);
    localStorage.removeItem('spotter_auth');
    return null;
  }

  if (!data.session) {
    localStorage.removeItem('spotter_auth');
    return null;
  }

  localStorage.setItem('spotter_auth', 'true');

  return data.session;
}

export async function getCurrentUser() {
  const session = await getCurrentSession();

  if (session?.user) {
    return session.user;
  }

  return null;
}

export async function waitForCurrentUser(maxRetries = 10, delayMs = 150) {
  for (let attempt = 0; attempt < maxRetries; attempt += 1) {
    const user = await getCurrentUser();

    if (user) {
      return user;
    }

    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  return null;
}