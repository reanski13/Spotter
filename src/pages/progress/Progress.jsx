import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Ban,
  Bell,
  CalendarDays,
  CheckCircle2,
  Dumbbell,
  Flag,
  Gem,
  LayoutGrid,
  Pencil,
  Plus,
  Search,
  Sparkles,
  SquareActivity,
  Trash2,
  TrendingUp,
  Trophy,
  Target,
  UserCircle2,
  X,
} from 'lucide-react';
import heroMark from '../../assets/hero.png';
import { waitForCurrentUser } from '../../services/authService';
import {
  calculateBmi,
  createPersonalRecord,
  createProgressRecord,
  deletePersonalRecord,
  deleteProgressRecord,
  getProgressProfile,
  getUserPersonalRecords,
  getUserProgressRecords,
  updatePersonalRecord,
  updateProgressRecord,
} from '../../services/progressService';
import { getExerciseLibrary } from '../../services/exerciseService';
import {
  getUserAchievements,
  markAchievementAsRead,
} from '../../services/achievementService';
import {
  evaluatePersonalRecordRewards,
  evaluateProgressRewards,
} from '../../services/rewardService';
import { getUserWorkouts } from '../../services/workoutService';
import {
  createGoal,
  deleteGoal,
  getUserGoals,
  updateGoal,
  updateGoalStatus,
} from '../../services/goalService';

const sidebarItems = [
  { label: 'Dashboard', icon: LayoutGrid, to: '/dashboard' },
  { label: 'Workouts', icon: Dumbbell, to: '/workouts' },
  { label: 'Schedule', icon: CalendarDays, to: '/schedule' },
  { label: 'Progress', icon: SquareActivity, active: true, to: '/progress' },
  { label: 'AI Coach', icon: Sparkles, to: '/ai-coach' },
  { label: 'Profile', icon: UserCircle2, to: '/profile' },
];

const emptyForm = {
  record_date: getLocalIsoDate(),
  body_weight: '',
  notes: '',
};

const emptyPersonalRecordForm = {
  exercise_id: '',
  record_type: 'Max Weight',
  record_value: '',
  record_unit: 'kg',
  record_date: getLocalIsoDate(),
  notes: '',
};

const personalRecordTypes = [
  'Max Weight',
  'Max Reps',
  'Best Time',
  'Longest Duration',
];

const emptyGoalForm = {
  goal_type: 'target_weight',
  goal_direction: 'decrease',
  target_value: '',
  target_unit: 'kg',
  target_date: '',
};

const goalTypeOptions = [
  { value: 'target_weight', label: 'Target Weight' },
  { value: 'target_bmi', label: 'Target BMI' },
  { value: 'workout_count', label: 'Workout Count' },
  { value: 'workout_streak', label: 'Workout Streak' },
];

function getLocalIsoDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function parseIsoDate(isoDate) {
  if (!isoDate) {
    return new Date();
  }

  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatReadableDate(isoDate) {
  if (!isoDate) {
    return 'No date';
  }

  return parseIsoDate(isoDate).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function getInitials(user, profile) {
  const fullName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email ||
    'User';

  const parts = fullName.trim().split(/\s+/);

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function sortRecords(records) {
  return [...records].sort((a, b) => {
    const dateCompare = String(a.record_date ?? '').localeCompare(String(b.record_date ?? ''));

    if (dateCompare !== 0) {
      return dateCompare;
    }

    return String(a.created_at ?? '').localeCompare(String(b.created_at ?? ''));
  });
}

function sortPersonalRecords(records) {
  return [...records].sort((a, b) => {
    const dateCompare = String(b.record_date ?? '').localeCompare(String(a.record_date ?? ''));

    if (dateCompare !== 0) {
      return dateCompare;
    }

    return String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''));
  });
}

function filterRecordsByRange(records, range) {
  if (range === 'ALL') {
    return records;
  }

  const today = new Date();
  const cutoff = new Date(today);

  if (range === '1M') {
    cutoff.setMonth(cutoff.getMonth() - 1);
  }

  if (range === '6M') {
    cutoff.setMonth(cutoff.getMonth() - 6);
  }

  return records.filter((record) => parseIsoDate(record.record_date) >= cutoff);
}

function buildChartPoints(records, field) {
  const values = records
    .map((record) => Number(record[field]))
    .filter((value) => !Number.isNaN(value));

  if (values.length === 0) {
    return [];
  }

  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const range = maxValue - minValue || 1;

  return values.map((value, index) => {
    const x = values.length === 1 ? 192 : (index / (values.length - 1)) * 384;
    const y = 190 - ((value - minValue) / range) * 120;

    return [x, y];
  });
}

function getRangeLabel(range) {
  if (range === '1M') {
    return 'Last month';
  }

  if (range === '6M') {
    return 'Last 6 months';
  }

  return 'All records';
}

function getBmiLabel(value) {
  const bmi = Number(value);

  if (!bmi) {
    return 'No BMI record';
  }

  if (bmi < 18.5) {
    return 'Below normal range';
  }

  if (bmi < 25) {
    return 'Within normal range';
  }

  if (bmi < 30) {
    return 'Above normal range';
  }

  return 'High BMI range';
}

function getWeightChange(records) {
  if (records.length < 2) {
    return null;
  }

  const first = Number(records[0].body_weight);
  const latest = Number(records[records.length - 1].body_weight);
  const change = latest - first;

  return Number(change.toFixed(1));
}

function buildFormFromRecord(record) {
  return {
    record_date: record.record_date ?? getLocalIsoDate(),
    body_weight: record.body_weight ? String(record.body_weight) : '',
    notes: record.notes ?? '',
  };
}

function getDefaultUnit(recordType) {
  if (recordType === 'Max Weight') {
    return 'kg';
  }

  if (recordType === 'Max Reps') {
    return 'reps';
  }

  if (recordType === 'Best Time') {
    return 'minutes';
  }

  if (recordType === 'Longest Duration') {
    return 'seconds';
  }

  return 'units';
}

function buildPersonalRecordForm(record) {
  return {
    exercise_id: record.exercise_id ?? '',
    record_type: record.record_type ?? 'Max Weight',
    record_value: record.record_value ? String(record.record_value) : '',
    record_unit: record.record_unit ?? getDefaultUnit(record.record_type),
    record_date: record.record_date ?? getLocalIsoDate(),
    notes: record.notes ?? '',
  };
}

function getExerciseName(record) {
  return record.exercise?.exercise_name ?? 'Unknown Exercise';
}

function getGoalTypeLabel(goalType) {
  return goalTypeOptions.find((option) => option.value === goalType)?.label ?? 'Fitness Goal';
}

function getGoalDefaults(goalType, currentValue = null) {
  if (goalType === 'target_weight') {
    return {
      goal_direction: 'decrease',
      target_unit: 'kg',
      starting_value: currentValue,
    };
  }

  if (goalType === 'target_bmi') {
    return {
      goal_direction: 'reach',
      target_unit: 'BMI',
      starting_value: currentValue,
    };
  }

  if (goalType === 'workout_count') {
    return {
      goal_direction: 'increase',
      target_unit: 'workouts',
      starting_value: currentValue ?? 0,
    };
  }

  return {
    goal_direction: 'increase',
    target_unit: 'days',
    starting_value: currentValue ?? 0,
  };
}

function buildGoalForm(goal) {
  return {
    goal_type: goal.goal_type ?? 'target_weight',
    goal_direction: goal.goal_direction ?? 'decrease',
    target_value: goal.target_value ? String(goal.target_value) : '',
    target_unit: goal.target_unit ?? 'kg',
    target_date: goal.target_date ?? '',
  };
}

function calculateWorkoutStreak(workouts) {
  const uniqueDates = [...new Set(
    workouts
      .map((workout) => workout.workout_date)
      .filter(Boolean)
  )].sort((a, b) => b.localeCompare(a));

  if (uniqueDates.length === 0) {
    return 0;
  }

  const today = parseIsoDate(getLocalIsoDate());
  const latestDate = parseIsoDate(uniqueDates[0]);
  const dayDifference = Math.floor((today - latestDate) / 86400000);

  if (dayDifference > 1) {
    return 0;
  }

  let streak = 1;

  for (let index = 1; index < uniqueDates.length; index += 1) {
    const previous = parseIsoDate(uniqueDates[index - 1]);
    const current = parseIsoDate(uniqueDates[index]);
    const difference = Math.round((previous - current) / 86400000);

    if (difference === 1) {
      streak += 1;
    } else {
      break;
    }
  }

  return streak;
}

function getGoalCurrentValue(goal, latestRecord, profile, workoutCount, workoutStreak) {
  if (goal.goal_type === 'target_weight') {
    return latestRecord?.body_weight ?? profile?.weight_kg ?? null;
  }

  if (goal.goal_type === 'target_bmi') {
    return latestRecord?.bmi_value ?? null;
  }

  if (goal.goal_type === 'workout_count') {
    return workoutCount;
  }

  if (goal.goal_type === 'workout_streak') {
    return workoutStreak;
  }

  return null;
}

function calculateGoalProgress(goal, currentValue) {
  const target = Number(goal.target_value);
  const current = Number(currentValue);
  const start = Number(goal.starting_value);

  if (!Number.isFinite(target) || !Number.isFinite(current)) {
    return 0;
  }

  if (goal.status === 'achieved') {
    return 100;
  }

  if (
    Number.isFinite(start) &&
    start > 0 &&
    target !== start &&
    ['target_weight', 'target_bmi'].includes(goal.goal_type)
  ) {
    const raw = goal.goal_direction === 'decrease'
      ? ((start - current) / (start - target)) * 100
      : ((current - start) / (target - start)) * 100;

    return Math.min(100, Math.max(0, Math.round(raw)));
  }

  return Math.min(100, Math.max(0, Math.round((current / target) * 100)));
}

function Progress() {
  const navigate = useNavigate();

  const [range, setRange] = useState('6M');
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [records, setRecords] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [personalRecords, setPersonalRecords] = useState([]);
  const [workouts, setWorkouts] = useState([]);
  const [goals, setGoals] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [achievementModal, setAchievementModal] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [pageLoading, setPageLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showFormModal, setShowFormModal] = useState(false);
  const [formMode, setFormMode] = useState('create');
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [recordToDelete, setRecordToDelete] = useState(null);
  const [formData, setFormData] = useState(emptyForm);

  const [showPersonalRecordModal, setShowPersonalRecordModal] = useState(false);
  const [personalRecordMode, setPersonalRecordMode] = useState('create');
  const [selectedPersonalRecord, setSelectedPersonalRecord] = useState(null);
  const [personalRecordToDelete, setPersonalRecordToDelete] = useState(null);
  const [personalRecordForm, setPersonalRecordForm] = useState(emptyPersonalRecordForm);

  const [showGoalModal, setShowGoalModal] = useState(false);
  const [goalMode, setGoalMode] = useState('create');
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [goalAction, setGoalAction] = useState(null);
  const [goalForm, setGoalForm] = useState(emptyGoalForm);

  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  async function loadProgress() {
    try {
      setPageLoading(true);
      setErrorMessage('');

      const currentUser = await waitForCurrentUser();

      if (!currentUser) {
        navigate('/login', { replace: true });
        return;
      }

      setUser(currentUser);

      const [
        profileData,
        progressData,
        personalRecordData,
        exerciseData,
        workoutData,
        goalData,
        achievementData,
      ] = await Promise.all([
        getProgressProfile(currentUser.id),
        getUserProgressRecords(currentUser.id),
        getUserPersonalRecords(currentUser.id),
        getExerciseLibrary(),
        getUserWorkouts(currentUser.id),
        getUserGoals(currentUser.id),
        getUserAchievements(currentUser.id),
      ]);

      setProfile(profileData);
      setRecords(sortRecords(progressData));
      setPersonalRecords(sortPersonalRecords(personalRecordData));
      setExercises(exerciseData);
      setWorkouts(workoutData ?? []);
      setGoals(goalData ?? []);
      setAchievements(achievementData ?? []);
    } catch (error) {
      setErrorMessage(error.message || 'Failed to load progress records.');
    } finally {
      setPageLoading(false);
    }
  }

  useEffect(() => {
    loadProgress();
  }, []);

  const sortedRecords = useMemo(() => sortRecords(records), [records]);

  const filteredRecords = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    if (!normalizedQuery) {
      return sortedRecords;
    }

    return sortedRecords.filter((record) => {
      const fields = [
        record.record_date,
        record.body_weight,
        record.bmi_value,
        record.notes,
      ];

      return fields.some((field) =>
        String(field ?? '').toLowerCase().includes(normalizedQuery)
      );
    });
  }, [sortedRecords, searchQuery]);

  const rangedRecords = useMemo(
    () => filterRecordsByRange(filteredRecords, range),
    [filteredRecords, range]
  );

  const latestRecord = sortedRecords.length > 0 ? sortedRecords[sortedRecords.length - 1] : null;
  const previousRecord = sortedRecords.length > 1 ? sortedRecords[sortedRecords.length - 2] : null;

  const currentWeight = latestRecord
    ? `${Number(latestRecord.body_weight).toFixed(1)} kg`
    : profile?.weight_kg
      ? `${Number(profile.weight_kg).toFixed(1)} kg`
      : 'No record yet';

  const currentBmi = latestRecord
    ? Number(latestRecord.bmi_value).toFixed(1)
    : 'No record yet';

  const weightChange = getWeightChange(sortedRecords);
  const latestBmiLabel = latestRecord ? getBmiLabel(latestRecord.bmi_value) : 'Add a progress record first';

  const weightChartPoints = buildChartPoints(rangedRecords, 'body_weight');
  const bmiChartPoints = buildChartPoints(rangedRecords, 'bmi_value');

  const bmiPreview = calculateBmi(formData.body_weight, profile?.height_cm);
  const canSaveProgress = Boolean(profile?.height_cm);

  const workoutCount = workouts.length;
  const workoutStreak = calculateWorkoutStreak(workouts);
  const activeGoals = goals.filter((goal) => goal.status === 'active');
  const completedGoals = goals.filter((goal) => goal.status === 'achieved');
  const unreadAchievementCount = achievements.filter((achievement) => !achievement.is_read).length;

  function clearMessagesSoon() {
    setTimeout(() => {
      setSuccessMessage('');
      setErrorMessage('');
    }, 3000);
  }

  function openCreateModal() {
    setFormMode('create');
    setSelectedRecord(null);
    setFormData({
      ...emptyForm,
      record_date: getLocalIsoDate(),
    });
    setShowFormModal(true);
  }

  function openEditModal(record) {
    setFormMode('edit');
    setSelectedRecord(record);
    setFormData(buildFormFromRecord(record));
    setShowFormModal(true);
  }

  function closeFormModal() {
    if (saving) {
      return;
    }

    setShowFormModal(false);
    setSelectedRecord(null);
    setFormMode('create');
    setFormData(emptyForm);
  }

  function openCreatePersonalRecordModal() {
    setPersonalRecordMode('create');
    setSelectedPersonalRecord(null);
    setPersonalRecordForm({
      ...emptyPersonalRecordForm,
      record_date: getLocalIsoDate(),
    });
    setShowPersonalRecordModal(true);
  }

  function openEditPersonalRecordModal(record) {
    setPersonalRecordMode('edit');
    setSelectedPersonalRecord(record);
    setPersonalRecordForm(buildPersonalRecordForm(record));
    setShowPersonalRecordModal(true);
  }

  function closePersonalRecordModal() {
    if (saving) {
      return;
    }

    setShowPersonalRecordModal(false);
    setSelectedPersonalRecord(null);
    setPersonalRecordMode('create');
    setPersonalRecordForm(emptyPersonalRecordForm);
  }

  function getCurrentValueForGoalType(goalType) {
    if (goalType === 'target_weight') {
      return latestRecord?.body_weight ?? profile?.weight_kg ?? null;
    }

    if (goalType === 'target_bmi') {
      return latestRecord?.bmi_value ?? null;
    }

    if (goalType === 'workout_count') {
      return workoutCount;
    }

    return workoutStreak;
  }

  function openCreateGoalModal() {
    const defaults = getGoalDefaults('target_weight', getCurrentValueForGoalType('target_weight'));

    setGoalMode('create');
    setSelectedGoal(null);
    setGoalForm({
      ...emptyGoalForm,
      ...defaults,
    });
    setShowGoalModal(true);
  }

  function openEditGoalModal(goal) {
    setGoalMode('edit');
    setSelectedGoal(goal);
    setGoalForm(buildGoalForm(goal));
    setShowGoalModal(true);
  }

  function closeGoalModal() {
    if (saving) {
      return;
    }

    setShowGoalModal(false);
    setGoalMode('create');
    setSelectedGoal(null);
    setGoalForm(emptyGoalForm);
  }

  function handleGoalTypeChange(goalType) {
    const defaults = getGoalDefaults(goalType, getCurrentValueForGoalType(goalType));

    setGoalForm((current) => ({
      ...current,
      goal_type: goalType,
      goal_direction: defaults.goal_direction,
      target_unit: defaults.target_unit,
    }));
  }

  async function handleSaveGoal(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setSuccessMessage('');
      setErrorMessage('');

      if (!user?.id) {
        throw new Error('You must be logged in to save a fitness goal.');
      }

      const currentValue = getCurrentValueForGoalType(goalForm.goal_type);
      const defaults = getGoalDefaults(goalForm.goal_type, currentValue);
      const payload = {
        user_id: user.id,
        goal_type: goalForm.goal_type,
        goal_direction: goalForm.goal_direction,
        target_value: goalForm.target_value,
        target_unit: goalForm.target_unit,
        starting_value:
          goalMode === 'edit' && selectedGoal
            ? selectedGoal.starting_value
            : defaults.starting_value,
        target_date: goalForm.target_date,
        status: selectedGoal?.status ?? 'active',
      };

      if (goalMode === 'edit' && selectedGoal) {
        const updatedGoal = await updateGoal(selectedGoal.goal_id, payload);
        setGoals((current) =>
          current.map((goal) => goal.goal_id === updatedGoal.goal_id ? updatedGoal : goal)
        );
        setSuccessMessage('Fitness goal updated successfully.');
      } else {
        const newGoal = await createGoal(payload);
        setGoals((current) => [newGoal, ...current]);
        setSuccessMessage('Fitness goal created successfully.');
      }

      setShowGoalModal(false);
      setGoalMode('create');
      setSelectedGoal(null);
      setGoalForm(emptyGoalForm);
      clearMessagesSoon();
    } catch (error) {
      setErrorMessage(error.message || 'Failed to save fitness goal.');
    } finally {
      setSaving(false);
    }
  }

  async function handleGoalAction() {
    if (!goalAction?.goal || !user?.id) {
      return;
    }

    try {
      setSaving(true);
      setSuccessMessage('');
      setErrorMessage('');

      if (goalAction.type === 'cancel') {
        const updatedGoal = await updateGoalStatus(goalAction.goal.goal_id, user.id, 'cancelled');
        setGoals((current) =>
          current.map((goal) => goal.goal_id === updatedGoal.goal_id ? updatedGoal : goal)
        );
        setSuccessMessage('Fitness goal cancelled successfully.');
      }

      if (goalAction.type === 'delete') {
        await deleteGoal(goalAction.goal.goal_id, user.id);
        setGoals((current) => current.filter((goal) => goal.goal_id !== goalAction.goal.goal_id));
        setSuccessMessage('Fitness goal deleted successfully.');
      }

      setGoalAction(null);
      clearMessagesSoon();
    } catch (error) {
      setErrorMessage(error.message || 'Failed to update fitness goal.');
    } finally {
      setSaving(false);
    }
  }

  function applyRewardResult(result) {
    if (!result) {
      return;
    }

    if (result.achievedGoals?.length) {
      setGoals((current) =>
        current.map((goal) => {
          const updated = result.achievedGoals.find((item) => item.goal_id === goal.goal_id);
          return updated ?? goal;
        })
      );
    }

    if (result.earnedAchievements?.length) {
      setAchievements((current) => [
        ...result.earnedAchievements,
        ...current.filter(
          (achievement) =>
            !result.earnedAchievements.some(
              (earned) => earned.achievement_id === achievement.achievement_id
            )
        ),
      ]);
      setAchievementModal(result.earnedAchievements[0]);
    }
  }

  async function closeAchievementModal() {
    const achievement = achievementModal;
    setAchievementModal(null);

    if (!achievement || achievement.is_read || !user?.id) {
      return;
    }

    try {
      const updated = await markAchievementAsRead(achievement.achievement_id, user.id);
      setAchievements((current) =>
        current.map((item) =>
          item.achievement_id === updated.achievement_id ? updated : item
        )
      );
    } catch (error) {
      console.error('Failed to mark achievement as read:', error.message);
    }
  }

  async function handleSaveProgress(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setSuccessMessage('');
      setErrorMessage('');

      if (!user?.id) {
        throw new Error('You must be logged in to save progress.');
      }

      const payload = {
        user_id: user.id,
        record_date: formData.record_date,
        body_weight: formData.body_weight,
        height_cm: profile?.height_cm,
        notes: formData.notes,
      };

      let savedRecord;
      let previousProgressRecords;

      if (formMode === 'edit' && selectedRecord) {
        savedRecord = await updateProgressRecord(selectedRecord.progress_id, payload);
        previousProgressRecords = records.filter(
          (record) => record.progress_id !== selectedRecord.progress_id
        );

        setRecords((current) =>
          sortRecords(
            current.map((record) =>
              record.progress_id === savedRecord.progress_id ? savedRecord : record
            )
          )
        );

        setSuccessMessage('Progress record updated successfully.');
      } else {
        previousProgressRecords = [...records];
        savedRecord = await createProgressRecord(payload);
        setRecords((current) => sortRecords([...current, savedRecord]));
        setSuccessMessage('Progress record saved successfully.');
      }

      const rewardResult = await evaluateProgressRewards({
        userId: user.id,
        progressRecord: savedRecord,
        previousProgressRecords,
      });
      applyRewardResult(rewardResult);

      setShowFormModal(false);
      setSelectedRecord(null);
      setFormMode('create');
      setFormData(emptyForm);
      clearMessagesSoon();
    } catch (error) {
      setErrorMessage(error.message || 'Failed to save progress record.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProgress() {
    if (!recordToDelete || !user?.id) {
      return;
    }

    try {
      setSaving(true);
      setSuccessMessage('');
      setErrorMessage('');

      await deleteProgressRecord(recordToDelete.progress_id, user.id);

      setRecords((current) =>
        current.filter((record) => record.progress_id !== recordToDelete.progress_id)
      );

      setRecordToDelete(null);
      setSuccessMessage('Progress record deleted successfully.');
      clearMessagesSoon();
    } catch (error) {
      setErrorMessage(error.message || 'Failed to delete progress record.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSavePersonalRecord(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setSuccessMessage('');
      setErrorMessage('');

      if (!user?.id) {
        throw new Error('You must be logged in to save personal records.');
      }

      const payload = {
        ...personalRecordForm,
        user_id: user.id,
      };

      let savedRecord;
      let previousPersonalRecords;

      if (personalRecordMode === 'edit' && selectedPersonalRecord) {
        previousPersonalRecords = personalRecords.filter(
          (record) => record.record_id !== selectedPersonalRecord.record_id
        );
        savedRecord = await updatePersonalRecord(selectedPersonalRecord.record_id, payload);

        setPersonalRecords((current) =>
          sortPersonalRecords(
            current.map((record) =>
              record.record_id === savedRecord.record_id ? savedRecord : record
            )
          )
        );

        setSuccessMessage('Personal record updated successfully.');
      } else {
        previousPersonalRecords = [...personalRecords];
        savedRecord = await createPersonalRecord(payload);
        setPersonalRecords((current) => sortPersonalRecords([...current, savedRecord]));
        setSuccessMessage('Personal record saved successfully.');
      }

      const rewardResult = await evaluatePersonalRecordRewards({
        userId: user.id,
        personalRecord: savedRecord,
        previousPersonalRecords,
      });
      applyRewardResult(rewardResult);

      setShowPersonalRecordModal(false);
      setSelectedPersonalRecord(null);
      setPersonalRecordMode('create');
      setPersonalRecordForm(emptyPersonalRecordForm);
      clearMessagesSoon();
    } catch (error) {
      setErrorMessage(error.message || 'Failed to save personal record.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePersonalRecord() {
    if (!personalRecordToDelete || !user?.id) {
      return;
    }

    try {
      setSaving(true);
      setSuccessMessage('');
      setErrorMessage('');

      await deletePersonalRecord(personalRecordToDelete.record_id, user.id);

      setPersonalRecords((current) =>
        current.filter((record) => record.record_id !== personalRecordToDelete.record_id)
      );

      setPersonalRecordToDelete(null);
      setSuccessMessage('Personal record deleted successfully.');
      clearMessagesSoon();
    } catch (error) {
      setErrorMessage(error.message || 'Failed to delete personal record.');
    } finally {
      setSaving(false);
    }
  }

  if (pageLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#021312] text-[#e2eceb]">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-4 text-sm text-[#dce9e7]">
          Loading progress...
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-screen overflow-hidden bg-[#021312] text-[#e2eceb]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(115,59,255,0.16),_transparent_36%),radial-gradient(circle_at_82%_10%,_rgba(68,255,207,0.08),_transparent_26%),linear-gradient(180deg,#021312_0%,#041815_50%,#021312_100%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(rgba(153,230,207,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(153,230,207,0.06)_1px,transparent_1px)] [background-size:72px_72px] [mask-image:linear-gradient(to_bottom,white,transparent_92%)]" />
      <div className="pointer-events-none absolute left-[-6rem] top-[12rem] h-[24rem] w-[24rem] rounded-full bg-[#b36bff]/18 blur-[140px]" />
      <div className="pointer-events-none absolute right-[-8rem] top-[34rem] h-[22rem] w-[22rem] rounded-full bg-[#42ffd2]/10 blur-[140px]" />

      <div className="relative mx-auto flex h-full max-w-[1920px]">
        <aside
          className="hidden shrink-0 border-r border-white/6 bg-[#041611]/90 px-4 py-4 backdrop-blur lg:flex lg:flex-col"
          style={{ width: 'clamp(220px, 18vw, 300px)' }}
        >
          <div className="flex items-center gap-3 px-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 shadow-[0_0_24px_rgba(181,140,255,0.2)]">
              <img src={heroMark} alt="Spotter logo" className="h-8 w-8 object-contain" />
            </div>
            <div>
              <h1 className="text-[2rem] font-semibold tracking-[-0.05em] text-[#ceb8ff]">Spotter</h1>
              <p className="text-[0.72rem] uppercase tracking-[0.26em] text-[#7d8f8a]">AI Digital Spotter</p>
            </div>
          </div>

          <nav className="mt-12 flex flex-1 flex-col gap-1">
            {sidebarItems.map(({ label, icon: Icon, active, to }) => (
              <Link
                key={label}
                to={to}
                className={`flex items-center gap-3 rounded-none border-r-2 px-4 py-3 text-[0.95rem] font-medium transition ${
                  active
                    ? 'border-r-[#c9b0ff] bg-white/[0.05] text-[#dcc8ff] shadow-[inset_0_0_0_1px_rgba(201,176,255,0.12)]'
                    : 'border-r-transparent text-[#b0bfbd] hover:bg-white/[0.03] hover:text-white'
                }`}
              >
                <Icon size={16} className={active ? 'text-[#ceb0ff]' : 'text-[#97a7a5]'} />
                <span>{label}</span>
              </Link>
            ))}
          </nav>

          <div className="mt-auto px-2 pb-2">
            <Link
              to="/workouts"
              className="flex h-12 items-center justify-center rounded-full bg-gradient-to-r from-[#8c4dff] via-[#995bff] to-[#b487ff] text-[0.95rem] font-semibold text-white shadow-[0_14px_34px_rgba(140,77,255,0.38)] transition hover:translate-y-[-1px]"
            >
              Start Workout
            </Link>
          </div>
        </aside>

        <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
          <header className="relative z-10 flex shrink-0 items-center gap-4 border-b border-white/6 bg-white/[0.02] px-4 py-4 backdrop-blur sm:px-6 lg:px-8 xl:px-10 2xl:px-12">
            <div className="relative hidden flex-1 items-center xl:flex">
              <Search size={17} className="absolute left-4 text-[#728784]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search progress records, dates, BMI, or notes..."
                className="h-11 w-full max-w-[920px] rounded-full border border-white/5 bg-[#0b1715] pl-11 pr-4 text-[0.92rem] text-[#deece9] placeholder:text-[#6f8381] outline-none transition focus:border-[#b89bff]/35 focus:ring-2 focus:ring-[#b89bff]/10"
              />
            </div>

            <div className="ml-auto flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const latestUnread = achievements.find((achievement) => !achievement.is_read);
                  if (latestUnread) {
                    setAchievementModal(latestUnread);
                  }
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/6 bg-white/[0.04] text-[#dbe8e5] transition hover:border-white/15 hover:bg-white/[0.06]"
                aria-label="Achievements"
              >
                <Bell size={16} />
                {unreadAchievementCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#9b58ff] px-1 text-[0.58rem] font-bold text-white">
                    {unreadAchievementCount > 9 ? '9+' : unreadAchievementCount}
                  </span>
                )}
              </button>
              <Link
                to="/profile"
                className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-[#0d221f]"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#d8c7ff] to-[#8f5dff] text-[0.65rem] font-semibold text-white">
                  {getInitials(user, profile)}
                </div>
              </Link>
            </div>
          </header>

          <main className="spotter-scroll relative z-10 flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8 xl:px-10 2xl:px-12">
            <div className="mx-auto max-w-[1720px]">
              <section className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#6e58ff]/30 bg-[#14162a]/80 px-4 py-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-[#d8d2ff] shadow-[0_0_20px_rgba(126,92,255,0.18)] backdrop-blur">
                    <span className="h-2 w-2 rounded-full bg-[#d8d2ff] shadow-[0_0_10px_rgba(216,210,255,0.8)]" />
                    Progress Analytics
                  </div>
                  <h2 className="mt-4 text-[clamp(1.8rem,2vw,2.35rem)] font-semibold tracking-[-0.05em] text-[#dce9e7]">
                    Progress
                  </h2>
                  <p className="mt-2 max-w-[820px] text-[0.95rem] leading-7 text-[#97aaa8]">
                    Track body weight, BMI, and exercise personal records.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={openCreateGoalModal}
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-[#44ffcf]/20 bg-[#0f2620] px-4 text-[0.9rem] font-medium text-[#7fe9d8] transition hover:bg-[#123228]"
                  >
                    <Target size={16} /> Add Goal
                  </button>
                  <button
                    type="button"
                    onClick={openCreatePersonalRecordModal}
                    className="inline-flex h-11 items-center gap-2 rounded-full border border-white/8 bg-white/[0.04] px-4 text-[0.9rem] font-medium text-[#deece9] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
                  >
                    <Trophy size={16} /> Add Personal Record
                  </button>
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-[#8f4aff] via-[#9b58ff] to-[#bf86ff] px-5 text-[0.9rem] font-semibold text-white shadow-[0_12px_34px_rgba(145,76,255,0.28)] transition hover:translate-y-[-1px]"
                  >
                    <Plus size={16} /> Add Progress
                  </button>
                </div>
              </section>

              {(successMessage || errorMessage || !profile?.height_cm) && (
                <section className="mt-4 grid gap-3">
                  {successMessage && (
                    <div className="rounded-[14px] border border-[#44ffcf]/20 bg-[#0f2620] px-4 py-3 text-[0.85rem] text-[#7fe9d8]">
                      {successMessage}
                    </div>
                  )}

                  {errorMessage && (
                    <div className="rounded-[14px] border border-red-400/20 bg-red-500/10 px-4 py-3 text-[0.85rem] text-red-200">
                      {errorMessage}
                    </div>
                  )}

                  {!profile?.height_cm && (
                    <div className="rounded-[14px] border border-[#f7b85b]/20 bg-[#2b2418] px-4 py-3 text-[0.85rem] text-[#f7b85b]">
                      Your profile height is missing. Update your height in the Profile page before saving progress records.
                    </div>
                  )}
                </section>
              )}

              <section className="mt-4 grid gap-3 md:grid-cols-4">
                <SummaryCard label="Current Weight" value={currentWeight} icon={TrendingUp} />
                <SummaryCard label="Current BMI" value={currentBmi} meta={latestBmiLabel} icon={Gem} />
                <SummaryCard label="Progress Records" value={records.length} meta="Body entries" icon={Flag} />
                <SummaryCard label="Personal Records" value={personalRecords.length} meta="Exercise PRs" icon={Trophy} />
              </section>

              <section className="mt-4 rounded-[18px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015)]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[1rem] font-medium text-[#dbe8e6]">Fitness Goals</h3>
                    <p className="mt-1 text-[0.78rem] text-[#96a8a6]">
                      Set weight, BMI, workout count, and workout streak targets.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openCreateGoalModal}
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-gradient-to-r from-[#8f4aff] to-[#bf86ff] px-4 text-[0.82rem] font-semibold text-white"
                  >
                    <Plus size={14} /> Add Goal
                  </button>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {activeGoals.map((goal) => {
                    const currentValue = getGoalCurrentValue(
                      goal,
                      latestRecord,
                      profile,
                      workoutCount,
                      workoutStreak
                    );
                    const progress = calculateGoalProgress(goal, currentValue);

                    return (
                      <GoalCard
                        key={goal.goal_id}
                        goal={goal}
                        currentValue={currentValue}
                        progress={progress}
                        onEdit={openEditGoalModal}
                        onCancel={(selected) => setGoalAction({ type: 'cancel', goal: selected })}
                        onDelete={(selected) => setGoalAction({ type: 'delete', goal: selected })}
                      />
                    );
                  })}

                  {activeGoals.length === 0 && (
                    <div className="col-span-full rounded-[14px] border border-white/6 bg-white/[0.03] px-4 py-10 text-center">
                      <p className="text-[0.95rem] font-medium text-[#dbe8e6]">No active fitness goals</p>
                      <p className="mt-2 text-[0.82rem] text-[#8ea09d]">
                        Create a goal to begin tracking a target.
                      </p>
                    </div>
                  )}
                </div>

                {completedGoals.length > 0 && (
                  <div className="mt-5 border-t border-white/6 pt-4">
                    <h4 className="text-[0.86rem] font-medium text-[#dbe8e6]">Completed Goals</h4>
                    <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                      {completedGoals.map((goal) => (
                        <div key={goal.goal_id} className="rounded-[12px] border border-[#44ffcf]/15 bg-[#0f2620] p-3">
                          <div className="flex items-center gap-2 text-[#7fe9d8]">
                            <CheckCircle2 size={15} />
                            <span className="text-[0.82rem] font-medium">{getGoalTypeLabel(goal.goal_type)}</span>
                          </div>
                          <p className="mt-2 text-[0.78rem] text-[#9caead]">
                            Target: {Number(goal.target_value).toFixed(1)} {goal.target_unit}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <section className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <ProgressChart
                  title="Weight Progress"
                  subtitle={`${getRangeLabel(range)} • ${rangedRecords.length} record${rangedRecords.length === 1 ? '' : 's'}`}
                  fieldLabel="kg"
                  records={rangedRecords}
                  points={weightChartPoints}
                  field="body_weight"
                  range={range}
                  setRange={setRange}
                />

                <ProgressChart
                  title="BMI Progress"
                  subtitle="Calculated from profile height and recorded body weight"
                  fieldLabel="BMI"
                  records={rangedRecords}
                  points={bmiChartPoints}
                  field="bmi_value"
                  range={range}
                  setRange={setRange}
                />
              </section>

              <section className="mt-4 rounded-[18px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015)]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[1rem] font-medium text-[#dbe8e6]">Exercise Personal Records</h3>
                    <p className="mt-1 text-[0.78rem] text-[#96a8a6]">
                      Track best lifts, reps, times, and duration per exercise.
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {personalRecords.slice(0, 4).map((record) => (
                    <article
                      key={record.record_id}
                      className="rounded-[14px] border border-white/7 bg-[#0f1615]/90 p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.01)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/8 bg-[#171f22] text-[#cdb7ff]">
                          <Award size={16} />
                        </span>
                        <span className="rounded-full border border-[#cdb0ff]/20 bg-[#1a1530] px-2 py-1 text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-[#d8d2ff]">
                          {record.record_type}
                        </span>
                      </div>

                      <p className="mt-4 text-[0.82rem] text-[#9caead]">{getExerciseName(record)}</p>
                      <p className="mt-1 text-[1.55rem] font-semibold text-[#dce9e7]">
                        {Number(record.record_value).toFixed(1)}
                        <span className="ml-1 text-[0.82rem] font-medium text-[#8b9b99]">
                          {record.record_unit}
                        </span>
                      </p>
                      <p className="mt-1 text-[0.7rem] text-[#869693]">
                        Achieved on {formatReadableDate(record.record_date)}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openEditPersonalRecordModal(record)}
                          className="inline-flex h-8 items-center gap-1 rounded-full border border-white/8 bg-white/[0.04] px-3 text-[0.72rem] font-medium text-[#deece9] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
                        >
                          <Pencil size={12} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setPersonalRecordToDelete(record)}
                          className="inline-flex h-8 items-center gap-1 rounded-full border border-red-400/20 bg-red-500/10 px-3 text-[0.72rem] font-medium text-red-200 transition hover:bg-red-500/15"
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    </article>
                  ))}

                  {personalRecords.length === 0 && (
                    <div className="col-span-full rounded-[14px] border border-white/6 bg-white/[0.03] px-4 py-10 text-center">
                      <p className="text-[0.95rem] font-medium text-[#dbe8e6]">No personal records yet</p>
                      <p className="mt-2 text-[0.82rem] text-[#8ea09d]">
                        Add your first exercise personal record to track strength or performance progress.
                      </p>
                    </div>
                  )}
                </div>
              </section>

              <section className="mt-4 rounded-[18px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015)]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[1rem] font-medium text-[#dbe8e6]">Achievements</h3>
                    <p className="mt-1 text-[0.78rem] text-[#96a8a6]">
                      Rewards earned from goals and personal milestones.
                    </p>
                  </div>
                  <span className="rounded-full border border-[#cdb0ff]/20 bg-[#1a1530] px-3 py-1 text-[0.68rem] font-semibold text-[#d8d2ff]">
                    {achievements.length} earned
                  </span>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {achievements.slice(0, 4).map((achievement) => (
                    <button
                      key={achievement.achievement_id}
                      type="button"
                      onClick={() => setAchievementModal(achievement)}
                      className="rounded-[14px] border border-white/7 bg-[#0f1615]/90 p-4 text-left transition hover:border-[#cdb0ff]/25 hover:bg-white/[0.04]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#8f4aff] to-[#bf86ff] text-white">
                          <Trophy size={17} />
                        </span>
                        {!achievement.is_read && (
                          <span className="rounded-full bg-[#44ffcf]/15 px-2 py-1 text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-[#7fe9d8]">
                            New
                          </span>
                        )}
                      </div>
                      <p className="mt-4 text-[0.92rem] font-semibold text-[#e2eceb]">{achievement.title}</p>
                      <p className="mt-2 line-clamp-2 text-[0.76rem] leading-5 text-[#8ea09d]">{achievement.description}</p>
                      <p className="mt-3 text-[0.68rem] text-[#869693]">
                        {new Date(achievement.earned_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </p>
                    </button>
                  ))}

                  {achievements.length === 0 && (
                    <div className="col-span-full rounded-[14px] border border-white/6 bg-white/[0.03] px-4 py-10 text-center">
                      <p className="text-[0.95rem] font-medium text-[#dbe8e6]">No achievements yet</p>
                      <p className="mt-2 text-[0.82rem] text-[#8ea09d]">
                        Reach a goal or set a personal record to earn your first reward.
                      </p>
                    </div>
                  )}
                </div>
              </section>

              <section className="mt-4 rounded-[18px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015)]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[1rem] font-medium text-[#dbe8e6]">Progress Records</h3>
                    <p className="mt-1 text-[0.78rem] text-[#96a8a6]">
                      Newest records are shown first. Edit or delete records when needed.
                    </p>
                  </div>
                  {previousRecord && latestRecord && (
                    <span className="rounded-full border border-white/8 bg-white/[0.04] px-3 py-1 text-[0.72rem] text-[#dbe8e5]">
                      Latest: {Number(latestRecord.body_weight).toFixed(1)} kg from {Number(previousRecord.body_weight).toFixed(1)} kg
                    </span>
                  )}
                </div>

                <div className="mt-4 overflow-hidden rounded-[14px] border border-white/6">
                  <div className="grid grid-cols-[1fr_1fr_1fr_1.4fr_0.9fr] gap-3 border-b border-white/6 bg-white/[0.03] px-4 py-3 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-[#8f9f9d]">
                    <span>Date</span>
                    <span>Weight</span>
                    <span>BMI</span>
                    <span>Notes</span>
                    <span>Actions</span>
                  </div>

                  <div className="divide-y divide-white/6 bg-[#0f1615]/90">
                    {filteredRecords.length === 0 && (
                      <div className="px-4 py-10 text-center">
                        <p className="text-[0.95rem] font-medium text-[#dbe8e6]">No progress records yet</p>
                        <p className="mt-2 text-[0.82rem] text-[#8ea09d]">
                          Add your first body weight record to start tracking progress.
                        </p>
                      </div>
                    )}

                    {[...filteredRecords].reverse().map((record) => (
                      <div
                        key={record.progress_id}
                        className="grid grid-cols-[1fr_1fr_1fr_1.4fr_0.9fr] gap-3 px-4 py-4 text-left"
                      >
                        <span className="text-[0.9rem] text-[#e2eceb]">{formatReadableDate(record.record_date)}</span>
                        <span className="text-[0.9rem] text-[#dce9e7]">{Number(record.body_weight).toFixed(1)} kg</span>
                        <span className="text-[0.9rem] text-[#dce9e7]">{Number(record.bmi_value).toFixed(1)}</span>
                        <span className="text-[0.82rem] text-[#8ea09d]">{record.notes || 'No notes added'}</span>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(record)}
                            className="inline-flex h-8 items-center gap-1 rounded-full border border-white/8 bg-white/[0.04] px-3 text-[0.72rem] font-medium text-[#deece9] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
                          >
                            <Pencil size={12} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setRecordToDelete(record)}
                            className="inline-flex h-8 items-center gap-1 rounded-full border border-red-400/20 bg-red-500/10 px-3 text-[0.72rem] font-medium text-red-200 transition hover:bg-red-500/15"
                          >
                            <Trash2 size={12} /> Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          </main>
        </div>
      </div>

      {showFormModal && (
        <ProgressRecordModal
          formMode={formMode}
          formData={formData}
          setFormData={setFormData}
          bmiPreview={bmiPreview}
          profile={profile}
          saving={saving}
          canSaveProgress={canSaveProgress}
          closeFormModal={closeFormModal}
          handleSaveProgress={handleSaveProgress}
        />
      )}

      {showPersonalRecordModal && (
        <PersonalRecordModal
          personalRecordMode={personalRecordMode}
          personalRecordForm={personalRecordForm}
          setPersonalRecordForm={setPersonalRecordForm}
          personalRecordTypes={personalRecordTypes}
          exercises={exercises}
          saving={saving}
          closePersonalRecordModal={closePersonalRecordModal}
          handleSavePersonalRecord={handleSavePersonalRecord}
        />
      )}

      {showGoalModal && (
        <GoalModal
          goalMode={goalMode}
          goalForm={goalForm}
          setGoalForm={setGoalForm}
          saving={saving}
          onGoalTypeChange={handleGoalTypeChange}
          closeGoalModal={closeGoalModal}
          handleSaveGoal={handleSaveGoal}
        />
      )}

      {goalAction && (
        <GoalActionModal
          goalAction={goalAction}
          saving={saving}
          setGoalAction={setGoalAction}
          handleGoalAction={handleGoalAction}
        />
      )}

      {achievementModal && (
        <AchievementModal
          achievement={achievementModal}
          closeAchievementModal={closeAchievementModal}
        />
      )}

      {recordToDelete && (
        <DeleteProgressModal
          recordToDelete={recordToDelete}
          saving={saving}
          setRecordToDelete={setRecordToDelete}
          handleDeleteProgress={handleDeleteProgress}
        />
      )}

      {personalRecordToDelete && (
        <DeletePersonalRecordModal
          personalRecordToDelete={personalRecordToDelete}
          saving={saving}
          setPersonalRecordToDelete={setPersonalRecordToDelete}
          handleDeletePersonalRecord={handleDeletePersonalRecord}
        />
      )}
    </div>
  );
}

function GoalCard({ goal, currentValue, progress, onEdit, onCancel, onDelete }) {
  return (
    <article className="rounded-[14px] border border-white/7 bg-[#0f1615]/90 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[#cdb7ff]">
            {getGoalTypeLabel(goal.goal_type)}
          </p>
          <p className="mt-2 text-[1.2rem] font-semibold text-[#e2eceb]">
            {currentValue === null || currentValue === undefined
              ? 'No current value'
              : `${Number(currentValue).toFixed(1)} ${goal.target_unit}`}
          </p>
          <p className="mt-1 text-[0.76rem] text-[#8ea09d]">
            Target: {Number(goal.target_value).toFixed(1)} {goal.target_unit}
          </p>
        </div>
        <Target size={18} className="text-[#7fe9d8]" />
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-[0.7rem] text-[#8ea09d]">
          <span>Progress</span>
          <span>{progress}%</span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#8f4aff] to-[#44ffcf]"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {goal.target_date && (
        <p className="mt-3 text-[0.72rem] text-[#8ea09d]">
          Target date: {formatReadableDate(goal.target_date)}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => onEdit(goal)} className="inline-flex h-8 items-center gap-1 rounded-full border border-white/8 bg-white/[0.04] px-3 text-[0.72rem] text-[#deece9]">
          <Pencil size={12} /> Edit
        </button>
        <button type="button" onClick={() => onCancel(goal)} className="inline-flex h-8 items-center gap-1 rounded-full border border-[#f7b85b]/20 bg-[#2b2418] px-3 text-[0.72rem] text-[#f7b85b]">
          <Ban size={12} /> Cancel
        </button>
        <button type="button" onClick={() => onDelete(goal)} className="inline-flex h-8 items-center gap-1 rounded-full border border-red-400/20 bg-red-500/10 px-3 text-[0.72rem] text-red-200">
          <Trash2 size={12} /> Delete
        </button>
      </div>
    </article>
  );
}

function GoalModal({ goalMode, goalForm, setGoalForm, saving, onGoalTypeChange, closeGoalModal, handleSaveGoal }) {
  const canChooseDirection = ['target_weight', 'target_bmi'].includes(goalForm.goal_type);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-[18px] border border-white/8 bg-[#071714] p-5 shadow-[0_0_60px_rgba(181,140,255,0.16)]">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[1.15rem] font-semibold text-[#e2eceb]">
              {goalMode === 'edit' ? 'Edit Fitness Goal' : 'Add Fitness Goal'}
            </h3>
            <p className="mt-1 text-[0.8rem] text-[#95a6a4]">Set a measurable target to track on your Progress page.</p>
          </div>
          <button type="button" onClick={closeGoalModal} className="text-[#97a7a5]"><X size={18} /></button>
        </div>

        <form onSubmit={handleSaveGoal} className="mt-5 grid gap-3">
          <select
            value={goalForm.goal_type}
            onChange={(event) => onGoalTypeChange(event.target.value)}
            className="h-11 rounded-[12px] border border-white/8 bg-[#0b1715] px-4 text-[#e2eceb] outline-none"
            required
          >
            {goalTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>

          {canChooseDirection && (
            <select
              value={goalForm.goal_direction}
              onChange={(event) => setGoalForm((current) => ({ ...current, goal_direction: event.target.value }))}
              className="h-11 rounded-[12px] border border-white/8 bg-[#0b1715] px-4 text-[#e2eceb] outline-none"
            >
              <option value="decrease">Decrease to target</option>
              <option value="increase">Increase to target</option>
              <option value="reach">Reach target</option>
            </select>
          )}

          <div className="grid gap-3 sm:grid-cols-[1fr_0.7fr]">
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={goalForm.target_value}
              onChange={(event) => setGoalForm((current) => ({ ...current, target_value: event.target.value }))}
              placeholder="Target value"
              className="h-11 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 text-[#e2eceb] outline-none placeholder:text-[#758684]"
              required
            />
            <input
              type="text"
              value={goalForm.target_unit}
              readOnly
              className="h-11 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 text-[#9caead] outline-none"
            />
          </div>

          <input
            type="date"
            value={goalForm.target_date}
            onChange={(event) => setGoalForm((current) => ({ ...current, target_date: event.target.value }))}
            className="h-11 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 text-[#e2eceb] outline-none"
          />

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={closeGoalModal} className="h-11 rounded-full border border-white/8 px-4 text-[0.9rem] text-[#dbe8e6]" disabled={saving}>Cancel</button>
            <button type="submit" className="h-11 rounded-full bg-gradient-to-r from-[#8f4aff] to-[#bf86ff] px-5 text-[0.9rem] font-semibold text-white disabled:opacity-60" disabled={saving}>
              {saving ? 'Saving...' : goalMode === 'edit' ? 'Update Goal' : 'Save Goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AchievementModal({ achievement, closeAchievementModal }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 px-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md overflow-hidden rounded-[22px] border border-[#cdb0ff]/25 bg-[#071714] p-6 text-center shadow-[0_0_80px_rgba(155,88,255,0.28)]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(155,88,255,0.24),_transparent_48%)]" />
        <button
          type="button"
          onClick={closeAchievementModal}
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#dbe8e5]"
          aria-label="Close achievement"
        >
          <X size={16} />
        </button>

        <div className="relative">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#8f4aff] via-[#9b58ff] to-[#bf86ff] text-white shadow-[0_0_40px_rgba(181,140,255,0.5)]">
            <Trophy size={34} />
          </div>
          <p className="mt-5 text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-[#cdb7ff]">
            Achievement Unlocked
          </p>
          <h3 className="mt-3 text-[1.55rem] font-semibold tracking-[-0.04em] text-[#f1ecff]">
            {achievement.title}
          </h3>
          <p className="mx-auto mt-3 max-w-sm text-[0.9rem] leading-7 text-[#a7b7b4]">
            {achievement.description}
          </p>
          <button
            type="button"
            onClick={closeAchievementModal}
            className="mt-6 h-11 rounded-full bg-gradient-to-r from-[#8f4aff] to-[#bf86ff] px-6 text-[0.9rem] font-semibold text-white"
          >
            Awesome!
          </button>
        </div>
      </div>
    </div>
  );
}

function GoalActionModal({ goalAction, saving, setGoalAction, handleGoalAction }) {
  const deleting = goalAction.type === 'delete';

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-[18px] border border-white/8 bg-[#071714] p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-red-400/20 bg-red-500/10 text-red-200"><AlertTriangle size={18} /></div>
          <div>
            <h3 className="text-[1.1rem] font-semibold text-[#e2eceb]">{deleting ? 'Delete fitness goal?' : 'Cancel fitness goal?'}</h3>
            <p className="mt-2 text-[0.86rem] leading-6 text-[#97aaa8]">
              {deleting ? 'This permanently removes the goal.' : 'This keeps the goal record but marks it as cancelled.'}
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={() => setGoalAction(null)} className="h-10 rounded-full border border-white/8 px-4 text-[0.86rem] text-[#dbe8e6]" disabled={saving}>Go Back</button>
          <button type="button" onClick={handleGoalAction} className="h-10 rounded-full bg-red-500/80 px-5 text-[0.86rem] font-semibold text-white disabled:opacity-60" disabled={saving}>
            {saving ? 'Processing...' : deleting ? 'Delete' : 'Cancel Goal'}
          </button>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, meta, icon: Icon }) {
  return (
    <article className="rounded-[14px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#8f9f9d]">{label}</p>
          <p className="mt-2 text-[1.45rem] font-semibold text-[#e2eceb]">{value}</p>
          {meta && <p className="mt-1 text-[0.74rem] text-[#8ea09d]">{meta}</p>}
        </div>
        <Icon size={18} className="text-[#cdb7ff]" />
      </div>
    </article>
  );
}

function ProgressChart({ title, subtitle, records, points, field, fieldLabel, range, setRange }) {
  const chartLine = points.map(([x, y]) => `${x},${y}`).join(' ');
  const chartArea = points.length > 0 ? `${chartLine} 384,220 0,220` : '';
  const latest = records.length > 0 ? records[records.length - 1] : null;

  return (
    <article className="rounded-[14px] border border-white/7 bg-[linear-gradient(180deg,#121816_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015),0_0_32px_rgba(181,140,255,0.06)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[1rem] font-medium text-[#dbe8e6]">{title}</h3>
          <p className="mt-1 text-[0.78rem] text-[#96a8a6]">{subtitle}</p>
        </div>

        <div className="flex items-center gap-1 rounded-full border border-white/8 bg-white/[0.03] p-1">
          {['1M', '6M', 'ALL'].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setRange(item)}
              className={`rounded-full px-3 py-1 text-[0.72rem] font-medium transition ${
                range === item
                  ? 'bg-[#c9b0ff]/90 font-semibold text-[#1d1330]'
                  : 'text-[#8b9b99] hover:text-[#d8e4e1]'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mt-4 h-[230px] rounded-[10px] bg-[linear-gradient(180deg,#0f1615_0%,#121a19_100%)] p-2 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.02)]">
        {latest && (
          <div className="absolute left-[58%] top-[16%] -translate-x-1/2 rounded-lg border border-white/10 bg-[#0d1716]/95 px-3 py-2 text-center shadow-[0_8px_20px_rgba(0,0,0,0.35)]">
            <p className="text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-[#8b9b99]">Latest</p>
            <p className="text-[0.85rem] font-semibold text-[#dce9e7]">
              {Number(latest[field]).toFixed(1)} {fieldLabel}
            </p>
          </div>
        )}

        {points.length === 0 ? (
          <div className="flex h-full items-center justify-center text-[0.86rem] text-[#8ea09d]">
            No records available for this chart.
          </div>
        ) : (
          <svg viewBox="0 0 384 220" className="h-full w-full overflow-visible">
            <defs>
              <linearGradient id={`${field}TrendGlow`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#e1cbff" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#b998ff" stopOpacity="0.85" />
              </linearGradient>
              <linearGradient id={`${field}TrendFill`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d9c7ff" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#d9c7ff" stopOpacity="0" />
              </linearGradient>
            </defs>

            {points.length > 1 && <polyline fill={`url(#${field}TrendFill)`} points={chartArea} />}

            <polyline
              fill="none"
              stroke={`url(#${field}TrendGlow)`}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={chartLine}
              className="drop-shadow-[0_0_10px_rgba(195,169,255,0.6)]"
            />

            {points.map(([x, y], index) => (
              <circle key={`${x}-${y}-${index}`} cx={x} cy={y} r="4" fill="#d9c7ff" />
            ))}
          </svg>
        )}
      </div>
    </article>
  );
}

function ProgressRecordModal({
  formMode,
  formData,
  setFormData,
  bmiPreview,
  profile,
  saving,
  canSaveProgress,
  closeFormModal,
  handleSaveProgress,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-[18px] border border-white/8 bg-[#071714] p-5 shadow-[0_0_60px_rgba(181,140,255,0.16)]">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[1.15rem] font-semibold text-[#e2eceb]">
              {formMode === 'edit' ? 'Edit Progress Record' : 'Add Progress Record'}
            </h3>
            <p className="mt-1 text-[0.8rem] text-[#95a6a4]">
              BMI will be calculated using your profile height.
            </p>
          </div>
          <button type="button" onClick={closeFormModal} className="text-[#97a7a5]">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSaveProgress} className="mt-5 grid gap-3">
          <input
            type="date"
            value={formData.record_date}
            onChange={(event) =>
              setFormData((current) => ({ ...current, record_date: event.target.value }))
            }
            className="h-11 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 text-[#e2eceb] outline-none"
            required
          />

          <input
            type="number"
            min="1"
            step="0.1"
            value={formData.body_weight}
            onChange={(event) =>
              setFormData((current) => ({ ...current, body_weight: event.target.value }))
            }
            placeholder="Body weight in kg"
            className="h-11 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 text-[#e2eceb] outline-none placeholder:text-[#758684]"
            required
          />

          <div className="rounded-[12px] border border-white/8 bg-white/[0.03] px-4 py-3">
            <p className="text-[0.65rem] uppercase tracking-[0.22em] text-[#8ea09d]">Calculated BMI</p>
            <p className="mt-1 text-[1.05rem] font-semibold text-[#e2eceb]">
              {bmiPreview ? bmiPreview.toFixed(1) : 'Enter weight first'}
            </p>
            <p className="mt-1 text-[0.76rem] text-[#8ea09d]">
              Profile height: {profile?.height_cm ? `${profile.height_cm} cm` : 'Not set'}
            </p>
          </div>

          <textarea
            value={formData.notes}
            onChange={(event) =>
              setFormData((current) => ({ ...current, notes: event.target.value }))
            }
            placeholder="Optional progress notes"
            className="min-h-24 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 py-3 text-[#e2eceb] outline-none placeholder:text-[#758684]"
          />

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closeFormModal}
              className="h-11 rounded-full border border-white/8 px-4 text-[0.9rem] text-[#dbe8e6]"
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-11 rounded-full bg-gradient-to-r from-[#8f4aff] to-[#bf86ff] px-5 text-[0.9rem] font-semibold text-white disabled:opacity-60"
              disabled={saving || !canSaveProgress}
            >
              {saving ? 'Saving...' : formMode === 'edit' ? 'Update Progress' : 'Save Progress'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PersonalRecordModal({
  personalRecordMode,
  personalRecordForm,
  setPersonalRecordForm,
  personalRecordTypes,
  exercises,
  saving,
  closePersonalRecordModal,
  handleSavePersonalRecord,
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-[18px] border border-white/8 bg-[#071714] p-5 shadow-[0_0_60px_rgba(181,140,255,0.16)]">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[1.15rem] font-semibold text-[#e2eceb]">
              {personalRecordMode === 'edit' ? 'Edit Personal Record' : 'Add Personal Record'}
            </h3>
            <p className="mt-1 text-[0.8rem] text-[#95a6a4]">
              Select an exercise and record your best performance.
            </p>
          </div>
          <button type="button" onClick={closePersonalRecordModal} className="text-[#97a7a5]">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSavePersonalRecord} className="mt-5 grid gap-3">
          <select
            value={personalRecordForm.exercise_id}
            onChange={(event) =>
              setPersonalRecordForm((current) => ({
                ...current,
                exercise_id: event.target.value,
              }))
            }
            className="h-11 rounded-[12px] border border-white/8 bg-[#0b1715] px-4 text-[#e2eceb] outline-none"
            required
          >
            <option value="">Select exercise</option>
            {exercises.map((exercise) => (
              <option key={exercise.exercise_id} value={exercise.exercise_id}>
                {exercise.exercise_name}
              </option>
            ))}
          </select>

          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={personalRecordForm.record_type}
              onChange={(event) => {
                const nextType = event.target.value;

                setPersonalRecordForm((current) => ({
                  ...current,
                  record_type: nextType,
                  record_unit: getDefaultUnit(nextType),
                }));
              }}
              className="h-11 rounded-[12px] border border-white/8 bg-[#0b1715] px-4 text-[#e2eceb] outline-none"
              required
            >
              {personalRecordTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={personalRecordForm.record_date}
              onChange={(event) =>
                setPersonalRecordForm((current) => ({
                  ...current,
                  record_date: event.target.value,
                }))
              }
              className="h-11 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 text-[#e2eceb] outline-none"
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_0.75fr]">
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={personalRecordForm.record_value}
              onChange={(event) =>
                setPersonalRecordForm((current) => ({
                  ...current,
                  record_value: event.target.value,
                }))
              }
              placeholder="Record value"
              className="h-11 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 text-[#e2eceb] outline-none placeholder:text-[#758684]"
              required
            />

            <input
              type="text"
              value={personalRecordForm.record_unit}
              onChange={(event) =>
                setPersonalRecordForm((current) => ({
                  ...current,
                  record_unit: event.target.value,
                }))
              }
              placeholder="Unit"
              className="h-11 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 text-[#e2eceb] outline-none placeholder:text-[#758684]"
              required
            />
          </div>

          <textarea
            value={personalRecordForm.notes}
            onChange={(event) =>
              setPersonalRecordForm((current) => ({
                ...current,
                notes: event.target.value,
              }))
            }
            placeholder="Optional notes"
            className="min-h-24 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 py-3 text-[#e2eceb] outline-none placeholder:text-[#758684]"
          />

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={closePersonalRecordModal}
              className="h-11 rounded-full border border-white/8 px-4 text-[0.9rem] text-[#dbe8e6]"
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-11 rounded-full bg-gradient-to-r from-[#8f4aff] to-[#bf86ff] px-5 text-[0.9rem] font-semibold text-white disabled:opacity-60"
              disabled={saving || exercises.length === 0}
            >
              {saving
                ? 'Saving...'
                : personalRecordMode === 'edit'
                  ? 'Update Personal Record'
                  : 'Save Personal Record'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteProgressModal({
  recordToDelete,
  saving,
  setRecordToDelete,
  handleDeleteProgress,
}) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-[18px] border border-white/8 bg-[#071714] p-5 shadow-[0_0_60px_rgba(181,140,255,0.16)]">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-red-400/20 bg-red-500/10 text-red-200">
            <AlertTriangle size={18} />
          </div>
          <div>
            <h3 className="text-[1.1rem] font-semibold text-[#e2eceb]">Delete progress record?</h3>
            <p className="mt-2 text-[0.86rem] leading-6 text-[#97aaa8]">
              This will permanently delete the record from {formatReadableDate(recordToDelete.record_date)}.
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setRecordToDelete(null)}
            className="h-10 rounded-full border border-white/8 px-4 text-[0.86rem] text-[#dbe8e6]"
            disabled={saving}
          >
            Go Back
          </button>
          <button
            type="button"
            onClick={handleDeleteProgress}
            className="h-10 rounded-full bg-red-500/80 px-5 text-[0.86rem] font-semibold text-white disabled:opacity-60"
            disabled={saving}
          >
            {saving ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}

function DeletePersonalRecordModal({
  personalRecordToDelete,
  saving,
  setPersonalRecordToDelete,
  handleDeletePersonalRecord,
}) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-[18px] border border-white/8 bg-[#071714] p-5 shadow-[0_0_60px_rgba(181,140,255,0.16)]">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-red-400/20 bg-red-500/10 text-red-200">
            <AlertTriangle size={18} />
          </div>
          <div>
            <h3 className="text-[1.1rem] font-semibold text-[#e2eceb]">Delete personal record?</h3>
            <p className="mt-2 text-[0.86rem] leading-6 text-[#97aaa8]">
              This will permanently delete your {personalRecordToDelete.record_type} record for {getExerciseName(personalRecordToDelete)}.
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setPersonalRecordToDelete(null)}
            className="h-10 rounded-full border border-white/8 px-4 text-[0.86rem] text-[#dbe8e6]"
            disabled={saving}
          >
            Go Back
          </button>
          <button
            type="button"
            onClick={handleDeletePersonalRecord}
            className="h-10 rounded-full bg-red-500/80 px-5 text-[0.86rem] font-semibold text-white disabled:opacity-60"
            disabled={saving}
          >
            {saving ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default Progress;