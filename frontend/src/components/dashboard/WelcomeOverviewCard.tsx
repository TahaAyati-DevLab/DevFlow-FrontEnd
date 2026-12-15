import { memo, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Calendar,
  CalendarClock,
  CheckSquare,
  Clock,
  CloudSun,
  MapPin,
  TrendingUp,
} from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import {
  formatApproxLocation,
  getApproximateLocation,
  type ApproxLocation,
} from '../../services/locationService';
import { isTaskCompleted } from '../../services/taskService';
import type {
  ActivityItem,
  DashboardStats,
  ProjectItem,
  ProjectStatus,
  TaskItem,
  UserProfile,
  WeatherSummary,
} from '../../types/dashboard';
import {
  formatLocalDate,
  formatLocalTime,
  formatNumber,
  formatPercent,
  formatRatio,
} from '../../utils/formatLocale';

export interface WelcomeOverviewCardProps {
  user?: UserProfile;
  location?: string;
  weather?: WeatherSummary;
  stats?: DashboardStats;
  projects: ProjectItem[];
  tasks: TaskItem[];
  activities: ActivityItem[];
  statusFilter: 'all' | ProjectStatus;
  onStatusFilterChange: (value: 'all' | ProjectStatus) => void;
}

type LocationWidgetState =
  | { status: 'loading' }
  | { status: 'ready'; approx: ApproxLocation }
  | { status: 'unavailable' }
  | { status: 'error' };

const LiveDateTime = memo(function LiveDateTime() {
  const { language } = usePreferences();
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | null = null;
    const msUntilNextMinute = (60 - new Date().getSeconds()) * 1000 + 50;

    const alignTimeout = setTimeout(() => {
      setNow(new Date());
      intervalId = setInterval(() => {
        setNow(new Date());
      }, 60_000);
    }, msUntilNextMinute);

    return () => {
      clearTimeout(alignTimeout);
      if (intervalId !== null) {
        clearInterval(intervalId);
      }
    };
  }, []);

  const formattedTime = useMemo(() => formatLocalTime(now, language), [language, now]);
  const formattedDate = useMemo(() => formatLocalDate(now, language), [language, now]);

  return (
    <div className="df-welcome-meta-pills">
      <span className="df-meta-pill">
        <Clock size={13} aria-hidden="true" />
        <span>{formattedTime}</span>
      </span>
      <span className="df-meta-pill">
        <Calendar size={13} aria-hidden="true" />
        <span>{formattedDate}</span>
      </span>
    </div>
  );
});

const LocationWidget = memo(function LocationWidget({
  backendLocation,
}: {
  backendLocation?: string;
}) {
  const { language, t } = usePreferences();
  const trimmedBackendLocation = backendLocation?.trim() || '';

  const [lookupState, setLookupState] = useState<LocationWidgetState>({
    status: 'loading',
  });

  useEffect(() => {
    if (trimmedBackendLocation) return;

    const controller = new AbortController();

    getApproximateLocation(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (result.status === 'ready') {
          setLookupState({ status: 'ready', approx: result.location });
        } else if (result.status === 'unavailable') {
          setLookupState({ status: 'unavailable' });
        } else {
          setLookupState({ status: 'error' });
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setLookupState({ status: 'error' });
      });

    return () => {
      controller.abort();
    };
  }, [trimmedBackendLocation]);

  let displayValue = t.welcome.locationLoading;
  let isFallback = false;

  if (trimmedBackendLocation) {
    displayValue = trimmedBackendLocation;
  } else if (lookupState.status === 'ready') {
    const formatted = formatApproxLocation(lookupState.approx, language);
    if (formatted) {
      displayValue = formatted;
    } else {
      displayValue = t.welcome.locationUnavailable;
      isFallback = true;
    }
  } else if (lookupState.status === 'unavailable') {
    displayValue = t.welcome.locationUnavailable;
    isFallback = true;
  } else if (lookupState.status === 'error') {
    displayValue = t.welcome.locationError;
    isFallback = true;
  }

  return (
    <div className="df-welcome-widget cr-surface-recessed" data-testid="location-widget">
      <span className="df-welcome-widget-icon cr-facet-badge" aria-hidden="true">
        <MapPin size={15} />
      </span>
      <div className="df-welcome-widget-body">
        <span className="df-welcome-widget-label">{t.welcome.locationLabel}</span>
        <span
          className={`df-welcome-widget-value${
            isFallback ? ' df-welcome-widget-value--muted' : ''
          }`}
          title={displayValue}
        >
          <bdi>{displayValue}</bdi>
        </span>
      </div>
    </div>
  );
});

/**
 * Minimal Crystal welcome overview card with personalized greeting,
 * local date/time, mandatory IP-based location widget, and workspace summary widgets.
 */
export const WelcomeOverviewCard = memo(function WelcomeOverviewCard({
  user,
  location,
  weather,
  stats,
  projects,
  tasks,
  activities,
  statusFilter,
  onStatusFilterChange,
}: WelcomeOverviewCardProps) {
  const { language, t } = usePreferences();

  const displayName =
    user?.name?.trim() || user?.username?.trim() || user?.email?.trim() || '';

  const hour = new Date().getHours();
  const greetingPrefix =
    hour < 12
      ? t.welcome.greetingMorning
      : hour < 17
        ? t.welcome.greetingAfternoon
        : t.welcome.greetingEvening;

  const pendingTasks = useMemo(
    () => tasks.filter((task) => !isTaskCompleted(task)),
    [tasks]
  );
  const nextDeadline =
    pendingTasks.find((task) => Boolean(task.dueLabel?.trim())) ?? pendingTasks[0];

  const progressSummary = useMemo(() => {
    if (projects.length > 0) {
      let completed = 0;
      let total = 0;
      for (const project of projects) {
        completed += project.completedTasks ?? 0;
        total += project.totalTasks ?? 0;
      }
      const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
      return {
        label: `${formatRatio(completed, total, language)} ${t.welcome.tasksCount}`,
        pctText: formatPercent(pct, language),
        pctValue: pct,
      };
    }

    if (stats?.completionRate != null) {
      const clamped = Math.max(0, Math.min(100, stats.completionRate));
      return {
        label: formatPercent(clamped, language),
        pctText: formatPercent(clamped, language),
        pctValue: clamped,
      };
    }

    return {
      label: '—',
      pctText: '',
      pctValue: null,
    };
  }, [language, projects, stats?.completionRate, t.welcome.tasksCount]);

  const latestActivity = activities[0];
  const weatherLabel =
    weather?.temperature || weather?.summary
      ? [weather.temperature, weather.summary].filter(Boolean).join(' · ')
      : null;

  const statusFilters: Array<{ value: 'all' | ProjectStatus; label: string }> = [
    { value: 'all', label: t.welcome.filterAll },
    { value: 'on-track', label: t.welcome.filterOnTrack },
    { value: 'in-review', label: t.welcome.filterInReview },
    { value: 'at-risk', label: t.welcome.filterAtRisk },
  ];

  const greetingLabel = displayName
    ? `${greetingPrefix}, ${displayName}`
    : t.welcome.greetingFallback;

  return (
    <section className="df-welcome-card cr-surface-focal" aria-label={greetingLabel}>
      <div className="df-welcome-top">
        <div className="df-welcome-copy">
          <div className="df-welcome-heading-row">
            <h2 className="df-welcome-title">
              {displayName ? (
                <>
                  {greetingPrefix}
                  {language === 'fa' ? '، ' : ', '}
                  <bdi>{displayName}</bdi>
                </>
              ) : (
                t.welcome.greetingFallback
              )}
            </h2>
            {user?.username?.trim() && (
              <span className="df-welcome-handle" dir="ltr">
                @{user.username.trim()}
              </span>
            )}
          </div>
          <p className="df-welcome-subtitle">{t.welcome.summarySubtitle}</p>
        </div>

        <div className="df-welcome-context">
          <div className="df-welcome-context-meta">
            <LiveDateTime />

            {weatherLabel && (
              <div className="df-welcome-meta-pills">
                <span className="df-meta-pill">
                  <CloudSun size={13} aria-hidden="true" />
                  <bdi>{weatherLabel}</bdi>
                </span>
              </div>
            )}
          </div>

          <div
            className="df-filter-pills cr-segment-track"
            role="tablist"
            aria-label={t.welcome.filterAriaLabel}
          >
            {statusFilters.map((filter) => (
              <button
                key={filter.value}
                type="button"
                role="tab"
                aria-selected={statusFilter === filter.value}
                className={`df-filter-pill${
                  statusFilter === filter.value ? ' df-filter-pill--active' : ''
                }`}
                onClick={() => onStatusFilterChange(filter.value)}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="df-welcome-widgets">
        <LocationWidget backendLocation={location} />

        <div className="df-welcome-widget cr-surface-recessed">
          <span className="df-welcome-widget-icon cr-facet-badge" aria-hidden="true">
            <CheckSquare size={15} />
          </span>
          <div className="df-welcome-widget-body">
            <span className="df-welcome-widget-label">{t.welcome.todaysTasks}</span>
            <span className="df-welcome-widget-value">
              {pendingTasks.length > 0
                ? `${formatNumber(pendingTasks.length, language)} ${t.welcome.tasksPendingSuffix}`
                : tasks.length > 0
                  ? t.welcome.allCaughtUp
                  : '—'}
            </span>
          </div>
        </div>

        <div className="df-welcome-widget cr-surface-recessed">
          <span className="df-welcome-widget-icon cr-facet-badge" aria-hidden="true">
            <CalendarClock size={15} />
          </span>
          <div className="df-welcome-widget-body">
            <span className="df-welcome-widget-label">{t.welcome.upcomingDeadline}</span>
            <span
              className="df-welcome-widget-value"
              title={
                nextDeadline
                  ? nextDeadline.dueLabel?.trim()
                    ? `${nextDeadline.title} · ${nextDeadline.dueLabel}`
                    : nextDeadline.title
                  : undefined
              }
            >
              {nextDeadline ? (
                nextDeadline.dueLabel?.trim() ? (
                  <>
                    <bdi>{nextDeadline.title}</bdi> · <bdi>{nextDeadline.dueLabel}</bdi>
                  </>
                ) : (
                  <bdi>{nextDeadline.title}</bdi>
                )
              ) : (
                t.welcome.noDeadlines
              )}
            </span>
          </div>
        </div>

        <div className="df-welcome-widget cr-surface-recessed">
          <span className="df-welcome-widget-icon cr-facet-badge" aria-hidden="true">
            <TrendingUp size={15} />
          </span>
          <div className="df-welcome-widget-body">
            <span className="df-welcome-widget-label">{t.welcome.projectProgress}</span>
            <div className="df-welcome-widget-progress-row">
              <span className="df-welcome-widget-value">{progressSummary.label}</span>
              {progressSummary.pctText && (
                <span className="df-welcome-widget-pct">{progressSummary.pctText}</span>
              )}
            </div>
            {progressSummary.pctValue !== null && (
              <div className="df-welcome-mini-bar" aria-hidden="true">
                <div
                  className="df-welcome-mini-bar-fill"
                  style={{ width: `${progressSummary.pctValue}%` }}
                />
              </div>
            )}
          </div>
        </div>

        <div className="df-welcome-widget cr-surface-recessed">
          <span className="df-welcome-widget-icon cr-facet-badge" aria-hidden="true">
            <Activity size={15} />
          </span>
          <div className="df-welcome-widget-body">
            <span className="df-welcome-widget-label">{t.welcome.latestActivity}</span>
            <span className="df-welcome-widget-value">
              {latestActivity ? (
                <>
                  <bdi>{latestActivity.actor}</bdi> <bdi>{latestActivity.action}</bdi>{' '}
                  <bdi>{latestActivity.target}</bdi>
                </>
              ) : (
                t.welcome.noRecentActivity
              )}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
});
