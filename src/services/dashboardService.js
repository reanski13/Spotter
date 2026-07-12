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

export async function getDashboardProfile(userId) {
  if (!userId) {
    throw new Error('User ID is required to fetch dashboard profile.');
  }

  const { data, error } = await supabase
    .from('profiles')
    .select(
      `
        user_id,
        full_name,
        email,
        fitness_goal,
        experience_level,
        height_cm,
        weight_kg,
        created_at
      `
    )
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
    .select(
      `
        workout_id,
        workout_title,
        workout_date,
        notes,
        created_at
      `
    )
    .eq('user_id', userId)
    .order('workout_date', { ascending: false })
    .order('created_at', { ascending: false })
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
    .select(
      `
        schedule_id,
        workout_title,
        scheduled_date,
        status,
        created_at
      `
    )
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
    .select(
      `
        progress_id,
        record_date,
        body_weight,
        bmi_value,
        notes,
        created_at
      `
    )
    .eq('user_id', userId)
    .order('record_date', { ascending: false })
    .order('created_at', { ascending: false })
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

export async function getDashboardAchievements(userId, limit = 3) {
  if (!userId) {
    return {
      latestAchievement: null,
      achievements: [],
      totalAchievements: 0,
      unreadAchievements: 0,
    };
  }

  const [
    achievementsResult,
    totalResult,
    unreadResult,
  ] = await Promise.all([
    supabase
      .from('achievements')
      .select(ACHIEVEMENT_COLUMNS)
      .eq('user_id', userId)
      .order('earned_at', { ascending: false })
      .limit(limit),

    supabase
      .from('achievements')
      .select('achievement_id', {
        count: 'exact',
        head: true,
      })
      .eq('user_id', userId),

    supabase
      .from('achievements')
      .select('achievement_id', {
        count: 'exact',
        head: true,
      })
      .eq('user_id', userId)
      .eq('is_read', false),
  ]);

  if (achievementsResult.error) {
    console.error(
      'Failed to fetch dashboard achievements:',
      achievementsResult.error.message
    );
  }

  if (totalResult.error) {
    console.error(
      'Failed to count dashboard achievements:',
      totalResult.error.message
    );
  }

  if (unreadResult.error) {
    console.error(
      'Failed to count unread achievements:',
      unreadResult.error.message
    );
  }

  const achievements = achievementsResult.data ?? [];

  return {
    latestAchievement: achievements[0] ?? null,
    achievements,
    totalAchievements: totalResult.count ?? 0,
    unreadAchievements: unreadResult.count ?? 0,
  };
}

export async function getDashboardGoals(userId, limit = 3) {
  if (!userId) {
    return {
      latestActiveGoal: null,
      activeGoals: [],
      completedGoals: [],
      activeGoalCount: 0,
      completedGoalCount: 0,
    };
  }

  const [
    activeGoalsResult,
    completedGoalsResult,
    activeCountResult,
    completedCountResult,
  ] = await Promise.all([
    supabase
      .from('fitness_goals')
      .select(GOAL_COLUMNS)
      .eq('user_id', userId)
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(limit),

    supabase
      .from('fitness_goals')
      .select(GOAL_COLUMNS)
      .eq('user_id', userId)
      .eq('status', 'achieved')
      .order('achieved_at', { ascending: false })
      .limit(limit),

    supabase
      .from('fitness_goals')
      .select('goal_id', {
        count: 'exact',
        head: true,
      })
      .eq('user_id', userId)
      .eq('status', 'active'),

    supabase
      .from('fitness_goals')
      .select('goal_id', {
        count: 'exact',
        head: true,
      })
      .eq('user_id', userId)
      .eq('status', 'achieved'),
  ]);

  if (activeGoalsResult.error) {
    console.error(
      'Failed to fetch active dashboard goals:',
      activeGoalsResult.error.message
    );
  }

  if (completedGoalsResult.error) {
    console.error(
      'Failed to fetch completed dashboard goals:',
      completedGoalsResult.error.message
    );
  }

  if (activeCountResult.error) {
    console.error(
      'Failed to count active goals:',
      activeCountResult.error.message
    );
  }

  if (completedCountResult.error) {
    console.error(
      'Failed to count completed goals:',
      completedCountResult.error.message
    );
  }

  const activeGoals = activeGoalsResult.data ?? [];
  const completedGoals = completedGoalsResult.data ?? [];

  return {
    latestActiveGoal: activeGoals[0] ?? null,
    activeGoals,
    completedGoals,
    activeGoalCount: activeCountResult.count ?? 0,
    completedGoalCount: completedCountResult.count ?? 0,
  };
}

export async function getDashboardRewardOverview(userId) {
  if (!userId) {
    return {
      latestAchievement: null,
      achievements: [],
      totalAchievements: 0,
      unreadAchievements: 0,
      latestActiveGoal: null,
      activeGoals: [],
      completedGoals: [],
      activeGoalCount: 0,
      completedGoalCount: 0,
    };
  }

  const [achievementData, goalData] = await Promise.all([
    getDashboardAchievements(userId),
    getDashboardGoals(userId),
  ]);

  return {
    ...achievementData,
    ...goalData,
  };
}