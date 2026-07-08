import { supabase } from '../lib/supabase';

const PROFILE_COLUMNS = `
  user_id,
  full_name,
  email,
  fitness_goal,
  experience_level,
  height_cm,
  weight_kg,
  created_at
`;

export async function getUserProfile(userId) {
  if (!userId) {
    throw new Error('User ID is required to fetch profile.');
  }

  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function updateUserProfile(userId, profileData) {
  if (!userId) {
    throw new Error('User ID is required to update profile.');
  }

  const payload = {
    user_id: userId,
    full_name: profileData.full_name,
    email: profileData.email,
    fitness_goal: profileData.fitness_goal,
    experience_level: profileData.experience_level,
    height_cm: profileData.height_cm,
    weight_kg: profileData.weight_kg,
  };

  const { data, error } = await supabase
    .from('profiles')
    .upsert(payload, {
      onConflict: 'user_id',
    })
    .select(PROFILE_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}