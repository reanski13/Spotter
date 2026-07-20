import { supabase } from '../lib/supabase';

const PROGRESS_COLUMNS = `
  progress_id,
  user_id,
  record_date,
  body_weight,
  bmi_value,
  notes,
  created_at
`;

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

const PERSONAL_RECORD_COLUMNS = `
  record_id,
  user_id,
  exercise_id,
  record_type,
  record_value,
  record_unit,
  record_date,
  notes,
  created_at,
  updated_at,
  exercises (
    exercise_id,
    exercise_name,
    muscle_group,
    equipment_needed,
    difficulty_level
  )
`;

const VALID_PERSONAL_RECORD_TYPES = [
  'Max Weight',
  'Max Reps',
  'Best Time',
  'Longest Duration',
];

export function calculateBmi(bodyWeightKg, heightCm) {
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

function validateProgressPayload(payload) {
  if (!payload.user_id) {
    throw new Error('User ID is required.');
  }

  if (!payload.record_date) {
    throw new Error('Record date is required.');
  }

  if (
    payload.body_weight === '' ||
    !Number.isFinite(Number(payload.body_weight)) ||
    Number(payload.body_weight) <= 0
  ) {
    throw new Error('Body weight must be greater than zero.');
  }

  if (
    payload.height_cm === '' ||
    !Number.isFinite(Number(payload.height_cm)) ||
    Number(payload.height_cm) <= 0
  ) {
    throw new Error(
      'Please set your height in your profile before adding progress records.'
    );
  }
}

function validatePersonalRecordPayload(payload) {
  if (!payload.user_id) {
    throw new Error('User ID is required.');
  }

  if (!payload.exercise_id) {
    throw new Error('Please select an exercise.');
  }

  if (
    !payload.record_type ||
    !VALID_PERSONAL_RECORD_TYPES.includes(payload.record_type)
  ) {
    throw new Error('Please select a valid personal record type.');
  }

  if (
    payload.record_value === '' ||
    !Number.isFinite(Number(payload.record_value)) ||
    Number(payload.record_value) <= 0
  ) {
    throw new Error('Record value must be greater than zero.');
  }

  if (!payload.record_unit?.trim()) {
    throw new Error('Record unit is required.');
  }

  if (!payload.record_date) {
    throw new Error('Record date is required.');
  }
}

function normalizePersonalRecord(record) {
  return {
    ...record,
    exercise: record.exercises ?? null,
  };
}

async function getLatestProgressRecord(userId) {
  const { data, error } = await supabase
    .from('progress_records')
    .select(PROGRESS_COLUMNS)
    .eq('user_id', userId)
    .order('record_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1);

  if (error) {
    throw new Error(error.message);
  }

  return data?.[0] ?? null;
}

async function syncProfileWeightFromProgress(userId) {
  const latestRecord = await getLatestProgressRecord(userId);

  const { error } = await supabase
    .from('profiles')
    .update({
      weight_kg: latestRecord
        ? Number(latestRecord.body_weight)
        : null,
    })
    .eq('user_id', userId);

  if (error) {
    throw new Error(
      `Progress saved, but Profile synchronization failed: ${error.message}`
    );
  }

  return latestRecord;
}

export async function getProgressProfile(userId) {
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

export async function getUserProgressRecords(userId) {
  if (!userId) {
    throw new Error(
      'User ID is required to fetch progress records.'
    );
  }

  const { data, error } = await supabase
    .from('progress_records')
    .select(PROGRESS_COLUMNS)
    .eq('user_id', userId)
    .order('record_date', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function createProgressRecord(payload) {
  validateProgressPayload(payload);

  const bmiValue = calculateBmi(
    payload.body_weight,
    payload.height_cm
  );

  if (!bmiValue) {
    throw new Error(
      'BMI could not be calculated. Please check your height and weight.'
    );
  }

  const { data, error } = await supabase
    .from('progress_records')
    .insert({
      user_id: payload.user_id,
      record_date: payload.record_date,
      body_weight: Number(payload.body_weight),
      bmi_value: bmiValue,
      notes: payload.notes?.trim() || null,
    })
    .select(PROGRESS_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  await syncProfileWeightFromProgress(payload.user_id);

  return data;
}

export async function updateProgressRecord(progressId, payload) {
  if (!progressId) {
    throw new Error('Progress record ID is required.');
  }

  validateProgressPayload(payload);

  const bmiValue = calculateBmi(
    payload.body_weight,
    payload.height_cm
  );

  if (!bmiValue) {
    throw new Error(
      'BMI could not be calculated. Please check your height and weight.'
    );
  }

  const { data, error } = await supabase
    .from('progress_records')
    .update({
      record_date: payload.record_date,
      body_weight: Number(payload.body_weight),
      bmi_value: bmiValue,
      notes: payload.notes?.trim() || null,
    })
    .eq('progress_id', progressId)
    .eq('user_id', payload.user_id)
    .select(PROGRESS_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  await syncProfileWeightFromProgress(payload.user_id);

  return data;
}

export async function deleteProgressRecord(progressId, userId) {
  if (!progressId || !userId) {
    throw new Error(
      'Progress record ID and user ID are required.'
    );
  }

  const { error } = await supabase
    .from('progress_records')
    .delete()
    .eq('progress_id', progressId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message);
  }

  await syncProfileWeightFromProgress(userId);

  return true;
}

export async function getUserPersonalRecords(userId) {
  if (!userId) {
    throw new Error(
      'User ID is required to fetch personal records.'
    );
  }

  const { data, error } = await supabase
    .from('personal_records')
    .select(PERSONAL_RECORD_COLUMNS)
    .eq('user_id', userId)
    .order('record_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(normalizePersonalRecord);
}

export async function createPersonalRecord(payload) {
  validatePersonalRecordPayload(payload);

  const { data, error } = await supabase
    .from('personal_records')
    .insert({
      user_id: payload.user_id,
      exercise_id: payload.exercise_id,
      record_type: payload.record_type,
      record_value: Number(payload.record_value),
      record_unit: payload.record_unit.trim(),
      record_date: payload.record_date,
      notes: payload.notes?.trim() || null,
    })
    .select(PERSONAL_RECORD_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return normalizePersonalRecord(data);
}

export async function updatePersonalRecord(recordId, payload) {
  if (!recordId) {
    throw new Error('Personal record ID is required.');
  }

  validatePersonalRecordPayload(payload);

  const { data, error } = await supabase
    .from('personal_records')
    .update({
      exercise_id: payload.exercise_id,
      record_type: payload.record_type,
      record_value: Number(payload.record_value),
      record_unit: payload.record_unit.trim(),
      record_date: payload.record_date,
      notes: payload.notes?.trim() || null,
    })
    .eq('record_id', recordId)
    .eq('user_id', payload.user_id)
    .select(PERSONAL_RECORD_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return normalizePersonalRecord(data);
}

export async function deletePersonalRecord(recordId, userId) {
  if (!recordId || !userId) {
    throw new Error(
      'Personal record ID and user ID are required.'
    );
  }

  const { error } = await supabase
    .from('personal_records')
    .delete()
    .eq('record_id', recordId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message);
  }

  return true;
}