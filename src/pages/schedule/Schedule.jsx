import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Ban,
  Bell,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  LayoutGrid,
  Pencil,
  Plus,
  Search,
  Sparkles,
  SquareActivity,
  Trash2,
  UserCircle2,
  Wind,
  X,
} from 'lucide-react';
import heroMark from '../../assets/hero.png';
import { waitForCurrentUser } from '../../services/authService';
import {
  createSchedule,
  deleteSchedule,
  getUserSchedules,
  updateSchedule,
  updateScheduleStatus,
} from '../../services/scheduleService';
import { getUserWorkouts } from '../../services/workoutService';

const sidebarItems = [
  { label: 'Dashboard', icon: LayoutGrid, to: '/dashboard' },
  { label: 'Workouts', icon: Dumbbell, to: '/workouts' },
  { label: 'Schedule', icon: CalendarDays, to: '/schedule', active: true },
  { label: 'Progress', icon: SquareActivity, to: '/progress' },
  { label: 'AI Coach', icon: Sparkles, to: '/ai-coach' },
  { label: 'Profile', icon: UserCircle2, to: '/profile' },
];

const categoryStyles = {
  strength: {
    chip: 'bg-[#241e34] text-[#c6b3ff] border border-[#cdb0ff]/15',
    icon: 'bg-gradient-to-br from-[#8f4aff] to-[#bf86ff] text-white',
    label: 'Strength',
  },
  cardio: {
    chip: 'bg-[#15292a] text-[#7fe9d8] border border-[#44ffcf]/15',
    icon: 'bg-gradient-to-br from-[#1f8f7c] to-[#44ffcf] text-[#06231e]',
    label: 'Cardio',
  },
  recovery: {
    chip: 'bg-[#2b2418] text-[#f7b85b] border border-[#f7b85b]/15',
    icon: 'bg-gradient-to-br from-[#d98a3d] to-[#f7c873] text-[#241405]',
    label: 'Recovery',
  },
  rest: {
    chip: 'bg-white/[0.05] text-[#aab9b7] border border-white/10',
    icon: 'bg-white/10 text-[#cfd9d7]',
    label: 'Rest',
  },
};

const categoryIcons = {
  strength: Dumbbell,
  cardio: Activity,
  recovery: Wind,
  rest: SquareActivity,
};

const statusStyles = {
  planned: 'border-[#cdb0ff]/20 bg-[#1a1530] text-[#d8d2ff]',
  completed: 'border-[#44ffcf]/20 bg-[#0f2620] text-[#7fe9d8]',
  missed: 'border-[#f7b85b]/20 bg-[#2b2418] text-[#f7b85b]',
  cancelled: 'border-white/10 bg-white/[0.05] text-[#aab9b7]',
};

const weekdayLabels = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

const emptyForm = {
  workout_id: '',
  workout_title: '',
  scheduled_date: getLocalIsoDate(),
  scheduled_time: '',
  category: 'strength',
  status: 'planned',
  notes: '',
  reminder_enabled: true,
};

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

function toIsoDate(year, monthIndex, day) {
  const monthString = String(monthIndex + 1).padStart(2, '0');
  const dayString = String(day).padStart(2, '0');

  return `${year}-${monthString}-${dayString}`;
}

function addDays(isoDate, amount) {
  const date = parseIsoDate(isoDate);
  date.setDate(date.getDate() + amount);

  return getLocalIsoDate(date);
}

function formatReadableDate(isoDate) {
  if (!isoDate) {
    return 'No date';
  }

  return parseIsoDate(isoDate).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatShortDate(isoDate) {
  if (!isoDate) {
    return '';
  }

  return parseIsoDate(isoDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function formatRelativeLabel(isoDate, todayIso) {
  if (isoDate === todayIso) {
    return 'Today';
  }

  if (isoDate === addDays(todayIso, 1)) {
    return 'Tomorrow';
  }

  return parseIsoDate(isoDate).toLocaleDateString('en-US', {
    weekday: 'long',
  });
}

function formatTime(timeValue) {
  if (!timeValue) {
    return 'All day';
  }

  const normalized = timeValue.slice(0, 5);
  const [hourString, minute] = normalized.split(':');
  const hour = Number(hourString);
  const period = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;

  return `${displayHour}:${minute} ${period}`;
}

function formatTimeForInput(timeValue) {
  if (!timeValue) {
    return '';
  }

  return timeValue.slice(0, 5);
}

function getInitials(user) {
  const fullName =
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

function buildCalendarCells(year, monthIndex) {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, monthIndex, 0).getDate();

  const cells = [];

  for (let index = 0; index < startOffset; index += 1) {
    const day = daysInPrevMonth - startOffset + 1 + index;
    cells.push({ day, inMonth: false, iso: null });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ day, inMonth: true, iso: toIsoDate(year, monthIndex, day) });
  }

  let overflowDay = 1;

  while (cells.length % 7 !== 0) {
    cells.push({ day: overflowDay, inMonth: false, iso: null });
    overflowDay += 1;
  }

  const weeks = [];

  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }

  return weeks;
}

function groupSchedulesByDate(schedules) {
  const grouped = {};

  for (let index = 0; index < schedules.length; index += 1) {
    const schedule = schedules[index];
    const date = schedule.scheduled_date;

    grouped[date] = grouped[date] ? [...grouped[date], schedule] : [schedule];
  }

  return grouped;
}

function sortSchedules(schedules) {
  return [...schedules].sort((a, b) => {
    const dateCompare = a.scheduled_date.localeCompare(b.scheduled_date);

    if (dateCompare !== 0) {
      return dateCompare;
    }

    const firstTime = a.scheduled_time || '99:99';
    const secondTime = b.scheduled_time || '99:99';

    return firstTime.localeCompare(secondTime);
  });
}

function filterSchedules(schedules, query) {
  const normalizedQuery = query.trim().toLowerCase();

  if (!normalizedQuery) {
    return schedules;
  }

  return schedules.filter((schedule) => {
    const fields = [
      schedule.workout_title,
      schedule.scheduled_date,
      schedule.category,
      schedule.status,
      schedule.notes,
    ];

    return fields.some((field) => String(field ?? '').toLowerCase().includes(normalizedQuery));
  });
}

function buildFormFromSchedule(schedule) {
  return {
    workout_id: schedule.workout_id ?? '',
    workout_title: schedule.workout_title ?? '',
    scheduled_date: schedule.scheduled_date ?? getLocalIsoDate(),
    scheduled_time: formatTimeForInput(schedule.scheduled_time),
    category: schedule.category ?? 'strength',
    status: schedule.status ?? 'planned',
    notes: schedule.notes ?? '',
    reminder_enabled: schedule.reminder_enabled ?? true,
  };
}

function getUpcomingSchedules(schedules, todayIso) {
  return sortSchedules(
    schedules.filter(
      (schedule) =>
        schedule.scheduled_date >= todayIso &&
        schedule.status !== 'completed' &&
        schedule.status !== 'cancelled'
    )
  ).slice(0, 5);
}

function getReminderSchedules(schedules, todayIso) {
  return getUpcomingSchedules(
    schedules.filter((schedule) => schedule.reminder_enabled),
    todayIso
  ).slice(0, 3);
}

function WorkoutSchedule() {
  const navigate = useNavigate();

  const todayIso = useMemo(() => getLocalIsoDate(), []);
  const [user, setUser] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [workouts, setWorkouts] = useState([]);
  const [currentMonth, setCurrentMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [viewMode, setViewMode] = useState('Month');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [showFormModal, setShowFormModal] = useState(false);
  const [formMode, setFormMode] = useState('create');
  const [formData, setFormData] = useState(emptyForm);

  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);

  async function loadSchedules() {
    try {
      setLoading(true);
      setErrorMessage('');

      const currentUser = await waitForCurrentUser();

      if (!currentUser) {
        navigate('/login', { replace: true });
        return;
      }

      setUser(currentUser);

      const [scheduleRecords, workoutRecords] = await Promise.all([
        getUserSchedules(currentUser.id),
        getUserWorkouts(currentUser.id),
      ]);

      setSchedules(sortSchedules(scheduleRecords));
      setWorkouts(workoutRecords ?? []);
    } catch (error) {
      setErrorMessage(error.message || 'Failed to load schedules.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSchedules();
  }, []);

  const filteredSchedules = useMemo(
    () => filterSchedules(sortSchedules(schedules), searchQuery),
    [schedules, searchQuery]
  );

  const calendarWeeks = useMemo(
    () => buildCalendarCells(currentMonth.getFullYear(), currentMonth.getMonth()),
    [currentMonth]
  );

  const schedulesByDate = useMemo(
    () => groupSchedulesByDate(filteredSchedules),
    [filteredSchedules]
  );

  const todaysSchedules = useMemo(
    () => schedules.filter((schedule) => schedule.scheduled_date === todayIso),
    [schedules, todayIso]
  );

  const upcomingSchedules = useMemo(
    () => getUpcomingSchedules(schedules, todayIso),
    [schedules, todayIso]
  );

  const reminderSchedules = useMemo(
    () => getReminderSchedules(schedules, todayIso),
    [schedules, todayIso]
  );

  const scheduleSummary = useMemo(() => {
    return {
      planned: schedules.filter((schedule) => schedule.status === 'planned').length,
      completed: schedules.filter((schedule) => schedule.status === 'completed').length,
      missed: schedules.filter((schedule) => schedule.status === 'missed').length,
      cancelled: schedules.filter((schedule) => schedule.status === 'cancelled').length,
    };
  }, [schedules]);

  const selectedFormWorkout = useMemo(
    () => workouts.find((workout) => workout.workout_id === formData.workout_id) ?? null,
    [workouts, formData.workout_id]
  );

  const monthLabel = currentMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  function clearMessagesSoon() {
    setTimeout(() => {
      setSuccessMessage('');
      setErrorMessage('');
    }, 3000);
  }

  function openCreateModal(date = todayIso) {
    setFormMode('create');
    setFormData({
      ...emptyForm,
      scheduled_date: date,
    });
    setShowFormModal(true);
  }

  function openEditModal(schedule) {
    setFormMode('edit');
    setFormData(buildFormFromSchedule(schedule));
    setSelectedSchedule(schedule);
    setShowFormModal(true);
  }

  function closeFormModal() {
    if (saving) {
      return;
    }

    setShowFormModal(false);
    setFormData(emptyForm);
    setFormMode('create');
  }

  function handleWorkoutSelection(workoutId) {
    const selectedWorkout = workouts.find((workout) => workout.workout_id === workoutId);

    setFormData((current) => ({
      ...current,
      workout_id: workoutId,
      workout_title: selectedWorkout?.workout_title ?? current.workout_title,
      notes: selectedWorkout?.notes ?? current.notes,
    }));
  }

  async function handleSubmitSchedule(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setErrorMessage('');
      setSuccessMessage('');

      if (!user?.id) {
        throw new Error('You must be logged in to save a schedule.');
      }

      const payload = {
        ...formData,
        user_id: user.id,
      };

      if (formMode === 'edit' && selectedSchedule) {
        const updatedSchedule = await updateSchedule(selectedSchedule.schedule_id, payload);

        setSchedules((current) =>
          sortSchedules(
            current.map((schedule) =>
              schedule.schedule_id === updatedSchedule.schedule_id ? updatedSchedule : schedule
            )
          )
        );

        setSelectedSchedule(updatedSchedule);
        setSuccessMessage('Schedule updated successfully.');
      } else {
        const newSchedule = await createSchedule(payload);

        setSchedules((current) => sortSchedules([...current, newSchedule]));
        setSuccessMessage('Schedule created successfully.');
      }

      setShowFormModal(false);
      setFormData(emptyForm);
      clearMessagesSoon();
    } catch (error) {
      setErrorMessage(error.message || 'Failed to save schedule.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusUpdate(schedule, status) {
    try {
      setSaving(true);
      setErrorMessage('');
      setSuccessMessage('');

      const updatedSchedule = await updateScheduleStatus(schedule.schedule_id, user.id, status);

      setSchedules((current) =>
        sortSchedules(
          current.map((item) =>
            item.schedule_id === updatedSchedule.schedule_id ? updatedSchedule : item
          )
        )
      );

      setSelectedSchedule(updatedSchedule);
      setSuccessMessage(`Schedule marked as ${status}.`);
      clearMessagesSoon();
    } catch (error) {
      setErrorMessage(error.message || 'Failed to update schedule status.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmAction() {
    if (!confirmAction?.schedule) {
      return;
    }

    try {
      setSaving(true);
      setErrorMessage('');
      setSuccessMessage('');

      if (confirmAction.type === 'cancel') {
        const updatedSchedule = await updateScheduleStatus(
          confirmAction.schedule.schedule_id,
          user.id,
          'cancelled'
        );

        setSchedules((current) =>
          sortSchedules(
            current.map((schedule) =>
              schedule.schedule_id === updatedSchedule.schedule_id ? updatedSchedule : schedule
            )
          )
        );

        setSelectedSchedule(updatedSchedule);
        setSuccessMessage('Schedule cancelled successfully.');
      }

      if (confirmAction.type === 'delete') {
        await deleteSchedule(confirmAction.schedule.schedule_id, user.id);

        setSchedules((current) =>
          current.filter((schedule) => schedule.schedule_id !== confirmAction.schedule.schedule_id)
        );

        setSelectedSchedule(null);
        setSelectedDate(null);
        setSuccessMessage('Schedule deleted successfully.');
      }

      setConfirmAction(null);
      clearMessagesSoon();
    } catch (error) {
      setErrorMessage(error.message || 'Schedule operation failed.');
    } finally {
      setSaving(false);
    }
  }

  function handleDayClick(cell) {
    if (!cell.inMonth || !cell.iso) {
      return;
    }

    setSelectedDate(cell.iso);
  }

  function moveMonth(amount) {
    setCurrentMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  }

  function openScheduleDetails(schedule) {
    setSelectedSchedule(schedule);
    setSelectedDate(null);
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
              <h1 className="text-[2rem] font-semibold tracking-[-0.05em] text-[#ceb8ff]">
                Spotter
              </h1>
              <p className="text-[0.72rem] uppercase tracking-[0.26em] text-[#7d8f8a]">
                AI Digital Spotter
              </p>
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
                placeholder="Search schedules, dates, status, or notes..."
                className="h-11 w-full max-w-[920px] rounded-full border border-white/5 bg-[#0b1715] pl-11 pr-4 text-[0.92rem] text-[#deece9] placeholder:text-[#6f8381] outline-none transition focus:border-[#b89bff]/35 focus:ring-2 focus:ring-[#b89bff]/10"
              />
            </div>

            <div className="ml-auto flex items-center gap-3">
              <button className="flex h-9 w-9 items-center justify-center rounded-full border border-white/6 bg-white/[0.04] text-[#dbe8e5] transition hover:border-white/15 hover:bg-white/[0.06] xl:hidden" aria-label="Search">
                <Search size={16} />
              </button>
              <button className="flex h-9 w-9 items-center justify-center rounded-full border border-white/6 bg-white/[0.04] text-[#dbe8e5] transition hover:border-white/15 hover:bg-white/[0.06]" aria-label="Notifications">
                <Bell size={16} />
              </button>
              <Link
                to="/ai-coach"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/6 bg-white/[0.04] text-[#dbe8e5] transition hover:border-white/15 hover:bg-white/[0.06]"
                aria-label="AI Coach"
              >
                <Sparkles size={16} />
              </Link>
              <Link
                to="/profile"
                className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-[#0d221f]"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#d8c7ff] to-[#8f5dff] text-[0.65rem] font-semibold text-white">
                  {getInitials(user)}
                </div>
              </Link>
            </div>
          </header>

          <main className="spotter-scroll relative z-10 flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8 xl:px-10 2xl:px-12">
            <div className="mx-auto grid max-w-[1720px] gap-4 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
              <div className="min-w-0">
                <section className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="text-[clamp(1.8rem,2vw,2.35rem)] font-semibold tracking-[-0.05em] text-[#dce9e7]">
                      {monthLabel}
                    </h2>
                    <p className="mt-2 text-[0.9rem] text-[#97aaa8]">
                      {todaysSchedules.length} workout{todaysSchedules.length === 1 ? '' : 's'} scheduled for today
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1 rounded-full border border-white/8 bg-white/[0.04] p-1">
                      {['Month', 'List'].map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setViewMode(mode)}
                          className={`rounded-full px-4 py-2 text-[0.82rem] font-medium transition ${
                            viewMode === mode
                              ? 'bg-white/[0.08] text-[#e2eceb] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]'
                              : 'text-[#8ea09d] hover:text-[#dbe8e5]'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => openCreateModal()}
                      className="inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-[#8f4aff] via-[#9b58ff] to-[#bf86ff] px-5 text-[0.9rem] font-semibold text-white shadow-[0_12px_34px_rgba(145,76,255,0.28)] transition hover:translate-y-[-1px]"
                    >
                      <Plus size={16} /> Add Schedule
                    </button>
                  </div>
                </section>

                {(successMessage || errorMessage) && (
                  <section className="mt-4">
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
                  </section>
                )}

                <section className="mt-4 grid gap-3 md:grid-cols-4">
                  <SummaryCard label="Planned" value={scheduleSummary.planned} />
                  <SummaryCard label="Completed" value={scheduleSummary.completed} />
                  <SummaryCard label="Missed" value={scheduleSummary.missed} />
                  <SummaryCard label="Cancelled" value={scheduleSummary.cancelled} />
                </section>

                <section className="mt-4 overflow-hidden rounded-[18px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] shadow-[0_0_0_1px_rgba(255,255,255,0.015)]">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/6 bg-white/[0.03] px-4 py-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => moveMonth(-1)}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/8 bg-white/[0.04] text-[#dbe8e5] transition hover:bg-white/[0.08]"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMonth(1)}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/8 bg-white/[0.04] text-[#dbe8e5] transition hover:bg-white/[0.08]"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>

                    <p className="text-[0.78rem] text-[#8ea09d]">
                      Click a date or schedule to view details.
                    </p>
                  </div>

                  {loading ? (
                    <div className="flex min-h-[320px] items-center justify-center text-[0.9rem] text-[#97aaa8]">
                      Loading schedules...
                    </div>
                  ) : viewMode === 'Month' ? (
                    <>
                      <div className="grid grid-cols-7 border-b border-white/6 bg-white/[0.03]">
                        {weekdayLabels.map((label) => (
                          <div key={label} className="px-2 py-3 text-center text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#8f9f9d]">
                            {label}
                          </div>
                        ))}
                      </div>

                      <div className="divide-y divide-white/6">
                        {calendarWeeks.map((week, weekIndex) => (
                          <div key={weekIndex} className="grid grid-cols-7 divide-x divide-white/6">
                            {week.map((cell, cellIndex) => {
                              const isToday = cell.iso === todayIso;
                              const daySchedules = cell.iso ? schedulesByDate[cell.iso] ?? [] : [];

                              return (
                                <button
                                  key={cellIndex}
                                  type="button"
                                  onClick={() => handleDayClick(cell)}
                                  className={`flex min-h-[104px] flex-col gap-1 px-2 py-2 text-left transition ${
                                    cell.inMonth
                                      ? 'bg-transparent hover:bg-white/[0.03]'
                                      : 'bg-black/15 text-[#566663]'
                                  } ${isToday ? 'ring-1 ring-inset ring-[#bda6ff]/50' : ''}`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className={`text-[0.82rem] ${
                                      cell.inMonth ? 'text-[#cfdbd9]' : 'text-[#4b5957]'
                                    } ${isToday ? 'font-semibold text-[#efe9ff]' : ''}`}>
                                      {cell.day}
                                    </span>

                                    {isToday && (
                                      <span className="rounded-full bg-gradient-to-r from-[#8f4aff] to-[#bf86ff] px-2 py-0.5 text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-white">
                                        Today
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex flex-col gap-1">
                                    {daySchedules.slice(0, 2).map((schedule) => {
                                      const style = categoryStyles[schedule.category] ?? categoryStyles.strength;

                                      return (
                                        <span key={schedule.schedule_id} className={`truncate rounded-full px-2 py-0.5 text-[0.62rem] font-medium ${style.chip}`}>
                                          {schedule.workout_title}
                                        </span>
                                      );
                                    })}

                                    {daySchedules.length > 2 && (
                                      <span className="text-[0.62rem] text-[#8ea09d]">
                                        +{daySchedules.length - 2} more
                                      </span>
                                    )}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="divide-y divide-white/6">
                      {filteredSchedules.length === 0 && (
                        <div className="px-4 py-10 text-center">
                          <p className="text-[0.95rem] font-medium text-[#dbe8e6]">No schedules found</p>
                          <p className="mt-2 text-[0.82rem] text-[#8ea09d]">
                            Create your first workout schedule or adjust your search.
                          </p>
                        </div>
                      )}

                      {filteredSchedules.map((schedule) => (
                        <button
                          key={schedule.schedule_id}
                          type="button"
                          onClick={() => openScheduleDetails(schedule)}
                          className="grid w-full gap-3 px-4 py-4 text-left transition hover:bg-white/[0.04] md:grid-cols-[1fr_1fr_0.8fr_0.7fr]"
                        >
                          <div>
                            <p className="text-[0.92rem] font-medium text-[#e2eceb]">{schedule.workout_title}</p>
                            <p className="mt-1 text-[0.74rem] text-[#8ea09d]">{schedule.notes || 'No notes added'}</p>
                          </div>
                          <div>
                            <p className="text-[0.9rem] text-[#dbe8e6]">{formatReadableDate(schedule.scheduled_date)}</p>
                            <p className="mt-1 text-[0.74rem] text-[#8ea09d]">{formatTime(schedule.scheduled_time)}</p>
                          </div>
                          <div>
                            <span className={`rounded-full px-3 py-1 text-[0.68rem] font-semibold capitalize ${categoryStyles[schedule.category]?.chip ?? categoryStyles.strength.chip}`}>
                              {schedule.category}
                            </span>
                          </div>
                          <div>
                            <span className={`rounded-full border px-3 py-1 text-[0.68rem] font-semibold capitalize ${statusStyles[schedule.status] ?? statusStyles.planned}`}>
                              {schedule.status}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <aside className="grid gap-4">
                <article className="rounded-[18px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015)]">
                  <h3 className="text-[1rem] font-medium text-[#dbe8e6]">Upcoming</h3>

                  <div className="mt-3 grid gap-2">
                    {upcomingSchedules.length === 0 && (
                      <p className="rounded-[14px] border border-white/6 bg-white/[0.03] p-3 text-[0.82rem] leading-6 text-[#8ea09d]">
                        No upcoming workouts scheduled yet.
                      </p>
                    )}

                    {upcomingSchedules.map((schedule) => {
                      const Icon = categoryIcons[schedule.category] ?? Dumbbell;
                      const style = categoryStyles[schedule.category] ?? categoryStyles.strength;

                      return (
                        <button
                          key={schedule.schedule_id}
                          type="button"
                          onClick={() => openScheduleDetails(schedule)}
                          className="flex items-center gap-3 rounded-[14px] border border-white/6 bg-white/[0.03] p-3 text-left transition hover:border-[#cdb0ff]/25 hover:bg-white/[0.06]"
                        >
                          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${style.icon}`}>
                            <Icon size={16} />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[0.9rem] font-medium text-[#e2eceb]">{schedule.workout_title}</p>
                            <p className="mt-0.5 text-[0.74rem] text-[#8ea09d]">
                              {formatRelativeLabel(schedule.scheduled_date, todayIso)} • {formatTime(schedule.scheduled_time)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <Link
                    to="/workouts"
                    className="mt-3 flex h-10 items-center justify-center gap-2 rounded-full border border-white/8 bg-white/[0.04] text-[0.85rem] font-medium text-[#deece9] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
                  >
                    Go to Workouts <ArrowRight size={14} />
                  </Link>
                </article>

                <article className="rounded-[18px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015)]">
                  <h3 className="text-[1rem] font-medium text-[#dbe8e6]">Reminders</h3>

                  <div className="mt-3 grid gap-2">
                    {reminderSchedules.length === 0 && (
                      <p className="rounded-[14px] border border-white/6 bg-white/[0.03] p-3 text-[0.82rem] leading-6 text-[#8ea09d]">
                        No active workout reminders. Enable reminders when creating a schedule.
                      </p>
                    )}

                    {reminderSchedules.map((schedule) => (
                      <button
                        key={schedule.schedule_id}
                        type="button"
                        onClick={() => openScheduleDetails(schedule)}
                        className="flex items-center gap-3 rounded-[14px] border border-white/6 bg-white/[0.03] p-3 text-left transition hover:border-[#cdb0ff]/25 hover:bg-white/[0.06]"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1a2226] text-[#cdb7ff]">
                          <Clock size={15} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[0.86rem] font-medium text-[#e2eceb]">{schedule.workout_title}</p>
                          <p className="mt-0.5 truncate text-[0.74rem] text-[#8ea09d]">
                            Reminder active for {formatShortDate(schedule.scheduled_date)} at {formatTime(schedule.scheduled_time)}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-[#44ffcf]/20 bg-[#0f2620] px-2 py-0.5 text-[0.62rem] font-medium text-[#7fe9d8]">
                          Active
                        </span>
                      </button>
                    ))}
                  </div>
                </article>
              </aside>
            </div>
          </main>
        </div>
      </div>

      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-[18px] border border-white/8 bg-[#071714] p-5 shadow-[0_0_60px_rgba(181,140,255,0.16)]">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[1.15rem] font-semibold text-[#e2eceb]">
                  {formMode === 'edit' ? 'Edit Schedule' : 'Add Schedule'}
                </h3>
                <p className="mt-1 text-[0.8rem] text-[#95a6a4]">
                  Plan a workout and save it to your schedule.
                </p>
              </div>
              <button type="button" onClick={closeFormModal} className="text-[#97a7a5]">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitSchedule} className="mt-5 grid gap-3">
              <div>
                <label className="mb-2 block text-[0.76rem] font-medium text-[#dbe8e6]">
                  Choose Saved Workout
                </label>
                <select
                  value={formData.workout_id}
                  onChange={(event) => handleWorkoutSelection(event.target.value)}
                  className="h-11 w-full rounded-[12px] border border-white/8 bg-[#0b1715] px-4 text-[#e2eceb] outline-none"
                >
                  <option value="">Custom schedule</option>
                  {workouts.map((workout) => (
                    <option key={workout.workout_id} value={workout.workout_id}>
                      {workout.workout_title} ({workout.workout_exercises?.length ?? 0} exercises)
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[0.72rem] text-[#819390]">
                  Select a saved workout or leave this as Custom schedule.
                </p>
              </div>

              {selectedFormWorkout && (
                <div className="rounded-[12px] border border-[#cdb0ff]/15 bg-[#12101c] p-3">
                  <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[#cdb7ff]">
                    Workout Preview
                  </p>
                  <div className="mt-3 grid gap-2">
                    {(selectedFormWorkout.workout_exercises ?? []).map((entry) => (
                      <div
                        key={entry.workout_exercise_id}
                        className="rounded-[10px] border border-white/6 bg-white/[0.03] px-3 py-2"
                      >
                        <p className="text-[0.82rem] font-medium text-[#e2eceb]">
                          {entry.exercise?.exercise_name ?? 'Unknown Exercise'}
                        </p>
                        <p className="mt-1 text-[0.72rem] text-[#8ea09d]">
                          {entry.sets} sets × {entry.reps} reps
                          {entry.weight_used !== null && entry.weight_used !== undefined
                            ? ` • ${entry.weight_used} kg`
                            : ' • Bodyweight'}
                        </p>
                      </div>
                    ))}
                    {(selectedFormWorkout.workout_exercises ?? []).length === 0 && (
                      <p className="text-[0.78rem] text-[#8ea09d]">
                        This workout has no exercises.
                      </p>
                    )}
                  </div>
                </div>
              )}

              <input
                type="text"
                value={formData.workout_title}
                onChange={(event) =>
                  setFormData((current) => ({ ...current, workout_title: event.target.value }))
                }
                placeholder="Workout title"
                className="h-11 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 text-[#e2eceb] outline-none placeholder:text-[#758684]"
                required
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="date"
                  value={formData.scheduled_date}
                  onChange={(event) =>
                    setFormData((current) => ({ ...current, scheduled_date: event.target.value }))
                  }
                  className="h-11 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 text-[#e2eceb] outline-none"
                  required
                />
                <input
                  type="time"
                  value={formData.scheduled_time}
                  onChange={(event) =>
                    setFormData((current) => ({ ...current, scheduled_time: event.target.value }))
                  }
                  className="h-11 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 text-[#e2eceb] outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={formData.category}
                  onChange={(event) =>
                    setFormData((current) => ({ ...current, category: event.target.value }))
                  }
                  className="h-11 rounded-[12px] border border-white/8 bg-[#0b1715] px-4 text-[#e2eceb] outline-none"
                >
                  <option value="strength">Strength</option>
                  <option value="cardio">Cardio</option>
                  <option value="recovery">Recovery</option>
                  <option value="rest">Rest</option>
                </select>

                <select
                  value={formData.status}
                  onChange={(event) =>
                    setFormData((current) => ({ ...current, status: event.target.value }))
                  }
                  className="h-11 rounded-[12px] border border-white/8 bg-[#0b1715] px-4 text-[#e2eceb] outline-none"
                >
                  <option value="planned">Planned</option>
                  <option value="completed">Completed</option>
                  <option value="missed">Missed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <textarea
                value={formData.notes}
                onChange={(event) =>
                  setFormData((current) => ({ ...current, notes: event.target.value }))
                }
                placeholder="Notes, reminder details, or workout focus"
                className="min-h-24 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 py-3 text-[#e2eceb] outline-none placeholder:text-[#758684]"
              />

              <label className="flex items-center gap-3 rounded-[12px] border border-white/8 bg-white/[0.03] px-4 py-3 text-[0.86rem] text-[#dbe8e6]">
                <input
                  type="checkbox"
                  checked={formData.reminder_enabled}
                  onChange={(event) =>
                    setFormData((current) => ({
                      ...current,
                      reminder_enabled: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[#9b58ff]"
                />
                Enable reminder for this schedule
              </label>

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
                  disabled={saving}
                >
                  {saving ? 'Saving...' : formMode === 'edit' ? 'Update Schedule' : 'Save Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedDate && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 px-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-[18px] border border-white/8 bg-[#071714] p-5 shadow-[0_0_60px_rgba(181,140,255,0.18)]">
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#dbe8e5]"
              aria-label="Close day details"
            >
              <X size={16} />
            </button>

            <div className="inline-flex rounded-full border border-[#6e58ff]/30 bg-[#14162a]/80 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-[#d8d2ff]">
              Day Detail
            </div>
            <h3 className="mt-4 text-[1.35rem] font-semibold tracking-[-0.04em] text-[#e2eceb]">
              {formatReadableDate(selectedDate)}
            </h3>

            <div className="mt-4 grid gap-2">
              {(schedulesByDate[selectedDate] ?? []).length === 0 && (
                <p className="text-[0.85rem] text-[#8ea09d]">No workouts scheduled for this day.</p>
              )}

              {(schedulesByDate[selectedDate] ?? []).map((schedule) => (
                <button
                  key={schedule.schedule_id}
                  type="button"
                  onClick={() => openScheduleDetails(schedule)}
                  className="flex items-center gap-3 rounded-[14px] border border-white/6 bg-white/[0.03] p-3 text-left transition hover:border-[#cdb0ff]/25 hover:bg-white/[0.06]"
                >
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${categoryStyles[schedule.category]?.icon ?? categoryStyles.strength.icon}`}>
                    <Dumbbell size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[0.9rem] font-medium text-[#e2eceb]">{schedule.workout_title}</p>
                    <p className="mt-0.5 text-[0.74rem] text-[#8ea09d]">
                      {formatTime(schedule.scheduled_time)} • {schedule.status}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                openCreateModal(selectedDate);
                setSelectedDate(null);
              }}
              className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-white/8 bg-white/[0.04] text-[0.9rem] font-medium text-[#deece9] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
            >
              <Plus size={16} /> Add Workout to This Day
            </button>
          </div>
        </div>
      )}

      {selectedSchedule && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 px-4 backdrop-blur-sm">
          <div className="relative w-full max-w-lg rounded-[18px] border border-white/8 bg-[#071714] p-5 shadow-[0_0_60px_rgba(181,140,255,0.18)]">
            <button
              type="button"
              onClick={() => setSelectedSchedule(null)}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#dbe8e5]"
              aria-label="Close schedule details"
            >
              <X size={16} />
            </button>

            <div className="inline-flex rounded-full border border-[#6e58ff]/30 bg-[#14162a]/80 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-[#d8d2ff]">
              Schedule Detail
            </div>

            <h3 className="mt-4 pr-10 text-[1.35rem] font-semibold tracking-[-0.04em] text-[#e2eceb]">
              {selectedSchedule.workout_title}
            </h3>

            <p className="mt-2 text-[0.9rem] leading-7 text-[#97aaa8]">
              {selectedSchedule.notes || 'No notes added for this schedule.'}
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <SmallStat label="Date" value={formatReadableDate(selectedSchedule.scheduled_date)} />
              <SmallStat label="Time" value={formatTime(selectedSchedule.scheduled_time)} />
              <SmallStat label="Category" value={categoryStyles[selectedSchedule.category]?.label ?? 'Strength'} />
              <SmallStat label="Status" value={selectedSchedule.status} />
            </div>

            {selectedSchedule.workout && (
              <div className="mt-5 rounded-[14px] border border-[#cdb0ff]/15 bg-[#12101c] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[#cdb7ff]">
                      Linked Workout
                    </p>
                    <p className="mt-1 text-[0.95rem] font-medium text-[#e2eceb]">
                      {selectedSchedule.workout.workout_title}
                    </p>
                  </div>
                  <Dumbbell size={18} className="text-[#cdb7ff]" />
                </div>

                <div className="mt-3 grid gap-2">
                  {(selectedSchedule.workout.workout_exercises ?? []).map((entry) => (
                    <div
                      key={entry.workout_exercise_id}
                      className="rounded-[10px] border border-white/6 bg-white/[0.03] px-3 py-2"
                    >
                      <p className="text-[0.82rem] font-medium text-[#e2eceb]">
                        {entry.exercise?.exercise_name ?? 'Unknown Exercise'}
                      </p>
                      <p className="mt-1 text-[0.72rem] text-[#8ea09d]">
                        {entry.sets} sets × {entry.reps} reps
                        {entry.weight_used !== null && entry.weight_used !== undefined
                          ? ` • ${entry.weight_used} kg`
                          : ' • Bodyweight'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => openEditModal(selectedSchedule)}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-white/8 bg-white/[0.04] px-4 text-[0.82rem] font-medium text-[#deece9] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
              >
                <Pencil size={14} /> Edit
              </button>

              <button
                type="button"
                onClick={() => handleStatusUpdate(selectedSchedule, 'completed')}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-[#44ffcf]/20 bg-[#0f2620] px-4 text-[0.82rem] font-medium text-[#7fe9d8] transition hover:bg-[#123228]"
                disabled={saving}
              >
                <Check size={14} /> Mark Completed
              </button>

              <button
                type="button"
                onClick={() => handleStatusUpdate(selectedSchedule, 'missed')}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-[#f7b85b]/20 bg-[#2b2418] px-4 text-[0.82rem] font-medium text-[#f7b85b] transition hover:bg-[#342917]"
                disabled={saving}
              >
                <AlertTriangle size={14} /> Mark Missed
              </button>

              <button
                type="button"
                onClick={() => setConfirmAction({ type: 'cancel', schedule: selectedSchedule })}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-white/8 bg-white/[0.04] px-4 text-[0.82rem] font-medium text-[#deece9] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
                disabled={saving}
              >
                <Ban size={14} /> Cancel
              </button>

              <button
                type="button"
                onClick={() => setConfirmAction({ type: 'delete', schedule: selectedSchedule })}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-red-400/20 bg-red-500/10 px-4 text-[0.82rem] font-medium text-red-200 transition hover:bg-red-500/15"
                disabled={saving}
              >
                <Trash2 size={14} /> Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmAction && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[18px] border border-white/8 bg-[#071714] p-5 shadow-[0_0_60px_rgba(181,140,255,0.16)]">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-red-400/20 bg-red-500/10 text-red-200">
                <AlertTriangle size={18} />
              </div>
              <div>
                <h3 className="text-[1.1rem] font-semibold text-[#e2eceb]">
                  {confirmAction.type === 'delete' ? 'Delete schedule?' : 'Cancel schedule?'}
                </h3>
                <p className="mt-2 text-[0.86rem] leading-6 text-[#97aaa8]">
                  {confirmAction.type === 'delete'
                    ? 'This will permanently delete the selected schedule record.'
                    : 'This will keep the schedule record but mark it as cancelled.'}
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="h-10 rounded-full border border-white/8 px-4 text-[0.86rem] text-[#dbe8e6]"
                disabled={saving}
              >
                Go Back
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                className="h-10 rounded-full bg-red-500/80 px-5 text-[0.86rem] font-semibold text-white disabled:opacity-60"
                disabled={saving}
              >
                {saving ? 'Processing...' : confirmAction.type === 'delete' ? 'Delete' : 'Cancel Schedule'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value }) {
  return (
    <article className="rounded-[14px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015)]">
      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-[#8f9f9d]">
        {label}
      </p>
      <p className="mt-2 text-[1.6rem] font-semibold text-[#e2eceb]">{value}</p>
    </article>
  );
}

function SmallStat({ label, value }) {
  return (
    <div className="rounded-[12px] border border-white/6 bg-white/[0.03] p-3">
      <p className="text-[0.65rem] uppercase tracking-[0.22em] text-[#8ea09d]">{label}</p>
      <p className="mt-1 text-[0.9rem] font-medium capitalize text-[#e2eceb]">{value}</p>
    </div>
  );
}

export default WorkoutSchedule;