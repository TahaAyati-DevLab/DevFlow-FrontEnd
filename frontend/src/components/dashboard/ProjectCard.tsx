import { memo } from 'react';
import { GitBranch, Clock } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import type { ProjectItem, ProjectStatus } from '../../types/dashboard';
import { formatPercent, formatRatio, toLocalizedDigits } from '../../utils/formatLocale';

interface ProjectCardProps {
  project: ProjectItem;
}

export const ProjectCard = memo(function ProjectCard({ project }: ProjectCardProps) {
  const { language, t } = usePreferences();

  const statusLabels: Record<ProjectStatus, string> = {
    'on-track': t.projects.statusOnTrack,
    'in-review': t.projects.statusInReview,
    'at-risk': t.projects.statusAtRisk,
  };

  const members = Array.isArray(project.members) ? project.members : [];
  const progress =
    project.totalTasks > 0
      ? Math.round((project.completedTasks / project.totalTasks) * 100)
      : 0;
  const statusLabel = statusLabels[project.status] ?? project.status;

  return (
    <article className="df-project-card cr-surface cr-surface-interactive">
      <div className="df-project-card-header">
        <span className="df-project-category">
          <bdi>{project.category}</bdi>
        </span>
        <span className={`df-status-pill df-status-pill--${project.status}`}>
          <span className="df-status-diamond" aria-hidden="true" />
          <span>{statusLabel}</span>
        </span>
      </div>

      <div className="df-project-card-body">
        <h3 className="df-project-title">
          <bdi>{project.name}</bdi>
        </h3>
        <p className="df-project-desc">
          <bdi>{project.description}</bdi>
        </p>
      </div>

      <div className="df-project-progress">
        <div className="df-project-progress-meta">
          <span>
            {formatRatio(project.completedTasks, project.totalTasks, language)}{' '}
            {t.projects.tasksLabel}
          </span>
          <span className="df-project-progress-pct">
            {formatPercent(progress, language)}
          </span>
        </div>
        <div
          className="df-progress-track"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${project.name} completion`}
        >
          <div
            className={`df-progress-fill df-progress-fill--${project.status}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="df-project-card-footer">
        <div className="df-avatar-stack" aria-label={t.projects.assignedMembers}>
          {members.map((initials, index) => (
            <span key={`${initials}-${index}`} className="df-avatar-chip" dir="ltr">
              {initials}
            </span>
          ))}
        </div>

        <div className="df-project-meta-right">
          <span className="df-project-branch" title={project.branch} dir="ltr">
            <GitBranch size={12} aria-hidden="true" />
            <span>{project.branch}</span>
          </span>
          <span className="df-project-updated">
            <Clock size={12} aria-hidden="true" />
            <span>{toLocalizedDigits(project.updatedAt, language)}</span>
          </span>
        </div>
      </div>
    </article>
  );
});
