import { supabase } from '../lib/supabase';

const SCHEDULE_COLUMNS = `
  schedule_id,
  user_id,
  workout_id,
  workout_title,
  scheduled_date,
  scheduled_time,
  category,
  status,
  notes,
  reminder_enabled,
  created_at,
  updated_at,
  workouts (
    workout_id,
    user_id,
    workout_date,
    workout_title,
    notes,
    created_at,
    workout_exercises (
      workout_exercise_id,
      workout_id,
      exercise_id,
      sets,
      reps,
      weight_used,
      created_at,
      exercises (
        exercise_id,
        exercise_name,
        muscle_group,
        equipment_needed,
        difficulty_level
      )
    )
  )
`;

const VALID_STATUSES = [
  'planned',
  'completed',
  'missed',
  'cancelled',
];

const VALID_CATEGORIES = [
  'strength',
  'cardio',
  'recovery',
  'rest',
];

function normalizeWorkoutExercise(entry) {
  return {
    workout_exercise_id: entry.workout_exercise_id,
    workout_id: entry.workout_id,
    exercise_id: entry.exercise_id,
    sets: entry.sets,
    reps: entry.reps,
    weight_used: entry.weight_used,
    created_at: entry.created_at,
    exercise: entry.exercises ?? null,
  };
}

function normalizeLinkedWorkout(workout) {
  if (!workout) {
    return null;
  }

  return {
    ...workout,
    workout_exercises: (workout.workout_exercises ?? []).map(
      normalizeWorkoutExercise
    ),
  };
}

function normalizeSchedule(schedule) {
  return {
    ...schedule,
    workout: normalizeLinkedWorkout(schedule.workouts),
  };
}

function validateSchedulePayload(payload) {
  if (!payload.user_id) {
    throw new Error('User ID is required.');
  }

  if (!payload.workout_title?.trim()) {
    throw new Error('Workout title is required.');
  }

  if (!payload.scheduled_date) {
    throw new Error('Scheduled date is required.');
  }

  if (
    payload.status &&
    !VALID_STATUSES.includes(payload.status)
  ) {
    throw new Error('Invalid schedule status.');
  }

  if (
    payload.category &&
    !VALID_CATEGORIES.includes(payload.category)
  ) {
    throw new Error('Invalid schedule category.');
  }
}

export async function getUserSchedules(userId) {
  if (!userId) {
    throw new Error(
      'User ID is required to fetch schedules.'
    );
  }

  const { data, error } = await supabase
    .from('workout_schedules')
    .select(SCHEDULE_COLUMNS)
    .eq('user_id', userId)
    .order('scheduled_date', { ascending: true })
    .order('scheduled_time', {
      ascending: true,
      nullsFirst: false,
    })
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(normalizeSchedule);
}

export async function createSchedule(payload) {
  validateSchedulePayload(payload);

  const { data, error } = await supabase
    .from('workout_schedules')
    .insert({
      user_id: payload.user_id,
      workout_id: payload.workout_id || null,
      workout_title: payload.workout_title.trim(),
      scheduled_date: payload.scheduled_date,
      scheduled_time: payload.scheduled_time || null,
      category: payload.category || 'strength',
      status: payload.status || 'planned',
      notes: payload.notes?.trim() || null,
      reminder_enabled:
        payload.reminder_enabled ?? true,
    })
    .select(SCHEDULE_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return normalizeSchedule(data);
}

export async function updateSchedule(
  scheduleId,
  payload
) {
  if (!scheduleId) {
    throw new Error('Schedule ID is required.');
  }

  validateSchedulePayload(payload);

  const { data, error } = await supabase
    .from('workout_schedules')
    .update({
      workout_id: payload.workout_id || null,
      workout_title: payload.workout_title.trim(),
      scheduled_date: payload.scheduled_date,
      scheduled_time: payload.scheduled_time || null,
      category: payload.category || 'strength',
      status: payload.status || 'planned',
      notes: payload.notes?.trim() || null,
      reminder_enabled:
        payload.reminder_enabled ?? true,
    })
    .eq('schedule_id', scheduleId)
    .eq('user_id', payload.user_id)
    .select(SCHEDULE_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return normalizeSchedule(data);
}

export async function updateScheduleStatus(
  scheduleId,
  userId,
  status
) {
  if (!scheduleId || !userId) {
    throw new Error(
      'Schedule ID and user ID are required.'
    );
  }

  if (!VALID_STATUSES.includes(status)) {
    throw new Error('Invalid schedule status.');
  }

  const { data, error } = await supabase
    .from('workout_schedules')
    .update({ status })
    .eq('schedule_id', scheduleId)
    .eq('user_id', userId)
    .select(SCHEDULE_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return normalizeSchedule(data);
}

export async function deleteSchedule(
  scheduleId,
  userId
) {
  if (!scheduleId || !userId) {
    throw new Error(
      'Schedule ID and user ID are required.'
    );
  }

  const { error } = await supabase
    .from('workout_schedules')
    .delete()
    .eq('schedule_id', scheduleId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message);
  }

  return true;
}