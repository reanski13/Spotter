import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Dumbbell,
  Edit3,
  Eye,
  Flame,
  LayoutGrid,
  ListChecks,
  Plus,
  Search,
  Sparkles,
  SquareActivity,
  Trash2,
  UserCircle2,
  X,
} from 'lucide-react';
import heroMark from '../../assets/hero.png';
import { waitForCurrentUser } from '../../services/authService';
import { getExerciseLibrary } from '../../services/exerciseService';
import {
  createWorkout,
  deleteWorkout,
  getUserWorkouts,
  updateWorkout,
} from '../../services/workoutService';
import {
  getUserAchievements,
  markAchievementAsRead,
} from '../../services/achievementService';
import { evaluateWorkoutRewards } from '../../services/rewardService';

const sidebarItems = [
  { label: 'Dashboard', icon: LayoutGrid, to: '/dashboard' },
  { label: 'Workouts', icon: Dumbbell, to: '/workouts', active: true },
  { label: 'Schedule', icon: CalendarDays, to: '/schedule' },
  { label: 'Progress', icon: SquareActivity, to: '/progress' },
  { label: 'AI Coach', icon: Sparkles, to: '/ai-coach' },
  { label: 'Profile', icon: UserCircle2, to: '/profile' },
];

const emptyExerciseRow = {
  exercise_id: '',
  sets: 3,
  reps: 10,
  weight_used: '',
};

function getInitials(fullName = '') {
  const safeName = fullName.trim();

  if (!safeName) {
    return 'SP';
  }

  const parts = safeName.split(/\s+/);

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getDisplayName(user) {
  return user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Spotter User';
}

function formatDate(dateString) {
  if (!dateString) {
    return 'No date';
  }

  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateForInput(dateString) {
  if (!dateString) {
    return new Date().toISOString().split('T')[0];
  }

  return dateString.split('T')[0];
}

function getWorkoutVolume(workout) {
  return (workout.workout_exercises ?? []).reduce((total, entry) => {
    const sets = Number(entry.sets) || 0;
    const reps = Number(entry.reps) || 0;
    const weight = Number(entry.weight_used) || 0;

    return total + sets * reps * weight;
  }, 0);
}

function getWorkoutExerciseCount(workout) {
  return workout.workout_exercises?.length ?? 0;
}

function filterExercises(exercises, query) {
  const normalizedQuery = query.trim().toLowerCase();

  if (!normalizedQuery) {
    return exercises;
  }

  return exercises.filter((exercise) => {
    const fields = [
      exercise.exercise_name,
      exercise.muscle_group,
      exercise.equipment_needed,
      exercise.difficulty_level,
    ];

    return fields.some((field) => String(field ?? '').toLowerCase().includes(normalizedQuery));
  });
}

function WorkoutTracker({ mode = 'active' }) {
  const navigate = useNavigate();
  const isHistoryView = mode === 'history';

  const [user, setUser] = useState(null);
  const [workouts, setWorkouts] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [pageLoading, setPageLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showWorkoutModal, setShowWorkoutModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [editingWorkout, setEditingWorkout] = useState(null);
  const [selectedWorkout, setSelectedWorkout] = useState(null);
  const [achievements, setAchievements] = useState([]);
  const [achievementModal, setAchievementModal] = useState(null);

  const filteredExercises = useMemo(
    () => filterExercises(exercises, searchQuery),
    [exercises, searchQuery]
  );

  const latestWorkout = workouts[0] ?? null;
  const displayName = getDisplayName(user);
  const initials = getInitials(displayName);
  const totalWorkoutCount = workouts.length;
  const totalExerciseEntries = workouts.reduce(
    (total, workout) => total + getWorkoutExerciseCount(workout),
    0
  );
  const totalVolume = workouts.reduce((total, workout) => total + getWorkoutVolume(workout), 0);
  const unreadAchievementCount = achievements.filter((achievement) => !achievement.is_read).length;

  useEffect(() => {
    loadWorkoutPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadWorkoutPage() {
    setPageLoading(true);
    setErrorMessage('');

    try {
      const currentUser = await waitForCurrentUser();

      if (!currentUser) {
        navigate('/login', { replace: true });
        return;
      }

      const [workoutData, exerciseData, achievementData] = await Promise.all([
        getUserWorkouts(currentUser.id),
        getExerciseLibrary(),
        getUserAchievements(currentUser.id),
      ]);

      setUser(currentUser);
      setWorkouts(workoutData);
      setExercises(exerciseData);
      setAchievements(achievementData);
    } catch (error) {
      setErrorMessage(error.message || 'Failed to load workout page.');
    } finally {
      setPageLoading(false);
    }
  }

  function openCreateModal() {
    setEditingWorkout(null);
    setShowWorkoutModal(true);
    setSuccessMessage('');
    setErrorMessage('');
  }

  function openEditModal(workout) {
    setEditingWorkout(workout);
    setShowWorkoutModal(true);
    setSuccessMessage('');
    setErrorMessage('');
  }

  function openDetailsModal(workout) {
    setSelectedWorkout(workout);
    setShowDetailsModal(true);
  }

  function openDeleteModal(workout) {
    setSelectedWorkout(workout);
    setShowDeleteModal(true);
    setSuccessMessage('');
    setErrorMessage('');
  }

  async function handleSaveWorkout(formData) {
    if (!user) {
      setErrorMessage('You must be logged in to save workouts.');
      return;
    }

    setSaving(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      if (editingWorkout) {
        await updateWorkout(editingWorkout.workout_id, {
          ...formData,
          user_id: user.id,
        });

        const refreshedWorkouts = await getUserWorkouts(user.id);
        setWorkouts(refreshedWorkouts);
        setSuccessMessage('Workout updated successfully.');
      } else {
        const previousWorkouts = [...workouts];

        await createWorkout({
          ...formData,
          user_id: user.id,
        });

        const refreshedWorkouts = await getUserWorkouts(user.id);
        setWorkouts(refreshedWorkouts);

        const rewardResult = await evaluateWorkoutRewards({
          userId: user.id,
          workouts: refreshedWorkouts,
          previousWorkouts,
        });

        if (rewardResult.earnedAchievements?.length > 0) {
          setAchievements((current) => [
            ...rewardResult.earnedAchievements,
            ...current.filter(
              (achievement) =>
                !rewardResult.earnedAchievements.some(
                  (earned) => earned.achievement_id === achievement.achievement_id
                )
            ),
          ]);
          setAchievementModal(rewardResult.earnedAchievements[0]);
        }

        setSuccessMessage('Workout created successfully.');
      }

      setShowWorkoutModal(false);
      setEditingWorkout(null);
    } catch (error) {
      setErrorMessage(error.message || 'Workout operation failed.');
    } finally {
      setSaving(false);
    }
  }

  async function closeAchievementModal() {
    const achievement = achievementModal;
    setAchievementModal(null);

    if (!achievement || achievement.is_read || !user?.id) {
      return;
    }

    try {
      const updated = await markAchievementAsRead(
        achievement.achievement_id,
        user.id
      );

      setAchievements((current) =>
        current.map((item) =>
          item.achievement_id === updated.achievement_id ? updated : item
        )
      );
    } catch (error) {
      setErrorMessage(error.message || 'Failed to update achievement notification.');
    }
  }

  async function handleConfirmDelete() {
    if (!selectedWorkout || !user) {
      return;
    }

    setDeleting(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      await deleteWorkout(selectedWorkout.workout_id, user.id);
      setShowDeleteModal(false);
      setSelectedWorkout(null);
      setSuccessMessage('Workout deleted successfully.');
      await loadWorkoutPage();
    } catch (error) {
      setErrorMessage(error.message || 'Failed to delete workout.');
    } finally {
      setDeleting(false);
    }
  }

  if (pageLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#021312] text-[#e4ecea]">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-4 text-sm text-[#dce9e7]">
          Loading workouts...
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
            <button
              type="button"
              onClick={openCreateModal}
              className="flex h-12 w-full items-center justify-center rounded-full bg-gradient-to-r from-[#8c4dff] via-[#995bff] to-[#b487ff] text-[0.95rem] font-semibold text-white shadow-[0_14px_34px_rgba(140,77,255,0.38)] transition hover:translate-y-[-1px]"
            >
              Start Workout
            </button>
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
                placeholder="Search exercises, workouts, or muscles..."
                className="h-11 w-full max-w-[920px] rounded-full border border-white/5 bg-[#0b1715] pl-11 pr-4 text-[0.92rem] text-[#deece9] placeholder:text-[#6f8381] outline-none transition focus:border-[#b89bff]/35 focus:ring-2 focus:ring-[#b89bff]/10"
              />
            </div>

            <div className="ml-auto flex items-center gap-3">
              <button className="flex h-9 w-9 items-center justify-center rounded-full border border-white/6 bg-white/[0.04] text-[#dbe8e5] transition hover:border-white/15 hover:bg-white/[0.06] xl:hidden" aria-label="Search">
                <Search size={16} />
              </button>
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
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#9b58ff] px-1 text-[0.6rem] font-bold text-white">
                    {unreadAchievementCount > 9 ? '9+' : unreadAchievementCount}
                  </span>
                )}
              </button>
              <Link
                to="/profile"
                className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-[#0d221f]"
                aria-label="Open profile"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#d8c7ff] to-[#8f5dff] text-[0.65rem] font-semibold text-white">
                  {initials}
                </div>
              </Link>
            </div>
          </header>

          <main className="spotter-scroll relative z-10 flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8 xl:px-10 2xl:px-12">
            <div className="mx-auto max-w-[1720px]">
              <section className="mb-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#6e58ff]/30 bg-[#14162a]/80 px-4 py-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-[#d8d2ff] shadow-[0_0_20px_rgba(126,92,255,0.18)] backdrop-blur">
                  <span className="h-2 w-2 rounded-full bg-[#d8d2ff] shadow-[0_0_10px_rgba(216,210,255,0.8)]" />
                  {isHistoryView ? 'Workout History Mode' : 'Workout Tracker'}
                </div>

                {successMessage && (
                  <div className="mt-4 rounded-[14px] border border-emerald-400/25 bg-emerald-500/10 px-4 py-3 text-[0.86rem] text-emerald-200">
                    {successMessage}
                  </div>
                )}

                {errorMessage && (
                  <div className="mt-4 rounded-[14px] border border-red-400/25 bg-red-500/10 px-4 py-3 text-[0.86rem] text-red-200">
                    {errorMessage}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="text-[clamp(1.8rem,2vw,2.35rem)] font-semibold tracking-[-0.05em] text-[#dce9e7]">
                      {isHistoryView ? 'Workout History' : 'Workout Tracking'}
                    </h2>
                    <p className="mt-2 max-w-[820px] text-[0.95rem] leading-7 text-[#97aaa8]">
                      {isHistoryView
                        ? 'View previous workout records sorted by most recent date.'
                        : 'Create, update, and manage workout records using your exercise library.'}
                    </p>
                  </div>

                  {!isHistoryView ? (
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-[#8f4aff] via-[#9b58ff] to-[#bf86ff] px-5 text-[0.9rem] font-semibold text-white shadow-[0_12px_34px_rgba(145,76,255,0.28)] transition hover:translate-y-[-1px]"
                      >
                        <Plus size={16} /> Create Workout
                      </button>

                      <Link
                        to="/history"
                        className="inline-flex h-11 items-center gap-2 rounded-full border border-white/8 bg-white/[0.04] px-4 text-[0.9rem] font-medium text-[#deece9] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
                      >
                        <ListChecks size={16} /> Workout History
                      </Link>
                    </div>
                  ) : (
                    <Link
                      to="/workouts"
                      className="inline-flex h-11 items-center gap-2 rounded-full border border-white/8 bg-white/[0.04] px-4 text-[0.9rem] font-medium text-[#deece9] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
                    >
                      <Dumbbell size={16} /> Back to Workouts
                    </Link>
                  )}
                </div>
              </section>

              <section className="grid gap-4 md:grid-cols-3">
                <SummaryCard
                  label="Workouts"
                  value={totalWorkoutCount}
                  meta="Saved workout records"
                  icon={Dumbbell}
                  chip="Total"
                />
                <SummaryCard
                  label="Exercises Logged"
                  value={totalExerciseEntries}
                  meta="Entries across all workouts"
                  icon={ListChecks}
                  chip="History"
                />
                <SummaryCard
                  label="Total Volume"
                  value={totalVolume > 0 ? `${totalVolume.toLocaleString()} kg` : '0 kg'}
                  meta="Sets × reps × weight"
                  icon={Flame}
                  chip="Volume"
                />
              </section>

              {!isHistoryView && (
                <section className="mt-4">
                  <article className="rounded-[18px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015)]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-[1.05rem] font-medium text-[#dbe8e6]">
                          {latestWorkout ? latestWorkout.workout_title : 'Latest Workout'}
                        </h3>
                        <p className="mt-1 text-[0.78rem] text-[#96a8a6]">
                          {latestWorkout
                            ? `${formatDate(latestWorkout.workout_date)} • ${getWorkoutExerciseCount(latestWorkout)} exercises logged`
                            : 'No workout records yet. Create your first workout to begin tracking.'}
                        </p>
                      </div>

                      {latestWorkout && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => openDetailsModal(latestWorkout)}
                            className="inline-flex h-10 items-center gap-2 rounded-full border border-white/8 bg-white/[0.04] px-4 text-[0.84rem] font-medium text-[#deece9] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
                          >
                            <Eye size={14} /> View
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(latestWorkout)}
                            className="inline-flex h-10 items-center gap-2 rounded-full border border-white/8 bg-white/[0.04] px-4 text-[0.84rem] font-medium text-[#deece9] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
                          >
                            <Edit3 size={14} /> Edit
                          </button>
                        </div>
                      )}
                    </div>

                    {latestWorkout ? (
                      <div className="mt-4 grid gap-3">
                        {latestWorkout.workout_exercises.map((entry) => (
                          <WorkoutExerciseCard key={entry.workout_exercise_id} entry={entry} />
                        ))}
                      </div>
                    ) : (
                      <EmptyState
                        title="No workout yet"
                        message="Create a workout record with a title, date, exercises, sets, reps, and weight used."
                      />
                    )}
                  </article>
                </section>
              )}

              <section className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.82fr)] xl:items-stretch">
                <article className="flex h-full min-h-0 flex-col rounded-[18px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015)]">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-[1rem] font-medium text-[#dbe8e6]">
                      {isHistoryView ? 'Previous Workout Records' : 'Workout Records'}
                    </h3>
                    <div className="flex items-center gap-2 text-[0.72rem] text-[#95a6a4]">
                      <ListChecks size={14} /> Click view to open details
                    </div>
                  </div>

                  <div className="mt-4 flex min-h-[420px] flex-1 flex-col overflow-hidden rounded-[14px] border border-white/6">
                    <div className="grid grid-cols-[1fr_1.15fr_0.65fr_0.75fr_0.9fr] gap-3 border-b border-white/6 bg-white/[0.03] px-4 py-3 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-[#8f9f9d]">
                      <span>Date</span>
                      <span>Workout Name</span>
                      <span>Exercises</span>
                      <span>Volume</span>
                      <span>Actions</span>
                    </div>

                    <div className="flex min-h-0 flex-1 flex-col divide-y divide-white/6 overflow-y-auto bg-[#0f1615]/90">
                      {workouts.length === 0 && (
                        <div className="p-4">
                          <EmptyState
                            title="No workout records found"
                            message="Your saved workouts will appear here after you create one."
                          />
                        </div>
                      )}

                      {workouts.map((workout) => (
                        <div
                          key={workout.workout_id}
                          className="grid w-full grid-cols-[1fr_1.15fr_0.65fr_0.75fr_0.9fr] gap-3 px-4 py-4 text-left transition hover:bg-white/[0.04]"
                        >
                          <div>
                            <p className="text-[0.9rem] text-[#e2eceb]">{formatDate(workout.workout_date)}</p>
                            <p className="mt-1 text-[0.7rem] text-[#849693]">Created {formatDate(workout.created_at)}</p>
                          </div>
                          <div>
                            <p className="text-[0.92rem] font-medium text-[#dbe8e6]">{workout.workout_title}</p>
                            <p className="mt-1 line-clamp-2 text-[0.72rem] text-[#8ea09d]">{workout.notes || 'No notes added.'}</p>
                          </div>
                          <span className="text-[0.9rem] text-[#dce9e7]">{getWorkoutExerciseCount(workout)}</span>
                          <span className="text-[0.9rem] text-[#dce9e7]">{getWorkoutVolume(workout).toLocaleString()} kg</span>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => openDetailsModal(workout)}
                              className="rounded-full border border-white/8 bg-white/[0.04] px-3 py-1.5 text-[0.72rem] text-[#dbe8e6] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
                            >
                              View
                            </button>
                            {!isHistoryView && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(workout)}
                                  className="rounded-full border border-white/8 bg-white/[0.04] px-3 py-1.5 text-[0.72rem] text-[#dbe8e6] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDeleteModal(workout)}
                                  className="rounded-full border border-red-400/20 bg-red-500/10 px-3 py-1.5 text-[0.72rem] text-red-200 transition hover:bg-red-500/15"
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </article>

                <aside className="flex h-full min-h-0 flex-col rounded-[18px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015)]">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-[1rem] font-medium text-[#dbe8e6]">Exercise Library</h3>
                    <div className="rounded-full border border-white/8 bg-white/[0.04] px-3 py-1 text-[0.64rem] uppercase tracking-[0.22em] text-[#dbe8e5]">
                      {filteredExercises.length} exercises
                    </div>
                  </div>

                  <p className="mt-2 text-[0.82rem] leading-6 text-[#95a6a4]">
                    Exercises are loaded from the exercise database and can be selected when creating workout records.
                  </p>

                  <div className="mt-4 rounded-[14px] border border-white/6 bg-[#0f1615] p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#8f9f9d]">Available Exercises</p>
                      <Search size={14} className="text-[#8ea09d]" />
                    </div>

                    <div className="spotter-scroll mt-3 max-h-[520px] space-y-2 overflow-y-auto pr-1">
                      {filteredExercises.length === 0 && (
                        <EmptyState
                          title="No exercises found"
                          message="Try another search or ask an administrator to add exercise entries."
                        />
                      )}

                      {filteredExercises.map((exercise) => (
                        <div
                          key={exercise.exercise_id}
                          className="rounded-[12px] border border-white/7 bg-white/[0.03] px-3 py-3 text-left transition hover:border-[#cdb0ff]/25 hover:bg-white/[0.06]"
                        >
                          <p className="text-[0.9rem] font-medium text-[#e2eceb]">{exercise.exercise_name}</p>
                          <p className="mt-1 text-[0.72rem] text-[#8d9f9d]">
                            {exercise.muscle_group || 'General'} • {exercise.equipment_needed || 'No equipment'}
                          </p>
                          <p className="mt-2 inline-flex rounded-full border border-white/8 bg-white/[0.04] px-2.5 py-1 text-[0.62rem] uppercase tracking-[0.18em] text-[#d9d2ff]">
                            {exercise.difficulty_level || 'Not set'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </aside>
              </section>
            </div>
          </main>
        </div>
      </div>

      <WorkoutFormModal
        open={showWorkoutModal}
        workout={editingWorkout}
        exercises={exercises}
        saving={saving}
        onClose={() => {
          setShowWorkoutModal(false);
          setEditingWorkout(null);
        }}
        onSave={handleSaveWorkout}
      />

      <WorkoutDetailsModal
        open={showDetailsModal}
        workout={selectedWorkout}
        onClose={() => {
          setShowDetailsModal(false);
          setSelectedWorkout(null);
        }}
      />

      <DeleteWorkoutModal
        open={showDeleteModal}
        workout={selectedWorkout}
        deleting={deleting}
        onClose={() => {
          setShowDeleteModal(false);
          setSelectedWorkout(null);
        }}
        onConfirm={handleConfirmDelete}
      />

      {achievementModal && (
        <AchievementUnlockedModal
          achievement={achievementModal}
          onClose={closeAchievementModal}
        />
      )}
    </div>
  );
}

function SummaryCard({ label, value, meta, icon: Icon, chip }) {
  return (
    <article className="rounded-[16px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_28px_rgba(185,140,255,0.08)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="inline-flex rounded-full border border-white/10 bg-[#151d1b] px-2.5 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-[#c6b3ff]">
            {chip}
          </div>
          <h3 className="mt-3 text-[1.2rem] font-semibold tracking-[-0.03em] text-[#dce9e7]">{label}</h3>
          <p className="mt-2 text-[2.1rem] font-semibold leading-none text-[#e8f1ef]">{value}</p>
          <p className="mt-2 text-[0.72rem] text-[#aab9b7]">{meta}</p>
        </div>
        <Icon size={18} className="text-[#cdb7ff]" />
      </div>
    </article>
  );
}

function WorkoutExerciseCard({ entry }) {
  return (
    <div className="rounded-[16px] border border-white/7 bg-[#0f1615]/90 p-3 shadow-[0_0_0_1px_rgba(255,255,255,0.01)] transition hover:border-[#cdb0ff]/20">
      <div className="flex items-start gap-3">
        <div className="flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-white/6 bg-[radial-gradient(circle_at_top,_rgba(183,109,255,0.16),_transparent_60%),linear-gradient(180deg,#12151e_0%,#0d1216_100%)]">
          <Dumbbell size={28} className="text-[#cdb7ff]" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h4 className="text-[1rem] font-medium text-[#e3eeec]">{entry.exercise?.exercise_name || 'Unknown Exercise'}</h4>
              <p className="mt-1 text-[0.8rem] text-[#93a5a3]">
                {entry.exercise?.muscle_group || 'General'} • {entry.exercise?.equipment_needed || 'No equipment'}
              </p>
            </div>
            <ChevronDown size={16} className="text-[#8a9997]" />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <MetricPill label="Sets" value={entry.sets} />
            <MetricPill label="Reps" value={entry.reps} />
            <MetricPill label="Weight" value={entry.weight_used ? `${entry.weight_used} kg` : 'Bodyweight'} />
          </div>
        </div>
      </div>
    </div>
  );
}

function WorkoutFormModal({ open, workout, exercises, saving, onClose, onSave }) {
  const [formData, setFormData] = useState({
    workout_title: '',
    workout_date: formatDateForInput(),
    notes: '',
    exercises: [{ ...emptyExerciseRow }],
  });
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!open) {
      return;
    }

    if (workout) {
      setFormData({
        workout_title: workout.workout_title || '',
        workout_date: formatDateForInput(workout.workout_date),
        notes: workout.notes || '',
        exercises:
          workout.workout_exercises?.length > 0
            ? workout.workout_exercises.map((entry) => ({
                exercise_id: entry.exercise_id || '',
                sets: entry.sets || 1,
                reps: entry.reps || 1,
                weight_used: entry.weight_used ?? '',
              }))
            : [{ ...emptyExerciseRow }],
      });
    } else {
      setFormData({
        workout_title: '',
        workout_date: formatDateForInput(),
        notes: '',
        exercises: [{ ...emptyExerciseRow }],
      });
    }

    setLocalError('');
  }, [open, workout]);

  if (!open) {
    return null;
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function handleExerciseChange(index, field, value) {
    setFormData((current) => ({
      ...current,
      exercises: current.exercises.map((entry, entryIndex) =>
        entryIndex === index
          ? {
              ...entry,
              [field]: value,
            }
          : entry
      ),
    }));
  }

  function addExerciseRow() {
    setFormData((current) => ({
      ...current,
      exercises: [...current.exercises, { ...emptyExerciseRow }],
    }));
  }

  function removeExerciseRow(index) {
    setFormData((current) => ({
      ...current,
      exercises:
        current.exercises.length === 1
          ? [{ ...emptyExerciseRow }]
          : current.exercises.filter((_, entryIndex) => entryIndex !== index),
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setLocalError('');

    if (!formData.workout_title.trim()) {
      setLocalError('Workout title is required.');
      return;
    }

    if (!formData.workout_date) {
      setLocalError('Workout date is required.');
      return;
    }

    if (!formData.exercises.some((entry) => entry.exercise_id)) {
      setLocalError('Please select at least one exercise.');
      return;
    }

    onSave(formData);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-[22px] border border-white/10 bg-[#071714] p-5 shadow-[0_28px_80px_rgba(0,0,0,0.55)]">
        <div className="flex items-start justify-between gap-4 border-b border-white/6 pb-4">
          <div>
            <h3 className="text-[1.25rem] font-semibold tracking-[-0.04em] text-[#e8f1ef]">
              {workout ? 'Edit Workout' : 'Create Workout'}
            </h3>
            <p className="mt-1 text-[0.82rem] text-[#8fa19e]">
              Add workout details and one or more exercises with sets, reps, and weight used.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/8 bg-white/[0.04] text-[#dbe8e5] transition hover:bg-white/[0.08]"
          >
            <X size={16} />
          </button>
        </div>

        {localError && (
          <div className="mt-4 rounded-[14px] border border-red-400/25 bg-red-500/10 px-4 py-3 text-[0.86rem] text-red-200">
            {localError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-[0.78rem] font-medium text-[#dbe8e6]">Workout Title</label>
              <input
                type="text"
                name="workout_title"
                value={formData.workout_title}
                onChange={handleChange}
                placeholder="Example: Push Day Session"
                className="h-11 w-full rounded-[12px] border border-white/8 bg-[#0f1615] px-4 text-[0.9rem] text-[#e2eceb] outline-none transition focus:border-[#b89bff]/40 focus:ring-2 focus:ring-[#b89bff]/10"
              />
            </div>

            <div>
              <label className="mb-2 block text-[0.78rem] font-medium text-[#dbe8e6]">Workout Date</label>
              <input
                type="date"
                name="workout_date"
                value={formData.workout_date}
                onChange={handleChange}
                className="h-11 w-full rounded-[12px] border border-white/8 bg-[#0f1615] px-4 text-[0.9rem] text-[#e2eceb] outline-none transition focus:border-[#b89bff]/40 focus:ring-2 focus:ring-[#b89bff]/10"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-[0.78rem] font-medium text-[#dbe8e6]">Notes</label>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              placeholder="Optional workout notes"
              className="min-h-24 w-full rounded-[12px] border border-white/8 bg-[#0f1615] px-4 py-3 text-[0.9rem] text-[#e2eceb] outline-none transition placeholder:text-[#758684] focus:border-[#b89bff]/40 focus:ring-2 focus:ring-[#b89bff]/10"
            />
          </div>

          <div className="rounded-[16px] border border-white/7 bg-[#0f1615] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-[1rem] font-medium text-[#dbe8e6]">Exercises</h4>
                <p className="mt-1 text-[0.78rem] text-[#96a8a6]">Choose from the exercise library.</p>
              </div>
              <button
                type="button"
                onClick={addExerciseRow}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-white/8 bg-white/[0.04] px-4 text-[0.84rem] font-medium text-[#deece9] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
              >
                <Plus size={14} /> Add Exercise
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {formData.exercises.map((entry, index) => (
                <div key={`${index}-${entry.exercise_id}`} className="grid gap-3 rounded-[14px] border border-white/7 bg-white/[0.03] p-3 md:grid-cols-[minmax(0,1.4fr)_0.5fr_0.5fr_0.7fr_auto]">
                  <select
                    value={entry.exercise_id}
                    onChange={(event) => handleExerciseChange(index, 'exercise_id', event.target.value)}
                    className="h-11 rounded-[12px] border border-white/8 bg-[#0b1715] px-3 text-[0.86rem] text-[#e2eceb] outline-none"
                  >
                    <option value="">Select exercise</option>
                    {exercises.map((exercise) => (
                      <option key={exercise.exercise_id} value={exercise.exercise_id}>
                        {exercise.exercise_name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="number"
                    min="1"
                    value={entry.sets}
                    onChange={(event) => handleExerciseChange(index, 'sets', event.target.value)}
                    placeholder="Sets"
                    className="h-11 rounded-[12px] border border-white/8 bg-[#0b1715] px-3 text-[0.86rem] text-[#e2eceb] outline-none"
                  />

                  <input
                    type="number"
                    min="1"
                    value={entry.reps}
                    onChange={(event) => handleExerciseChange(index, 'reps', event.target.value)}
                    placeholder="Reps"
                    className="h-11 rounded-[12px] border border-white/8 bg-[#0b1715] px-3 text-[0.86rem] text-[#e2eceb] outline-none"
                  />

                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={entry.weight_used}
                    onChange={(event) => handleExerciseChange(index, 'weight_used', event.target.value)}
                    placeholder="Weight kg"
                    className="h-11 rounded-[12px] border border-white/8 bg-[#0b1715] px-3 text-[0.86rem] text-[#e2eceb] outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => removeExerciseRow(index)}
                    className="flex h-11 items-center justify-center rounded-[12px] border border-red-400/20 bg-red-500/10 px-3 text-red-200 transition hover:bg-red-500/15"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-full border border-white/10 bg-white/[0.04] px-5 text-[0.88rem] font-medium text-[#dce8e6] transition hover:bg-white/[0.08]"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="h-10 rounded-full bg-gradient-to-r from-[#8f4aff] via-[#9b58ff] to-[#bf86ff] px-5 text-[0.88rem] font-semibold text-white shadow-[0_12px_28px_rgba(145,76,255,0.28)] transition hover:translate-y-[-1px] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? 'Saving...' : workout ? 'Save Changes' : 'Create Workout'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function WorkoutDetailsModal({ open, workout, onClose }) {
  if (!open || !workout) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[22px] border border-white/10 bg-[#071714] p-5 shadow-[0_28px_80px_rgba(0,0,0,0.55)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex rounded-full border border-[#6e58ff]/30 bg-[#14162a]/80 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-[#d8d2ff]">
              Workout Details
            </div>
            <h3 className="mt-4 text-[1.45rem] font-semibold tracking-[-0.04em] text-[#e2eceb]">{workout.workout_title}</h3>
            <p className="mt-2 text-[0.9rem] text-[#97aaa8]">{formatDate(workout.workout_date)}</p>
          </div>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#dbe8e5]">
            <X size={16} />
          </button>
        </div>

        <p className="mt-4 rounded-[14px] border border-white/6 bg-white/[0.03] p-4 text-[0.9rem] leading-7 text-[#d8e2e0]">
          {workout.notes || 'No notes added.'}
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <SmallStat label="Exercises" value={getWorkoutExerciseCount(workout)} />
          <SmallStat label="Volume" value={`${getWorkoutVolume(workout).toLocaleString()} kg`} />
          <SmallStat label="Created" value={formatDate(workout.created_at)} />
        </div>

        <div className="mt-5 rounded-[14px] border border-white/6 bg-[#0f1615] p-4">
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-[#8f9f9d]">Exercises Logged</p>
          <div className="mt-3 grid gap-2">
            {workout.workout_exercises.map((entry) => (
              <div key={entry.workout_exercise_id} className="rounded-[12px] border border-white/6 bg-white/[0.03] p-3">
                <p className="text-[0.9rem] font-medium text-[#e2eceb]">{entry.exercise?.exercise_name || 'Unknown Exercise'}</p>
                <p className="mt-1 text-[0.75rem] text-[#8ea09d]">
                  {entry.sets} sets • {entry.reps} reps • {entry.weight_used ? `${entry.weight_used} kg` : 'Bodyweight'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function DeleteWorkoutModal({ open, workout, deleting, onClose, onConfirm }) {
  if (!open || !workout) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-[22px] border border-white/10 bg-[#071714] p-5 shadow-[0_28px_80px_rgba(0,0,0,0.55)]">
        <h3 className="text-[1.25rem] font-semibold tracking-[-0.04em] text-[#e8f1ef]">Delete workout?</h3>
        <p className="mt-2 text-[0.9rem] leading-6 text-[#9badaa]">
          This will permanently delete <span className="font-semibold text-[#e8f1ef]">{workout.workout_title}</span> and its exercise entries.
        </p>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="h-10 rounded-full border border-white/10 bg-white/[0.04] px-5 text-[0.88rem] font-medium text-[#dce8e6] transition hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="h-10 rounded-full bg-red-500/90 px-5 text-[0.88rem] font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {deleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}

function AchievementUnlockedModal({ achievement, onClose }) {
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 px-4 backdrop-blur-md">
      <div className="relative w-full max-w-md overflow-hidden rounded-[24px] border border-[#cdb0ff]/25 bg-[#071714] p-6 text-center shadow-[0_0_80px_rgba(155,88,255,0.3)]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(155,88,255,0.28),_transparent_48%)]" />

        <div className="relative">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-[#d6c1ff]/25 bg-[#21153d] text-[#d8c7ff] shadow-[0_0_40px_rgba(155,88,255,0.35)]">
            <Award size={36} />
          </div>

          <p className="mt-5 text-[0.68rem] font-semibold uppercase tracking-[0.28em] text-[#bda5ff]">
            Achievement Unlocked
          </p>
          <h3 className="mt-3 text-[1.5rem] font-semibold tracking-[-0.04em] text-[#edf4f2]">
            {achievement.title}
          </h3>
          <p className="mt-3 text-[0.9rem] leading-7 text-[#a8b8b5]">
            {achievement.description}
          </p>

          <button
            type="button"
            onClick={onClose}
            className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8f4aff] via-[#9b58ff] to-[#bf86ff] px-6 text-[0.9rem] font-semibold text-white shadow-[0_12px_32px_rgba(145,76,255,0.32)]"
          >
            <CheckCircle2 size={16} /> Continue
          </button>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ title, message }) {
  return (
    <div className="rounded-[14px] border border-white/7 bg-white/[0.03] px-4 py-5 text-center">
      <p className="text-[0.95rem] font-medium text-[#dbe8e6]">{title}</p>
      <p className="mt-2 text-[0.82rem] leading-6 text-[#97aaa8]">{message}</p>
    </div>
  );
}

function MetricPill({ label, value }) {
  return (
    <div className="rounded-[12px] border border-white/6 bg-[#12201d] px-3 py-2">
      <p className="text-[0.65rem] uppercase tracking-[0.22em] text-[#8ea09d]">{label}</p>
      <p className="mt-1 text-[0.92rem] font-medium text-[#e2eceb]">{value}</p>
    </div>
  );
}

function SmallStat({ label, value }) {
  return (
    <div className="rounded-[12px] border border-white/6 bg-white/[0.03] p-3">
      <p className="text-[0.65rem] uppercase tracking-[0.22em] text-[#8ea09d]">{label}</p>
      <p className="mt-1 text-[0.9rem] font-medium text-[#e2eceb]">{value}</p>
    </div>
  );
}

export default WorkoutTracker;