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

const PROGRESS_COLUMNS = `
  progress_id,
  user_id,
  record_date,
  body_weight,
  bmi_value,
  notes,
  created_at
`;

function getLocalIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function calculateBmi(bodyWeightKg, heightCm) {
  const weight = Number(bodyWeightKg);
  const height = Number(heightCm);

  if (
    !Number.isFinite(weight) ||
    !Number.isFinite(height) ||
    weight <= 0 ||
    height <= 0
  ) {
    return null;
  }

  const heightMeters = height / 100;

  return Number(
    (weight / (heightMeters * heightMeters)).toFixed(1)
  );
}

async function syncProfileToLatestProgress({
  userId,
  weightKg,
  heightCm,
}) {
  const weight = Number(weightKg);
  const height = Number(heightCm);

  if (
    !userId ||
    !Number.isFinite(weight) ||
    weight <= 0 ||
    !Number.isFinite(height) ||
    height <= 0
  ) {
    return null;
  }

  const bmiValue = calculateBmi(weight, height);

  const { data: records, error: fetchError } = await supabase
    .from('progress_records')
    .select(PROGRESS_COLUMNS)
    .eq('user_id', userId)
    .order('record_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1);

  if (fetchError) {
    throw new Error(
      `Profile saved, but progress synchronization failed: ${fetchError.message}`
    );
  }

  const latestRecord = records?.[0] ?? null;

  if (latestRecord) {
    const { data, error } = await supabase
      .from('progress_records')
      .update({
        body_weight: weight,
        bmi_value: bmiValue,
      })
      .eq('progress_id', latestRecord.progress_id)
      .eq('user_id', userId)
      .select(PROGRESS_COLUMNS)
      .single();

    if (error) {
      throw new Error(
        `Profile saved, but progress synchronization failed: ${error.message}`
      );
    }

    return data;
  }

  const { data, error } = await supabase
    .from('progress_records')
    .insert({
      user_id: userId,
      record_date: getLocalIsoDate(),
      body_weight: weight,
      bmi_value: bmiValue,
      notes: 'Weight synchronized from Profile.',
    })
    .select(PROGRESS_COLUMNS)
    .single();

  if (error) {
    throw new Error(
      `Profile saved, but progress synchronization failed: ${error.message}`
    );
  }

  return data;
}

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

  const heightCm =
    profileData.height_cm === null ||
    profileData.height_cm === undefined ||
    profileData.height_cm === ''
      ? null
      : Number(profileData.height_cm);

  const weightKg =
    profileData.weight_kg === null ||
    profileData.weight_kg === undefined ||
    profileData.weight_kg === ''
      ? null
      : Number(profileData.weight_kg);

  if (
    heightCm !== null &&
    (!Number.isFinite(heightCm) || heightCm <= 0)
  ) {
    throw new Error('Height must be greater than zero.');
  }

  if (
    weightKg !== null &&
    (!Number.isFinite(weightKg) || weightKg <= 0)
  ) {
    throw new Error('Weight must be greater than zero.');
  }

  const payload = {
    user_id: userId,
    full_name: profileData.full_name?.trim() || null,
    email: profileData.email?.trim() || null,
    fitness_goal: profileData.fitness_goal || null,
    experience_level: profileData.experience_level || null,
    height_cm: heightCm,
    weight_kg: weightKg,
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

  await syncProfileToLatestProgress({
    userId,
    weightKg: data.weight_kg,
    heightCm: data.height_cm,
  });

  return data;
}