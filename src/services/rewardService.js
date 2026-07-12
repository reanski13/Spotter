import {
    ACHIEVEMENT_TYPES,
    createAchievement,
  } from './achievementService';
  import {
    getActiveGoals,
    updateGoalStatus,
  } from './goalService';
  
  function isGoalReached(goal, currentValue) {
    const targetValue = Number(goal.target_value);
    const value = Number(currentValue);
  
    if (Number.isNaN(targetValue) || Number.isNaN(value)) {
      return false;
    }
  
    if (goal.goal_direction === 'decrease') {
      return value <= targetValue;
    }
  
    if (goal.goal_direction === 'increase') {
      return value >= targetValue;
    }
  
    return value >= targetValue;
  }
  
  function getGoalAchievementDetails(goal) {
    if (goal.goal_type === 'target_weight') {
      return {
        achievementType: ACHIEVEMENT_TYPES.TARGET_WEIGHT_ACHIEVED,
        title: 'Target Weight Achieved',
        description: `Congratulations! You reached your target weight of ${Number(
          goal.target_value
        ).toFixed(1)} ${goal.target_unit}.`,
      };
    }
  
    if (goal.goal_type === 'target_bmi') {
      return {
        achievementType: ACHIEVEMENT_TYPES.TARGET_BMI_ACHIEVED,
        title: 'Target BMI Achieved',
        description: `Congratulations! You reached your target BMI of ${Number(
          goal.target_value
        ).toFixed(1)}.`,
      };
    }
  
    if (goal.goal_type === 'workout_count') {
      return {
        achievementType: ACHIEVEMENT_TYPES.WORKOUT_COUNT_GOAL_ACHIEVED,
        title: 'Workout Count Goal Achieved',
        description: `Congratulations! You completed your goal of ${Number(
          goal.target_value
        )} workouts.`,
      };
    }
  
    if (goal.goal_type === 'workout_streak') {
      return {
        achievementType: ACHIEVEMENT_TYPES.WORKOUT_STREAK_GOAL_ACHIEVED,
        title: 'Workout Streak Goal Achieved',
        description: `Congratulations! You reached a ${Number(
          goal.target_value
        )}-day workout streak.`,
      };
    }
  
    return null;
  }
  
  function isBetterPersonalRecord(recordType, newValue, previousValue) {
    const current = Number(newValue);
    const previous = Number(previousValue);
  
    if (Number.isNaN(current) || Number.isNaN(previous)) {
      return false;
    }
  
    if (recordType === 'Best Time') {
      return current < previous;
    }
  
    return current > previous;
  }
  
  function getExerciseName(record) {
    return (
      record?.exercise?.exercise_name ||
      record?.exercises?.exercise_name ||
      'Exercise'
    );
  }
  
  function parseWorkoutDate(dateValue) {
    if (!dateValue) {
      return null;
    }
  
    const normalizedDate = String(dateValue).split('T')[0];
    const [year, month, day] = normalizedDate.split('-').map(Number);
  
    if (!year || !month || !day) {
      return null;
    }
  
    return new Date(year, month - 1, day);
  }
  
  function getDateKey(dateValue) {
    const parsedDate = parseWorkoutDate(dateValue);
  
    if (!parsedDate) {
      return null;
    }
  
    const year = parsedDate.getFullYear();
    const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
    const day = String(parsedDate.getDate()).padStart(2, '0');
  
    return `${year}-${month}-${day}`;
  }
  
  export function calculateLongestWorkoutStreak(workouts = []) {
    const uniqueDateKeys = [
      ...new Set(
        workouts
          .map((workout) => getDateKey(workout.workout_date))
          .filter(Boolean)
      ),
    ].sort();
  
    if (uniqueDateKeys.length === 0) {
      return 0;
    }
  
    let longestStreak = 1;
    let currentStreak = 1;
  
    for (let index = 1; index < uniqueDateKeys.length; index += 1) {
      const previousDate = parseWorkoutDate(uniqueDateKeys[index - 1]);
      const currentDate = parseWorkoutDate(uniqueDateKeys[index]);
  
      const dayDifference = Math.round(
        (currentDate.getTime() - previousDate.getTime()) /
          (1000 * 60 * 60 * 24)
      );
  
      if (dayDifference === 1) {
        currentStreak += 1;
        longestStreak = Math.max(longestStreak, currentStreak);
      } else {
        currentStreak = 1;
      }
    }
  
    return longestStreak;
  }
  
  export function calculateCurrentWorkoutStreak(workouts = []) {
    const uniqueDateKeys = [
      ...new Set(
        workouts
          .map((workout) => getDateKey(workout.workout_date))
          .filter(Boolean)
      ),
    ].sort((a, b) => b.localeCompare(a));
  
    if (uniqueDateKeys.length === 0) {
      return 0;
    }
  
    let currentStreak = 1;
  
    for (let index = 1; index < uniqueDateKeys.length; index += 1) {
      const newerDate = parseWorkoutDate(uniqueDateKeys[index - 1]);
      const olderDate = parseWorkoutDate(uniqueDateKeys[index]);
  
      const dayDifference = Math.round(
        (newerDate.getTime() - olderDate.getTime()) /
          (1000 * 60 * 60 * 24)
      );
  
      if (dayDifference === 1) {
        currentStreak += 1;
      } else {
        break;
      }
    }
  
    return currentStreak;
  }
  
  export async function evaluateProgressRewards({
    userId,
    progressRecord,
    previousProgressRecords = [],
  }) {
    if (!userId || !progressRecord) {
      throw new Error('User ID and progress record are required.');
    }
  
    const earnedAchievements = [];
    const achievedGoals = [];
  
    if (previousProgressRecords.length === 0) {
      const firstProgressAchievement = await createAchievement({
        userId,
        achievementType: ACHIEVEMENT_TYPES.FIRST_PROGRESS_RECORD,
        title: 'First Progress Record',
        description: 'You recorded your first body progress entry. Keep going!',
      });
  
      if (firstProgressAchievement) {
        earnedAchievements.push(firstProgressAchievement);
      }
    }
  
    const activeGoals = await getActiveGoals(userId);
  
    for (const goal of activeGoals) {
      let currentValue = null;
  
      if (goal.goal_type === 'target_weight') {
        currentValue = progressRecord.body_weight;
      }
  
      if (goal.goal_type === 'target_bmi') {
        currentValue = progressRecord.bmi_value;
      }
  
      if (currentValue === null) {
        continue;
      }
  
      if (!isGoalReached(goal, currentValue)) {
        continue;
      }
  
      const updatedGoal = await updateGoalStatus(
        goal.goal_id,
        userId,
        'achieved'
      );
  
      achievedGoals.push(updatedGoal);
  
      const achievementDetails = getGoalAchievementDetails(goal);
  
      if (!achievementDetails) {
        continue;
      }
  
      const achievement = await createAchievement({
        userId,
        achievementType: achievementDetails.achievementType,
        title: achievementDetails.title,
        description: achievementDetails.description,
        referenceId: goal.goal_id,
      });
  
      if (achievement) {
        earnedAchievements.push(achievement);
      }
    }
  
    return {
      earnedAchievements,
      achievedGoals,
    };
  }
  
  export async function evaluatePersonalRecordRewards({
    userId,
    personalRecord,
    previousPersonalRecords = [],
  }) {
    if (!userId || !personalRecord) {
      throw new Error('User ID and personal record are required.');
    }
  
    const earnedAchievements = [];
  
    if (previousPersonalRecords.length === 0) {
      const firstPersonalRecordAchievement = await createAchievement({
        userId,
        achievementType: ACHIEVEMENT_TYPES.FIRST_PERSONAL_RECORD,
        title: 'First Personal Record',
        description: 'You recorded your first exercise personal record!',
      });
  
      if (firstPersonalRecordAchievement) {
        earnedAchievements.push(firstPersonalRecordAchievement);
      }
    }
  
    const comparableRecords = previousPersonalRecords.filter(
      (record) =>
        record.exercise_id === personalRecord.exercise_id &&
        record.record_type === personalRecord.record_type
    );
  
    if (comparableRecords.length === 0) {
      return {
        earnedAchievements,
        isNewPersonalBest: true,
        previousBest: null,
      };
    }
  
    let previousBest = comparableRecords[0];
  
    for (const record of comparableRecords.slice(1)) {
      const recordIsBetter = isBetterPersonalRecord(
        personalRecord.record_type,
        record.record_value,
        previousBest.record_value
      );
  
      if (recordIsBetter) {
        previousBest = record;
      }
    }
  
    const isNewPersonalBest = isBetterPersonalRecord(
      personalRecord.record_type,
      personalRecord.record_value,
      previousBest.record_value
    );
  
    if (isNewPersonalBest) {
      const exerciseName = getExerciseName(personalRecord);
  
      const achievement = await createAchievement({
        userId,
        achievementType: ACHIEVEMENT_TYPES.NEW_PERSONAL_RECORD,
        title: 'New Personal Record',
        description: `You improved your ${exerciseName} ${
          personalRecord.record_type
        } from ${Number(previousBest.record_value).toFixed(2)} ${
          previousBest.record_unit
        } to ${Number(personalRecord.record_value).toFixed(2)} ${
          personalRecord.record_unit
        }.`,
        referenceId: personalRecord.record_id,
      });
  
      if (achievement) {
        earnedAchievements.push(achievement);
      }
    }
  
    return {
      earnedAchievements,
      isNewPersonalBest,
      previousBest,
    };
  }
  
  export async function evaluateWorkoutRewards({
    userId,
    workouts = [],
    previousWorkouts = [],
  }) {
    if (!userId) {
      throw new Error('User ID is required to evaluate workout rewards.');
    }
  
    const earnedAchievements = [];
    const achievedGoals = [];
  
    const totalWorkoutCount = workouts.length;
    const previousWorkoutCount = previousWorkouts.length;
    const currentStreak = calculateCurrentWorkoutStreak(workouts);
    const previousStreak = calculateCurrentWorkoutStreak(previousWorkouts);
  
    if (previousWorkoutCount === 0 && totalWorkoutCount >= 1) {
      const achievement = await createAchievement({
        userId,
        achievementType: ACHIEVEMENT_TYPES.FIRST_WORKOUT_COMPLETED,
        title: 'First Workout Completed',
        description: 'You completed and recorded your first workout!',
      });
  
      if (achievement) {
        earnedAchievements.push(achievement);
      }
    }
  
    if (previousWorkoutCount < 5 && totalWorkoutCount >= 5) {
      const achievement = await createAchievement({
        userId,
        achievementType: ACHIEVEMENT_TYPES.FIVE_WORKOUTS_COMPLETED,
        title: 'Five Workouts Completed',
        description: 'You have now completed five recorded workouts. Great consistency!',
      });
  
      if (achievement) {
        earnedAchievements.push(achievement);
      }
    }
  
    if (previousWorkoutCount < 10 && totalWorkoutCount >= 10) {
      const achievement = await createAchievement({
        userId,
        achievementType: ACHIEVEMENT_TYPES.TEN_WORKOUTS_COMPLETED,
        title: 'Ten Workouts Completed',
        description: 'You have completed ten recorded workouts. Keep building momentum!',
      });
  
      if (achievement) {
        earnedAchievements.push(achievement);
      }
    }
  
    if (previousStreak < 3 && currentStreak >= 3) {
      const achievement = await createAchievement({
        userId,
        achievementType: ACHIEVEMENT_TYPES.THREE_DAY_WORKOUT_STREAK,
        title: 'Three-Day Workout Streak',
        description: 'You recorded workouts on three consecutive days!',
      });
  
      if (achievement) {
        earnedAchievements.push(achievement);
      }
    }
  
    if (previousStreak < 7 && currentStreak >= 7) {
      const achievement = await createAchievement({
        userId,
        achievementType: ACHIEVEMENT_TYPES.SEVEN_DAY_WORKOUT_STREAK,
        title: 'Seven-Day Workout Streak',
        description: 'You recorded workouts on seven consecutive days!',
      });
  
      if (achievement) {
        earnedAchievements.push(achievement);
      }
    }
  
    const activeGoals = await getActiveGoals(userId);
  
    for (const goal of activeGoals) {
      let currentValue = null;
  
      if (goal.goal_type === 'workout_count') {
        currentValue = totalWorkoutCount;
      }
  
      if (goal.goal_type === 'workout_streak') {
        currentValue = currentStreak;
      }
  
      if (currentValue === null) {
        continue;
      }
  
      if (!isGoalReached(goal, currentValue)) {
        continue;
      }
  
      const updatedGoal = await updateGoalStatus(
        goal.goal_id,
        userId,
        'achieved'
      );
  
      achievedGoals.push(updatedGoal);
  
      const achievementDetails = getGoalAchievementDetails(goal);
  
      if (!achievementDetails) {
        continue;
      }
  
      const achievement = await createAchievement({
        userId,
        achievementType: achievementDetails.achievementType,
        title: achievementDetails.title,
        description: achievementDetails.description,
        referenceId: goal.goal_id,
      });
  
      if (achievement) {
        earnedAchievements.push(achievement);
      }
    }
  
    return {
      earnedAchievements,
      achievedGoals,
      totalWorkoutCount,
      currentStreak,
    };
  }