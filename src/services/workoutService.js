import { supabase } from '../lib/supabase';

const WORKOUT_SELECT = `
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
`;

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

function normalizeWorkout(workout) {
  return {
    ...workout,
    workout_exercises: (workout.workout_exercises ?? []).map(normalizeWorkoutExercise),
  };
}

function cleanWorkoutExercises(exercises) {
  return exercises
    .filter((entry) => entry.exercise_id)
    .map((entry) => ({
      exercise_id: entry.exercise_id,
      sets: Number(entry.sets),
      reps: Number(entry.reps),
      weight_used:
        entry.weight_used === '' || entry.weight_used === null
          ? null
          : Number(entry.weight_used),
    }));
}

function validateWorkoutPayload(payload) {
  if (!payload.user_id) {
    throw new Error('User ID is required.');
  }

  if (!payload.workout_title?.trim()) {
    throw new Error('Workout title is required.');
  }

  if (!payload.workout_date) {
    throw new Error('Workout date is required.');
  }

  const cleanedExercises = cleanWorkoutExercises(payload.exercises ?? []);

  if (cleanedExercises.length === 0) {
    throw new Error('Please add at least one exercise to the workout.');
  }

  const invalidExercise = cleanedExercises.find(
    (entry) =>
      Number.isNaN(entry.sets) ||
      entry.sets < 1 ||
      Number.isNaN(entry.reps) ||
      entry.reps < 1
  );

  if (invalidExercise) {
    throw new Error('Sets and reps must be valid numbers greater than zero.');
  }

  return cleanedExercises;
}

export async function getUserWorkouts(userId) {
  if (!userId) {
    throw new Error('User ID is required to fetch workouts.');
  }

  const { data, error } = await supabase
    .from('workouts')
    .select(WORKOUT_SELECT)
    .eq('user_id', userId)
    .order('workout_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map(normalizeWorkout);
}

export async function createWorkout(payload) {
  const workoutExercises = validateWorkoutPayload(payload);

  const { data: workout, error: workoutError } = await supabase
    .from('workouts')
    .insert({
      user_id: payload.user_id,
      workout_title: payload.workout_title.trim(),
      workout_date: payload.workout_date,
      notes: payload.notes?.trim() || null,
    })
    .select('workout_id, user_id, workout_date, workout_title, notes, created_at')
    .single();

  if (workoutError) {
    throw new Error(workoutError.message);
  }

  const rows = workoutExercises.map((entry) => ({
    workout_id: workout.workout_id,
    exercise_id: entry.exercise_id,
    sets: entry.sets,
    reps: entry.reps,
    weight_used: entry.weight_used,
  }));

  const { error: exerciseError } = await supabase
    .from('workout_exercises')
    .insert(rows);

  if (exerciseError) {
    await supabase.from('workouts').delete().eq('workout_id', workout.workout_id);
    throw new Error(exerciseError.message);
  }

  return workout;
}

export async function updateWorkout(workoutId, payload) {
  if (!workoutId) {
    throw new Error('Workout ID is required to update workout.');
  }

  const workoutExercises = validateWorkoutPayload(payload);

  const { error: workoutError } = await supabase
    .from('workouts')
    .update({
      workout_title: payload.workout_title.trim(),
      workout_date: payload.workout_date,
      notes: payload.notes?.trim() || null,
    })
    .eq('workout_id', workoutId)
    .eq('user_id', payload.user_id);

  if (workoutError) {
    throw new Error(workoutError.message);
  }

  const { error: deleteError } = await supabase
    .from('workout_exercises')
    .delete()
    .eq('workout_id', workoutId);

  if (deleteError) {
    throw new Error(deleteError.message);
  }

  const rows = workoutExercises.map((entry) => ({
    workout_id: workoutId,
    exercise_id: entry.exercise_id,
    sets: entry.sets,
    reps: entry.reps,
    weight_used: entry.weight_used,
  }));

  const { error: insertError } = await supabase
    .from('workout_exercises')
    .insert(rows);

  if (insertError) {
    throw new Error(insertError.message);
  }

  return true;
}

export async function deleteWorkout(workoutId, userId) {
  if (!workoutId || !userId) {
    throw new Error('Workout ID and user ID are required to delete workout.');
  }

  const { error: childError } = await supabase
    .from('workout_exercises')
    .delete()
    .eq('workout_id', workoutId);

  if (childError) {
    throw new Error(childError.message);
  }

  const { error: workoutError } = await supabase
    .from('workouts')
    .delete()
    .eq('workout_id', workoutId)
    .eq('user_id', userId);

  if (workoutError) {
    throw new Error(workoutError.message);
  }

  return true;
}