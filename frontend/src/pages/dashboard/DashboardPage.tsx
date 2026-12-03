import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { MainLayout } from '../../layouts/MainLayout';
import { StatCards } from '../../components/dashboard/StatCards';
import { ProjectCard } from '../../components/dashboard/ProjectCard';
import { TaskThroughputCard } from '../../components/dashboard/TaskThroughputCard';
import { UpcomingTasksCard } from '../../components/dashboard/UpcomingTasksCard';
import { RecentActivityCard } from '../../components/dashboard/RecentActivityCard';
import type {
  ActivityItem,
  DashboardData,
  DashboardSection,
  ProjectItem,
  ProjectStatus,
  TaskItem,
  TeamMemberItem,
  WeeklyThroughputPoint,
} from '../../types/dashboard';
import { parseBackendError } from '../../services/apiClient';
import { getDashboardData } from '../../services/dashboardService';
import { getInitials } from '../../utils/userDisplay';
import '../../styles/dashboard.css';

const SECTION_TITLES: Record<DashboardSection, string> = {
  overview: 'Dashboard',
  projects: 'Projects',
  tasks: 'Tasks',
  team: 'Team',
  settings: 'Settings',
};

const STATUS_FILTERS: Array<{ value: 'all' | ProjectStatus; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'on-track', label: 'On Track' },
  { value: 'in-review', label: 'In Review' },
  { value: 'at-risk', label: 'At Risk' },
];

const EMPTY_PROJECTS: ProjectItem[] = [];
const EMPTY_TASKS: TaskItem[] = [];
const EMPTY_ACTIVITIES: ActivityItem[] = [];
const EMPTY_THROUGHPUT: WeeklyThroughputPoint[] = [];
const EMPTY_TEAM_MEMBERS: TeamMemberItem[] = [];

interface DashboardLocationState {
  statusMessage?: string;
}

export function DashboardPage() {
  const location = useLocation();
  const locationState = location.state as DashboardLocationState | null;
  const loginStatusMessage = locationState?.statusMessage?.trim() || null;

  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [activeSection, setActiveSection] = useState<DashboardSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [dismissedStatusBanner, setDismissedStatusBanner] = useState(false);

  useEffect(() => {
    document.title = `DevFlow — ${SECTION_TITLES[activeSection]}`;
  }, [activeSection]);

  useEffect(() => {
    const controller = new AbortController();

    getDashboardData(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setDashboardData(data);
        setErrorMessage(null);
        setDismissedStatusBanner(false);
      })
      .catch((error: unknown) => {
        if (axios.isCancel(error) || controller.signal.aborted) return;

        setDashboardData(null);
        const parsed = parseBackendError(error);
        if (parsed.hasServerMessage && parsed.message) {
          setErrorMessage(parsed.message);
        } else if (parsed.statusCode && parsed.statusCode >= 500) {
          setErrorMessage('An unexpected server error occurred. Please try again.');
        } else {
          setErrorMessage(
            parsed.message || 'Unable to load dashboard data. Please try again.'
          );
        }
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setIsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [reloadNonce]);

  const handleRetry = useCallback(() => {
    setIsLoading(true);
    setErrorMessage(null);
    setReloadNonce((prev) => prev + 1);
  }, []);

  const user = dashboardData?.user;
  const displayName =
    user?.name?.trim() || user?.username?.trim() || user?.email?.trim() || '';
  const activeStatusMessage = !dismissedStatusBanner
    ? dashboardData?.message || loginStatusMessage
    : null;

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const projects = dashboardData?.projects ?? EMPTY_PROJECTS;
  const tasks = dashboardData?.tasks ?? EMPTY_TASKS;
  const activities = dashboardData?.activities ?? EMPTY_ACTIVITIES;
  const weeklyThroughput = dashboardData?.weeklyThroughput ?? EMPTY_THROUGHPUT;
  const teamMembers = dashboardData?.teamMembers ?? EMPTY_TEAM_MEMBERS;

  const filteredProjects = useMemo(() => {
    return projects.filter((project) => {
      const matchesStatus = statusFilter === 'all' || project.status === statusFilter;
      if (!matchesStatus) return false;
      if (!normalizedQuery) return true;
      return (
        project.name?.toLowerCase().includes(normalizedQuery) ||
        project.description?.toLowerCase().includes(normalizedQuery) ||
        project.category?.toLowerCase().includes(normalizedQuery) ||
        project.branch?.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [normalizedQuery, projects, statusFilter]);

  const filteredTasks = useMemo(() => {
    if (!normalizedQuery) return tasks;
    return tasks.filter(
      (task) =>
        task.title?.toLowerCase().includes(normalizedQuery) ||
        task.project?.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery, tasks]);

  const filteredTeamMembers = useMemo(() => {
    if (!normalizedQuery) return teamMembers;
    return teamMembers.filter(
      (member) =>
        member.name?.toLowerCase().includes(normalizedQuery) ||
        member.handle?.toLowerCase().includes(normalizedQuery) ||
        member.role?.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery, teamMembers]);

  const emptyProjectsMessage =
    projects.length > 0 && filteredProjects.length === 0
      ? 'No projects match the current filter.'
      : 'No projects available.';

  const emptyTasksMessage =
    tasks.length > 0 && filteredTasks.length === 0
      ? 'No tasks match the current search.'
      : 'No tasks available.';

  const emptyTeamMessage =
    teamMembers.length > 0 && filteredTeamMembers.length === 0
      ? 'No team members match the current search.'
      : 'No team members available.';

  return (
    <MainLayout
      title={SECTION_TITLES[activeSection]}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      user={user}
    >
      <div className="df-dashboard">
        {isLoading && (
          <section
            className="df-card df-state-card"
            role="status"
            aria-live="polite"
            aria-busy="true"
          >
            <Loader2 size={28} className="df-state-spinner" aria-hidden="true" />
            <h2 className="df-state-title">Loading dashboard</h2>
            <p className="df-state-message">
              Retrieving your workspace data from the server...
            </p>
          </section>
        )}

        {!isLoading && errorMessage && (
          <section className="df-card df-state-card df-state-card--error" role="alert">
            <span className="df-state-icon df-state-icon--error" aria-hidden="true">
              <AlertCircle size={24} />
            </span>
            <h2 className="df-state-title">Unable to load dashboard</h2>
            <p className="df-state-message">{errorMessage}</p>
            <div className="df-state-actions">
              <button
                type="button"
                className="df-state-btn df-state-btn--primary"
                onClick={handleRetry}
              >
                <RefreshCw size={15} aria-hidden="true" />
                <span>Retry</span>
              </button>
              <Link to="/login" className="df-state-btn df-state-btn--secondary">
                <span>Back to Sign In</span>
              </Link>
            </div>
          </section>
        )}

        {!isLoading && !errorMessage && dashboardData && (
          <>
            {activeStatusMessage && (
              <div className="df-status-banner df-status-banner--success" role="status">
                <div className="df-status-banner-body">
                  <CheckCircle2 size={17} aria-hidden="true" />
                  <span>{activeStatusMessage}</span>
                </div>
                <button
                  type="button"
                  className="df-status-banner-close"
                  onClick={() => setDismissedStatusBanner(true)}
                  aria-label="Dismiss notification"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Welcome Header */}
            <section className="df-welcome-banner" aria-label="Workspace overview header">
              <div className="df-welcome-copy">
                <div className="df-welcome-eyebrow">
                  <Sparkles size={14} aria-hidden="true" />
                  <span>Engineering workspace</span>
                </div>
                <h2 className="df-welcome-title">
                  {displayName ? `Welcome, ${displayName}` : 'Welcome'}
                </h2>
                <p className="df-welcome-subtitle">
                  Track sprint velocity, active repositories, and team deliverables in one place.
                </p>
              </div>

              <div className="df-filter-pills" role="tablist" aria-label="Filter projects by status">
                {STATUS_FILTERS.map((filter) => (
                  <button
                    key={filter.value}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === filter.value}
                    className={`df-filter-pill${
                      statusFilter === filter.value ? ' df-filter-pill--active' : ''
                    }`}
                    onClick={() => setStatusFilter(filter.value)}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
            </section>

            {activeSection === 'overview' && (
              <>
                <StatCards
                  totalProjects={dashboardData.stats?.totalProjects}
                  completedTasks={dashboardData.stats?.completedTasks}
                  inProgressCount={dashboardData.stats?.inProgressCount}
                  completionRate={dashboardData.stats?.completionRate}
                  teamVelocity={dashboardData.stats?.teamVelocity}
                />

                <div className="df-dashboard-grid">
                  <div className="df-dashboard-primary">
                    <section aria-labelledby="projects-heading">
                      <div className="df-section-header">
                        <h2 id="projects-heading" className="df-section-heading">
                          Active Projects
                        </h2>
                        <button
                          type="button"
                          className="df-text-link-btn"
                          onClick={() => setActiveSection('projects')}
                        >
                          View all
                        </button>
                      </div>

                      {filteredProjects.length > 0 ? (
                        <div className="df-projects-grid">
                          {filteredProjects.slice(0, 4).map((project) => (
                            <ProjectCard key={project.id} project={project} />
                          ))}
                        </div>
                      ) : (
                        <div className="df-empty-state">
                          <p>{emptyProjectsMessage}</p>
                        </div>
                      )}
                    </section>

                    <TaskThroughputCard data={weeklyThroughput} />
                  </div>

                  <div className="df-dashboard-secondary">
                    <UpcomingTasksCard tasks={filteredTasks} />
                    <RecentActivityCard activities={activities} />
                  </div>
                </div>
              </>
            )}

            {activeSection === 'projects' && (
              <section aria-labelledby="all-projects-heading">
                <div className="df-section-header">
                  <h2 id="all-projects-heading" className="df-section-heading">
                    All Projects
                  </h2>
                </div>

                {filteredProjects.length > 0 ? (
                  <div className="df-projects-grid df-projects-grid--three">
                    {filteredProjects.map((project) => (
                      <ProjectCard key={project.id} project={project} />
                    ))}
                  </div>
                ) : (
                  <div className="df-empty-state">
                    <p>{emptyProjectsMessage}</p>
                  </div>
                )}
              </section>
            )}

            {activeSection === 'tasks' && (
              <div className="df-dashboard-grid">
                <div className="df-dashboard-primary">
                  {filteredTasks.length > 0 ? (
                    <UpcomingTasksCard tasks={filteredTasks} />
                  ) : (
                    <div className="df-empty-state">
                      <p>{emptyTasksMessage}</p>
                    </div>
                  )}
                </div>
                <div className="df-dashboard-secondary">
                  <TaskThroughputCard data={weeklyThroughput} />
                </div>
              </div>
            )}

            {activeSection === 'team' && (
              <section className="df-card" aria-labelledby="team-heading">
                <div className="df-card-header">
                  <div>
                    <h2 id="team-heading" className="df-card-title">
                      Team Members
                    </h2>
                  </div>
                </div>

                {filteredTeamMembers.length > 0 ? (
                  <div className="df-team-list">
                    {filteredTeamMembers.map((member) => (
                      <div key={member.id} className="df-team-row">
                        <div className="df-team-member-info">
                          <span className="df-team-avatar" aria-hidden="true">
                            {member.name ? getInitials(member.name) : 'DF'}
                          </span>
                          <div>
                            <div className="df-team-name">{member.name}</div>
                            <div className="df-team-role">
                              {member.role} · {member.handle}
                            </div>
                          </div>
                        </div>
                        <div className="df-team-meta">
                          <span className={`df-presence-pill df-presence-pill--${member.status}`}>
                            {member.status}
                          </span>
                          <span className="df-team-tasks">{member.activeTasks} active tasks</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="df-empty-state">
                    <p>{emptyTeamMessage}</p>
                  </div>
                )}
              </section>
            )}

            {activeSection === 'settings' && (
              <section className="df-card" aria-labelledby="settings-heading">
                <div className="df-card-header">
                  <div>
                    <h2 id="settings-heading" className="df-card-title">
                      Workspace Profile
                    </h2>
                    <p className="df-card-subtitle">
                      Authenticated account details returned by the backend
                    </p>
                  </div>
                </div>

                {user && (user.id || user.name || user.username || user.email) ? (
                  <dl className="df-settings-grid">
                    {user.id && (
                      <div className="df-settings-item">
                        <dt>User ID</dt>
                        <dd>{user.id}</dd>
                      </div>
                    )}
                    {user.name && (
                      <div className="df-settings-item">
                        <dt>Full Name</dt>
                        <dd>{user.name}</dd>
                      </div>
                    )}
                    {user.username && (
                      <div className="df-settings-item">
                        <dt>Username</dt>
                        <dd>@{user.username}</dd>
                      </div>
                    )}
                    {user.email && (
                      <div className="df-settings-item">
                        <dt>Email Address</dt>
                        <dd>{user.email}</dd>
                      </div>
                    )}
                  </dl>
                ) : (
                  <div className="df-empty-state">
                    <p>No user profile details available.</p>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
}
