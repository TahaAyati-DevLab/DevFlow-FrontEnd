import { useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { CheckCircle2, Sparkles, X } from 'lucide-react';
import { MainLayout } from '../../layouts/MainLayout';
import { StatCards } from '../../components/dashboard/StatCards';
import { ProjectCard } from '../../components/dashboard/ProjectCard';
import { TaskThroughputCard } from '../../components/dashboard/TaskThroughputCard';
import { UpcomingTasksCard } from '../../components/dashboard/UpcomingTasksCard';
import { RecentActivityCard } from '../../components/dashboard/RecentActivityCard';
import type {
  ActivityItem,
  DashboardSection,
  ProjectItem,
  ProjectStatus,
  TaskItem,
  TeamMemberItem,
  UserProfile,
  WeeklyThroughputPoint,
} from '../../types/dashboard';
import { getInitials, getUserProfile } from '../../utils/userSession';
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
  user?: UserProfile;
  statusMessage?: string;
}

export function DashboardPage() {
  const location = useLocation();
  const locationState = location.state as DashboardLocationState | null;
  const user = useMemo(
    () => locationState?.user ?? getUserProfile(),
    [locationState?.user]
  );

  const [activeSection, setActiveSection] = useState<DashboardSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [statusMessage, setStatusMessage] = useState<string | null>(
    () => locationState?.statusMessage?.trim() || null
  );

  const projects = EMPTY_PROJECTS;
  const tasks = EMPTY_TASKS;
  const activities = EMPTY_ACTIVITIES;
  const weeklyThroughput = EMPTY_THROUGHPUT;
  const teamMembers = EMPTY_TEAM_MEMBERS;

  useEffect(() => {
    document.title = `DevFlow — ${SECTION_TITLES[activeSection]}`;
  }, [activeSection]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const displayName = user.name?.trim() || user.email;
  const firstName = user.name?.trim()
    ? user.name.trim().split(/\s+/)[0] || displayName
    : displayName;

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
        {statusMessage && (
          <div className="df-status-banner df-status-banner--success" role="status">
            <div className="df-status-banner-body">
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
            <button
              type="button"
              className="df-status-banner-close"
              onClick={() => setStatusMessage(null)}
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
            <h2 className="df-welcome-title">Welcome, {firstName}</h2>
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
            <StatCards />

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

                  {projects.length > 0 ? (
                    <div className="df-projects-grid">
                      {projects.slice(0, 4).map((project) => (
                        <ProjectCard key={project.id} project={project} />
                      ))}
                    </div>
                  ) : (
                    <div className="df-empty-state">
                      <p>No projects available.</p>
                    </div>
                  )}
                </section>

                <TaskThroughputCard data={weeklyThroughput} />
              </div>

              <div className="df-dashboard-secondary">
                <UpcomingTasksCard tasks={tasks} />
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

            {projects.length > 0 ? (
              <div className="df-projects-grid df-projects-grid--three">
                {projects.map((project) => (
                  <ProjectCard key={project.id} project={project} />
                ))}
              </div>
            ) : (
              <div className="df-empty-state">
                <p>No projects available.</p>
              </div>
            )}
          </section>
        )}

        {activeSection === 'tasks' && (
          <div className="df-dashboard-grid">
            <div className="df-dashboard-primary">
              <UpcomingTasksCard tasks={tasks} />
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

            {teamMembers.length > 0 ? (
              <div className="df-team-list">
                {teamMembers.map((member) => (
                  <div key={member.id} className="df-team-row">
                    <div className="df-team-member-info">
                      <span className="df-team-avatar" aria-hidden="true">
                        {getInitials(member.name)}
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
                <p>No team members available.</p>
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
              <div className="df-settings-item">
                <dt>Email Address</dt>
                <dd>{user.email}</dd>
              </div>
            </dl>
          </section>
        )}
      </div>
    </MainLayout>
  );
}
