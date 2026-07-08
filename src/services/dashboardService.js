import { supabase } from '../lib/supabase';

export async function getDashboardProfile(userId) {
  if (!userId) {
    throw new Error('User ID is required to fetch dashboard profile.');
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, full_name, email, fitness_goal, experience_level, height_cm, weight_kg, created_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function getRecentWorkouts(userId, limit = 3) {
  if (!userId) {
    return [];
  }

  const { data, error } = await supabase
    .from('workouts')
    .select('workout_id, workout_title, workout_date, notes, created_at')
    .eq('user_id', userId)
    .order('workout_date', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Failed to fetch recent workouts:', error.message);
    return [];
  }

  return data ?? [];
}

export async function getUpcomingSchedules(userId, limit = 3) {
  if (!userId) {
    return [];
  }

  const today = new Date().toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('workout_schedules')
    .select('schedule_id, workout_title, scheduled_date, status, created_at')
    .eq('user_id', userId)
    .gte('scheduled_date', today)
    .order('scheduled_date', { ascending: true })
    .limit(limit);

  if (error) {
    console.error('Failed to fetch upcoming schedules:', error.message);
    return [];
  }

  return data ?? [];
}

export async function getProgressOverview(userId, limit = 8) {
  if (!userId) {
    return {
      latest: null,
      previous: null,
      records: [],
      totalRecords: 0,
    };
  }

  const { data, error } = await supabase
    .from('progress_records')
    .select('progress_id, record_date, body_weight, bmi_value, notes, created_at')
    .eq('user_id', userId)
    .order('record_date', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Failed to fetch progress overview:', error.message);
    return {
      latest: null,
      previous: null,
      records: [],
      totalRecords: 0,
    };
  }

  const records = data ?? [];

  return {
    latest: records[0] ?? null,
    previous: records[1] ?? null,
    records,
    totalRecords: records.length,
  };
}