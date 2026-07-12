import { supabase } from '../lib/supabase';

const GOAL_COLUMNS = `
  goal_id,
  user_id,
  goal_type,
  goal_direction,
  target_value,
  target_unit,
  starting_value,
  target_date,
  status,
  achieved_at,
  created_at,
  updated_at
`;

export const GOAL_TYPES = [
  'target_weight',
  'target_bmi',
  'workout_count',
  'workout_streak',
];

export const GOAL_DIRECTIONS = [
  'increase',
  'decrease',
  'reach',
];

export const GOAL_STATUSES = [
  'active',
  'achieved',
  'cancelled',
];

function validateGoalPayload(payload) {
  if (!payload.user_id) {
    throw new Error('User ID is required.');
  }

  if (!GOAL_TYPES.includes(payload.goal_type)) {
    throw new Error('Please select a valid goal type.');
  }

  if (!GOAL_DIRECTIONS.includes(payload.goal_direction)) {
    throw new Error('Please select a valid goal direction.');
  }

  const targetValue = Number(payload.target_value);

  if (Number.isNaN(targetValue) || targetValue <= 0) {
    throw new Error('Target value must be greater than zero.');
  }

  if (!payload.target_unit?.trim()) {
    throw new Error('Target unit is required.');
  }

  if (
    payload.starting_value !== null &&
    payload.starting_value !== undefined &&
    payload.starting_value !== '' &&
    Number(payload.starting_value) <= 0
  ) {
    throw new Error('Starting value must be greater than zero.');
  }
}

function normalizeGoalPayload(payload) {
  return {
    user_id: payload.user_id,
    goal_type: payload.goal_type,
    goal_direction: payload.goal_direction,
    target_value: Number(payload.target_value),
    target_unit: payload.target_unit.trim(),
    starting_value:
      payload.starting_value === '' ||
      payload.starting_value === null ||
      payload.starting_value === undefined
        ? null
        : Number(payload.starting_value),
    target_date: payload.target_date || null,
    status: payload.status || 'active',
  };
}

export async function getUserGoals(userId) {
  if (!userId) {
    throw new Error('User ID is required to fetch fitness goals.');
  }

  const { data, error } = await supabase
    .from('fitness_goals')
    .select(GOAL_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function getActiveGoals(userId) {
  if (!userId) {
    throw new Error('User ID is required to fetch active goals.');
  }

  const { data, error } = await supabase
    .from('fitness_goals')
    .select(GOAL_COLUMNS)
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function createGoal(payload) {
  validateGoalPayload(payload);

  const normalizedPayload = normalizeGoalPayload(payload);

  const { data, error } = await supabase
    .from('fitness_goals')
    .insert(normalizedPayload)
    .select(GOAL_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function updateGoal(goalId, payload) {
  if (!goalId) {
    throw new Error('Goal ID is required.');
  }

  validateGoalPayload(payload);

  const normalizedPayload = normalizeGoalPayload(payload);

  const { user_id, ...updateData } = normalizedPayload;

  const { data, error } = await supabase
    .from('fitness_goals')
    .update(updateData)
    .eq('goal_id', goalId)
    .eq('user_id', user_id)
    .select(GOAL_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function updateGoalStatus(goalId, userId, status) {
  if (!goalId || !userId) {
    throw new Error('Goal ID and user ID are required.');
  }

  if (!GOAL_STATUSES.includes(status)) {
    throw new Error('Invalid goal status.');
  }

  const updateData = {
    status,
    achieved_at: status === 'achieved' ? new Date().toISOString() : null,
  };

  const { data, error } = await supabase
    .from('fitness_goals')
    .update(updateData)
    .eq('goal_id', goalId)
    .eq('user_id', userId)
    .select(GOAL_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function deleteGoal(goalId, userId) {
  if (!goalId || !userId) {
    throw new Error('Goal ID and user ID are required.');
  }

  const { error } = await supabase
    .from('fitness_goals')
    .delete()
    .eq('goal_id', goalId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message);
  }

  return true;
}