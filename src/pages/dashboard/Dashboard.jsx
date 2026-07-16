import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  CalendarDays,
  ChevronDown,
  CheckCircle2,
  Dumbbell,
  Flame,
  Flag,
  LayoutGrid,
  Search,
  Settings,
  Sparkles,
  SquareActivity,
  UserCircle2,
} from 'lucide-react';
import heroMark from '../../assets/hero.png';
import { waitForCurrentUser } from '../../services/authService';
import {
  getDashboardProfile,
  getDashboardRewardOverview,
  getProgressOverview,
  getRecentWorkouts,
  getUpcomingSchedules,
} from '../../services/dashboardService';

const sidebarItems = [
  { label: 'Dashboard', icon: LayoutGrid, active: true, to: '/dashboard' },
  { label: 'Workouts', icon: Dumbbell, to: '/workouts' },
  { label: 'Schedule', icon: CalendarDays, to: '/schedule' },
  { label: 'Progress', icon: SquareActivity, to: '/progress' },
  { label: 'AI Coach', icon: Sparkles, to: '/ai-coach' },
  { label: 'Profile', icon: UserCircle2, to: '/profile' },
];

function getInitials(fullName = '') {
  const safeName = fullName.trim();
  if (!safeName) return 'SP';
  const parts = safeName.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildFallbackProfile(user) {
  return {
    full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Spotter User',
    email: user.email || '',
    fitness_goal: user.user_metadata?.fitness_goal || '',
    experience_level: '',
    weight_kg: null,
  };
}

function formatScheduleDate(dateString) {
  if (!dateString) return 'TBD';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { month: 'short', day: '2-digit' }).toUpperCase();
}

function formatReadableDate(dateString) {
  if (!dateString) return 'No date set';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

function buildChartPoints(progressRecords) {
  const records = [...(progressRecords ?? [])]
    .filter((r) => r.body_weight !== null && r.body_weight !== undefined)
    .reverse();

  if (records.length < 2) return [[0, 150], [384, 150]];

  const weights = records.map((r) => Number(r.body_weight));
  const minWeight = Math.min(...weights);
  const maxWeight = Math.max(...weights);
  const range = maxWeight - minWeight || 1;

  return weights.map((weight, index) => {
    const x = records.length === 1 ? 0 : (index / (records.length - 1)) * 384;
    const y = 190 - ((weight - minWeight) / range) * 120;
    return [x, y];
  });
}

function formatAchievementDate(dateString) {
  if (!dateString) {
    return 'Recently earned';
  }

  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatGoalType(goalType) {
  const labels = {
    target_weight: 'Target Weight',
    target_bmi: 'Target BMI',
    workout_count: 'Workout Count',
    workout_streak: 'Workout Streak',
  };

  return labels[goalType] || 'Fitness Goal';
}

function formatGoalDirection(direction) {
  const labels = {
    increase: 'Increase to',
    decrease: 'Decrease to',
    reach: 'Reach',
  };

  return labels[direction] || 'Reach';
}

function Dashboard() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [recentWorkouts, setRecentWorkouts] = useState([]);
  const [upcomingSchedules, setUpcomingSchedules] = useState([]);
  const [progressOverview, setProgressOverview] = useState({
    latest: null,
    previous: null,
    records: [],
    totalRecords: 0,
  });
  const [rewardOverview, setRewardOverview] = useState({
    latestAchievement: null,
    achievements: [],
    totalAchievements: 0,
    unreadAchievements: 0,
    latestActiveGoal: null,
    activeGoals: [],
    completedGoals: [],
    activeGoalCount: 0,
    completedGoalCount: 0,
  });
  const [pageLoading, setPageLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      setPageLoading(true);
      setErrorMessage('');

      try {
        const user = await waitForCurrentUser();
        if (!user) {
          if (isMounted) navigate('/login', { replace: true });
          return;
        }

        const [profileData, workoutsData, schedulesData, progressData, rewardData] = await Promise.all([
          getDashboardProfile(user.id),
          getRecentWorkouts(user.id),
          getUpcomingSchedules(user.id),
          getProgressOverview(user.id),
          getDashboardRewardOverview(user.id),
        ]);

        if (!isMounted) return;

        setProfile(profileData || buildFallbackProfile(user));
        setRecentWorkouts(workoutsData);
        setUpcomingSchedules(schedulesData);
        setProgressOverview(progressData);
        setRewardOverview(rewardData);
      } catch (error) {
        if (isMounted) setErrorMessage(error.message || 'Failed to load dashboard.');
      } finally {
        if (isMounted) setPageLoading(false);
      }
    }

    loadDashboard();
    return () => { isMounted = false; };
  }, [navigate]);

  const displayName = profile?.full_name || 'Spotter User';
  const initials = getInitials(displayName);

  const chartPoints = useMemo(() => buildChartPoints(progressOverview.records), [progressOverview.records]);
  const chartLine = chartPoints.map(([x, y]) => `${x},${y}`).join(' ');
  const chartArea = `${chartLine} 384,220 0,220`;

  const currentWeight =
    progressOverview?.latest?.body_weight || profile?.weight_kg
      ? `${Number(progressOverview?.latest?.body_weight || profile?.weight_kg).toFixed(1)} kg`
      : 'No record yet';

  const latestBmi = progressOverview?.latest?.bmi_value
    ? Number(progressOverview.latest.bmi_value).toFixed(1)
    : 'No BMI record';

  const workoutCount = recentWorkouts.length;
  const scheduleCount = upcomingSchedules.length;
  const goalLabel = profile?.fitness_goal || 'Not Set';
  const latestAchievement = rewardOverview.latestAchievement;
  const latestActiveGoal = rewardOverview.latestActiveGoal;

  if (pageLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#021312] text-[#e2eceb]">
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-6 py-4 text-sm text-[#dce9e7]">
          Loading dashboard...
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-screen overflow-hidden bg-[#021312] text-[#e2eceb]">
      {/* Background layers */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(115,59,255,0.16),_transparent_36%),radial-gradient(circle_at_82%_10%,_rgba(68,255,207,0.08),_transparent_26%),linear-gradient(180deg,#021312_0%,#041815_50%,#021312_100%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(rgba(153,230,207,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(153,230,207,0.06)_1px,transparent_1px)] [background-size:72px_72px] [mask-image:linear-gradient(to_bottom,white,transparent_92%)]" />
      <div className="pointer-events-none absolute left-[-6rem] top-[12rem] h-[24rem] w-[24rem] rounded-full bg-[#b36bff]/18 blur-[140px]" />
      <div className="pointer-events-none absolute right-[-8rem] top-[34rem] h-[22rem] w-[22rem] rounded-full bg-[#42ffd2]/10 blur-[140px]" />

      {/* Root flex row — fills the locked h-screen */}
      <div className="relative mx-auto flex h-full max-w-[1920px]">

        {/* Sidebar — sticky by virtue of the parent being h-screen */}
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

        {/* Right column: header + scrollable main */}
        <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">

          <header className="relative z-10 flex shrink-0 items-center gap-4 border-b border-white/6 bg-white/[0.02] px-4 py-4 backdrop-blur sm:px-6 lg:px-8 xl:px-10 2xl:px-12">
            <div className="relative hidden flex-1 items-center xl:flex">
              <Search size={17} className="absolute left-4 text-[#728784]" />
              <input
                type="text"
                placeholder="Search exercises, insights..."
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
                to="/progress"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/6 bg-white/[0.04] text-[#dbe8e5] transition hover:border-white/15 hover:bg-white/[0.06]"
                aria-label={`Notifications${rewardOverview.unreadAchievements ? ` (${rewardOverview.unreadAchievements} unread)` : ''}`}
              >
                <Bell size={16} />
                {rewardOverview.unreadAchievements > 0 && (
                  <span className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[#9b58ff] px-1 text-[0.55rem] font-bold text-white">
                    {rewardOverview.unreadAchievements > 9 ? '9+' : rewardOverview.unreadAchievements}
                  </span>
                )}
              </Link>

              <Link
                to="/profile"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/6 bg-white/[0.04] text-[#dbe8e5] transition hover:border-white/15 hover:bg-white/[0.06]"
                aria-label="Profile settings"
              >
                <Settings size={16} />
              </Link>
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

          {/* THIS is the only scrolling element */}
          <main className="spotter-scroll relative z-10 flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8 xl:px-10 2xl:px-12">
            <div className="mx-auto max-w-[1720px]">

              <section className="mb-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#6e58ff]/30 bg-[#14162a]/80 px-4 py-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-[#d8d2ff] shadow-[0_0_20px_rgba(126,92,255,0.18)] backdrop-blur">
                  <span className="h-2 w-2 rounded-full bg-[#d8d2ff] shadow-[0_0_10px_rgba(216,210,255,0.8)]" />
                  Dashboard
                </div>

                {errorMessage && (
                  <div className="mt-4 rounded-[14px] border border-red-400/25 bg-red-500/10 px-4 py-3 text-[0.86rem] text-red-200">
                    {errorMessage}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="text-[clamp(1.8rem,2vw,2.35rem)] font-semibold tracking-[-0.05em] text-[#dce9e7]">
                      Good morning, {displayName}
                    </h2>
                    <p className="mt-2 max-w-[820px] text-[0.95rem] leading-7 text-[#97aaa8]">
                      Here is your current training overview, upcoming schedule, and recent activity.
                    </p>
                  </div>
                  <Link
                    to="/profile"
                    className="inline-flex h-10 items-center justify-center rounded-full border border-white/8 bg-white/[0.04] px-5 text-[0.88rem] font-medium text-[#deece9] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]"
                  >
                    View Profile
                  </Link>
                </div>
              </section>

              <section className="grid gap-3 xl:h-[430px] xl:grid-cols-[minmax(0,1.4fr)_minmax(240px,0.42fr)] 2xl:h-[456px] 2xl:grid-cols-[minmax(0,1.55fr)_minmax(260px,0.38fr)] xl:items-stretch">
                <div className="grid h-full gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(210px,0.34fr)] xl:grid-rows-[minmax(0,1fr)_minmax(0,1fr)] xl:items-stretch">
                  <article className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-[14px] border border-white/7 bg-[linear-gradient(180deg,#121816_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015),0_0_32px_rgba(181,140,255,0.06)] xl:row-span-2 2xl:min-h-0">
                    <div className="pointer-events-none absolute left-[-5rem] top-[-4rem] h-44 w-44 rounded-full bg-[#b36bff]/12 blur-[100px]" />
                    <div className="pointer-events-none absolute right-[-2rem] bottom-[-3rem] h-36 w-36 rounded-full bg-[#42ffd2]/8 blur-[100px]" />
                    <div className="inline-flex rounded-full border border-white/10 bg-[#151d1b] px-2.5 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-[#c6b3ff] shadow-[0_0_20px_rgba(181,140,255,0.08)]">
                      AI Insight
                    </div>
                    <h3 className="mt-4 max-w-[16ch] text-[clamp(2rem,2.3vw,3rem)] font-semibold leading-[1.02] tracking-[-0.05em] text-[#dce9e7]">
                      "Your profile is ready. Keep your training data updated for better AI recommendations."
                    </h3>
                    <p className="mt-5 flex items-center gap-2 text-[0.82rem] text-[#9caead]">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/8 bg-[#121b1a] text-[#cdb7ff]">
                        <Sparkles size={14} />
                      </span>
                      AI is using your fitness profile to personalize recommendations.
                    </p>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <Link
                        to="/ai-coach"
                        className="inline-flex h-11 items-center justify-center rounded-full bg-gradient-to-r from-[#b98cff] to-[#d8c2ff] px-5 text-[0.95rem] font-semibold text-[#301956] shadow-[0_12px_30px_rgba(145,76,255,0.28)] transition hover:translate-y-[-1px]"
                      >
                        Ask AI Coach
                      </Link>
                      <Link
                        to="/progress"
                        className="inline-flex h-11 items-center justify-center rounded-full border border-white/6 bg-white/[0.04] px-5 text-[0.92rem] font-semibold text-[#d8e4e1] transition hover:border-white/12 hover:bg-white/[0.07]"
                      >
                        View Recovery Stats
                      </Link>
                    </div>
                  </article>

                  <article className="flex h-full min-h-0 flex-col rounded-[14px] border border-white/7 bg-[linear-gradient(180deg,#121815_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015),0_0_28px_rgba(103,255,215,0.05)]">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-[0.64rem] font-semibold uppercase tracking-[0.24em] text-[#b7bdc0]">Workouts</p>
                        <p className="mt-2 text-[2rem] font-semibold leading-none text-[#dce9e7]">{workoutCount}</p>
                        <p className="mt-1 text-[0.72rem] text-[#aab9b7]">Recent saved records</p>
                      </div>
                      <Dumbbell size={15} className="text-[#cdb7ff]" />
                    </div>
                  </article>

                  <article className="flex h-full min-h-0 flex-col rounded-[14px] border border-white/7 bg-[linear-gradient(180deg,#121815_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015),0_0_28px_rgba(255,183,103,0.05)]">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-[0.64rem] font-semibold uppercase tracking-[0.24em] text-[#b7bdc0]">Goal</p>
                        <p className="mt-2 text-[1.35rem] font-semibold leading-tight text-[#dce9e7]">{goalLabel}</p>
                        <p className="mt-1 text-[0.72rem] text-[#aab9b7]">Profile-based tracking</p>
                      </div>
                      <Flame size={15} className="text-[#f3b257]" />
                    </div>
                  </article>
                </div>
              </section>

              <section className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
                <article className="relative overflow-hidden rounded-[14px] border border-[#cbb7ff]/15 bg-[linear-gradient(135deg,rgba(139,86,255,0.15),rgba(17,25,23,0.96)_48%,rgba(68,255,207,0.06))] p-4 shadow-[0_0_28px_rgba(181,140,255,0.08)]">
                  <div className="pointer-events-none absolute right-[-3rem] top-[-4rem] h-36 w-36 rounded-full bg-[#b36bff]/15 blur-[80px]" />
                  <div className="relative flex flex-wrap items-start justify-between gap-4">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#cdb0ff]/20 bg-[#1a1530] text-[#d8c7ff]">
                        <Award size={19} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[0.64rem] font-semibold uppercase tracking-[0.24em] text-[#b7a6ec]">Latest Achievement</p>
                        <h3 className="mt-2 text-[1.15rem] font-semibold text-[#edf3f2]">
                          {latestAchievement?.title || 'No achievements yet'}
                        </h3>
                        <p className="mt-2 max-w-[720px] text-[0.82rem] leading-6 text-[#9eaeac]">
                          {latestAchievement?.description || 'Complete workouts, reach fitness goals, and set personal records to unlock achievements.'}
                        </p>
                        {latestAchievement && (
                          <p className="mt-2 text-[0.68rem] text-[#887f9e]">
                            Earned {formatAchievementDate(latestAchievement.earned_at)}
                          </p>
                        )}
                      </div>
                    </div>
                    <Link to="/progress" className="rounded-full border border-white/8 bg-white/[0.04] px-4 py-2 text-[0.78rem] font-medium text-[#dfd5ff] transition hover:border-[#c29aff]/30 hover:bg-white/[0.07]">
                      View Achievements
                    </Link>
                  </div>
                  <div className="relative mt-4 grid gap-3 sm:grid-cols-2">
                    <MiniStat label="Total Achievements" value={rewardOverview.totalAchievements} />
                    <MiniStat label="Unread Rewards" value={rewardOverview.unreadAchievements} />
                  </div>
                </article>

                <article className="rounded-[14px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015),0_0_28px_rgba(68,255,207,0.04)]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[0.64rem] font-semibold uppercase tracking-[0.24em] text-[#9db0ad]">Active Fitness Goal</p>
                      <h3 className="mt-2 text-[1.15rem] font-semibold text-[#edf3f2]">
                        {latestActiveGoal ? formatGoalType(latestActiveGoal.goal_type) : 'No active goal'}
                      </h3>
                    </div>
                    <Flag size={18} className="text-[#72e5cf]" />
                  </div>

                  {latestActiveGoal ? (
                    <div className="mt-4 rounded-[12px] border border-white/7 bg-white/[0.03] p-4">
                      <p className="text-[0.72rem] uppercase tracking-[0.18em] text-[#8fa19e]">
                        {formatGoalDirection(latestActiveGoal.goal_direction)}
                      </p>
                      <p className="mt-2 text-[1.75rem] font-semibold text-[#e8f1ef]">
                        {Number(latestActiveGoal.target_value).toLocaleString()} <span className="text-[0.85rem] font-medium text-[#9badaa]">{latestActiveGoal.target_unit}</span>
                      </p>
                      <p className="mt-2 text-[0.76rem] text-[#8fa19e]">
                        {latestActiveGoal.target_date ? `Target date: ${formatAchievementDate(latestActiveGoal.target_date)}` : 'No target date set'}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-4 rounded-[12px] border border-white/7 bg-white/[0.03] px-4 py-3 text-[0.82rem] leading-6 text-[#97aaa8]">
                      Create a weight, BMI, workout count, or workout streak goal on the Progress page.
                    </p>
                  )}

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <MiniStat label="Active Goals" value={rewardOverview.activeGoalCount} />
                    <MiniStat label="Completed Goals" value={rewardOverview.completedGoalCount} />
                  </div>
                </article>
              </section>

              <section className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] 2xl:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
                <article className="rounded-[14px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015),0_0_28px_rgba(181,140,255,0.04)]">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-[1rem] font-medium text-[#dbe8e6]">Weight Trend</h3>
                      <p className="mt-1 text-[0.78rem] text-[#96a8a6]">Progress monitoring</p>
                    </div>
                    <button className="inline-flex items-center gap-2 rounded-lg bg-white/[0.04] px-3 py-2 text-[0.78rem] text-[#d5e1df]">
                      Monthly <ChevronDown size={13} className="text-[#9ba9a7]" />
                    </button>
                  </div>
                  <div className="mt-4 flex justify-end">
                    <span className="rounded-md border border-[#cbb7ff]/20 bg-[#1a1628] px-2.5 py-1 text-[0.68rem] text-[#bda6ff]">
                      Current: {currentWeight}
                    </span>
                  </div>
                  <div className="mt-3 h-[210px] rounded-[10px] bg-[linear-gradient(180deg,#0f1615_0%,#121a19_100%)] p-2 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.02)]">
                    <svg viewBox="0 0 384 220" className="h-full w-full overflow-visible">
                      <defs>
                        <linearGradient id="trendGlow" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#e1cbff" stopOpacity="0.95" />
                          <stop offset="100%" stopColor="#b998ff" stopOpacity="0.85" />
                        </linearGradient>
                        <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#d9c7ff" stopOpacity="0.24" />
                          <stop offset="100%" stopColor="#d9c7ff" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <polyline fill="url(#trendFill)" points={chartArea} />
                      <polyline
                        fill="none"
                        stroke="url(#trendGlow)"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={chartLine}
                        className="drop-shadow-[0_0_10px_rgba(195,169,255,0.6)]"
                      />
                    </svg>
                  </div>
                </article>

                <article className="rounded-[14px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015),0_0_28px_rgba(255,255,255,0.03)]">
                  <h3 className="text-[1rem] font-medium text-[#dbe8e6]">Progress Overview</h3>
                  <p className="mt-1 text-[0.78rem] text-[#96a8a6]">{goalLabel}</p>
                  <div className="mt-5 grid gap-3 sm:grid-cols-3">
                    <MiniStat label="Current Weight" value={currentWeight} />
                    <MiniStat label="Latest BMI" value={latestBmi} />
                    <MiniStat label="Records" value={progressOverview.totalRecords} />
                  </div>
                  {progressOverview.totalRecords === 0 && (
                    <p className="mt-5 rounded-[12px] border border-white/7 bg-white/[0.03] px-4 py-3 text-[0.82rem] leading-6 text-[#97aaa8]">
                      No progress records yet. Add your first record on the Progress page.
                    </p>
                  )}
                </article>
              </section>

              <section className="mt-3 grid gap-3 pb-6 xl:grid-cols-[minmax(300px,0.52fr)_minmax(0,1fr)] 2xl:grid-cols-[minmax(320px,0.5fr)_minmax(0,1fr)]">
                <article className="rounded-[14px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015),0_0_28px_rgba(181,140,255,0.04)]">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[1rem] font-medium text-[#dbe8e6]">Schedule</h3>
                    <Link to="/schedule" className="text-[0.8rem] text-[#cdb7ff]">View All</Link>
                  </div>
                  <div className="mt-4 space-y-4">
                    {scheduleCount === 0 && (
                      <p className="rounded-[12px] border border-white/7 bg-white/[0.03] px-4 py-3 text-[0.82rem] leading-6 text-[#97aaa8]">
                        No upcoming workouts scheduled yet.
                      </p>
                    )}
                    {upcomingSchedules.map((schedule, index) => (
                      <div key={schedule.schedule_id} className="flex gap-3">
                        <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[8px] border border-white/8 bg-[#0f1716] text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-[#8f9f9d]">
                          <span>{formatScheduleDate(schedule.scheduled_date).split(' ')[0]}</span>
                          <span>{formatScheduleDate(schedule.scheduled_date).split(' ')[1] || ''}</span>
                        </div>
                        <div className="min-w-0">
                          <p className={`text-[0.9rem] font-medium ${index === 0 ? 'text-[#edf3f2]' : 'text-[#a8b8b6]'}`}>
                            {schedule.workout_title}
                          </p>
                          <p className="mt-1 text-[0.72rem] text-[#869693]">
                            {formatReadableDate(schedule.scheduled_date)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </article>

                <article className="rounded-[14px] border border-white/7 bg-[linear-gradient(180deg,#111917_0%,#101715_100%)] p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.015),0_0_28px_rgba(68,255,207,0.04)]">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[1rem] font-medium text-[#dbe8e6]">Recent Activity</h3>
                    <Link to="/history" className="text-[0.8rem] text-[#cdb7ff]">View All</Link>
                  </div>
                  <div className="mt-5 space-y-6">
                    {recentWorkouts.length === 0 && (
                      <p className="rounded-[12px] border border-white/7 bg-white/[0.03] px-4 py-3 text-[0.82rem] leading-6 text-[#97aaa8]">
                        No recent workout records yet.
                      </p>
                    )}
                    {recentWorkouts.map((workout) => (
                      <div key={workout.workout_id} className="flex items-start justify-between gap-4">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/8 bg-[#171f22] text-[#cdb7ff]">
                            <CheckCircle2 size={15} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[0.92rem] font-medium text-[#dce9e7]">{workout.workout_title}</p>
                            <p className="mt-1 text-[0.75rem] text-[#869693]">
                              {workout.workout_date ? `Completed on ${formatReadableDate(workout.workout_date)}` : 'Workout record'}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[0.8rem] font-semibold text-[#dbe9e6]">Logged</p>
                          {workout.notes ? (
                            <p className="mt-1 text-[0.55rem] font-semibold uppercase tracking-[0.2em] text-[#f3bb56]">
                              HAS NOTES
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              </section>

            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value }) {
  return (
    <div className="rounded-[14px] border border-white/7 bg-[#0f1615] px-4 py-3">
      <p className="text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-[#8f9f9d]">{label}</p>
      <p className="mt-2 text-[1rem] font-semibold text-[#e8f1ef]">{value}</p>
    </div>
  );
}

export default Dashboard;