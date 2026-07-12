import { supabase } from '../lib/supabase';

const ACHIEVEMENT_COLUMNS = `
  achievement_id,
  user_id,
  achievement_type,
  title,
  description,
  reference_id,
  earned_at,
  is_read,
  created_at
`;

export const ACHIEVEMENT_TYPES = {
  FIRST_PROGRESS_RECORD: 'first_progress_record',
  FIRST_WORKOUT_COMPLETED: 'first_workout_completed',
  FIVE_WORKOUTS_COMPLETED: 'five_workouts_completed',
  TEN_WORKOUTS_COMPLETED: 'ten_workouts_completed',
  TARGET_WEIGHT_ACHIEVED: 'target_weight_achieved',
  TARGET_BMI_ACHIEVED: 'target_bmi_achieved',
  FIRST_PERSONAL_RECORD: 'first_personal_record',
  NEW_PERSONAL_RECORD: 'new_personal_record',
  THREE_DAY_WORKOUT_STREAK: 'three_day_workout_streak',
  SEVEN_DAY_WORKOUT_STREAK: 'seven_day_workout_streak',
};

export async function getUserAchievements(userId) {
  if (!userId) {
    throw new Error('User ID is required to fetch achievements.');
  }

  const { data, error } = await supabase
    .from('achievements')
    .select(ACHIEVEMENT_COLUMNS)
    .eq('user_id', userId)
    .order('earned_at', { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

export async function getUnreadAchievementCount(userId) {
  if (!userId) {
    return 0;
  }

  const { count, error } = await supabase
    .from('achievements')
    .select('achievement_id', {
      count: 'exact',
      head: true,
    })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    throw new Error(error.message);
  }

  return count ?? 0;
}

export async function achievementExists({
  userId,
  achievementType,
  referenceId = null,
}) {
  if (!userId || !achievementType) {
    return false;
  }

  let query = supabase
    .from('achievements')
    .select('achievement_id')
    .eq('user_id', userId)
    .eq('achievement_type', achievementType);

  if (referenceId) {
    query = query.eq('reference_id', referenceId);
  } else {
    query = query.is('reference_id', null);
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return Boolean(data);
}

export async function createAchievement({
  userId,
  achievementType,
  title,
  description,
  referenceId = null,
}) {
  if (!userId) {
    throw new Error('User ID is required.');
  }

  if (!achievementType) {
    throw new Error('Achievement type is required.');
  }

  if (!title?.trim()) {
    throw new Error('Achievement title is required.');
  }

  if (!description?.trim()) {
    throw new Error('Achievement description is required.');
  }

  const alreadyExists = await achievementExists({
    userId,
    achievementType,
    referenceId,
  });

  if (alreadyExists) {
    return null;
  }

  const { data, error } = await supabase
    .from('achievements')
    .insert({
      user_id: userId,
      achievement_type: achievementType,
      title: title.trim(),
      description: description.trim(),
      reference_id: referenceId,
      is_read: false,
    })
    .select(ACHIEVEMENT_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function markAchievementAsRead(achievementId, userId) {
  if (!achievementId || !userId) {
    throw new Error('Achievement ID and user ID are required.');
  }

  const { data, error } = await supabase
    .from('achievements')
    .update({
      is_read: true,
    })
    .eq('achievement_id', achievementId)
    .eq('user_id', userId)
    .select(ACHIEVEMENT_COLUMNS)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function markAllAchievementsAsRead(userId) {
  if (!userId) {
    throw new Error('User ID is required.');
  }

  const { error } = await supabase
    .from('achievements')
    .update({
      is_read: true,
    })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) {
    throw new Error(error.message);
  }

  return true;
}

export async function deleteAchievement(achievementId, userId) {
  if (!achievementId || !userId) {
    throw new Error('Achievement ID and user ID are required.');
  }

  const { error } = await supabase
    .from('achievements')
    .delete()
    .eq('achievement_id', achievementId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message);
  }

  return true;
}