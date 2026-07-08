import { supabase } from '../lib/supabase';

const EXERCISE_COLUMNS = `
  exercise_id,
  exercise_name,
  muscle_group,
  equipment_needed,
  difficulty_level,
  created_at
`;

export async function getExerciseLibrary() {
  const { data, error } = await supabase
    .from('exercises')
    .select(EXERCISE_COLUMNS)
    .order('exercise_name', { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}