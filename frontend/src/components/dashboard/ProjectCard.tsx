import { memo } from 'react';
import { GitBranch, Clock } from 'lucide-react';
import type { ProjectItem, ProjectStatus } from '../../types/dashboard';

interface ProjectCardProps {
  project: ProjectItem;
}

const STATUS_LABELS: Record<ProjectStatus, string> = {
  'on-track': 'On Track',
  'in-review': 'In Review',
  'at-risk': 'At Risk',
};

export const ProjectCard = memo(function ProjectCard({ project }: ProjectCardProps) {
  const members = Array.isArray(project.members) ? project.members : [];
  const progress =
    project.totalTasks > 0
      ? Math.round((project.completedTasks / project.totalTasks) * 100)
      : 0;
  const statusLabel = STATUS_LABELS[project.status] ?? project.status;

  return (
    <article className="df-project-card">
      <div className="df-project-card-header">
        <span className="df-project-category">{project.category}</span>
        <span className={`df-status-pill df-status-pill--${project.status}`}>
          {statusLabel}
        </span>
      </div>

      <div className="df-project-card-body">
        <h3 className="df-project-title">{project.name}</h3>
        <p className="df-project-desc">{project.description}</p>
      </div>

      <div className="df-project-progress">
        <div className="df-project-progress-meta">
          <span>
            {project.completedTasks}/{project.totalTasks} tasks
          </span>
          <span className="df-project-progress-pct">{progress}%</span>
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
        <div className="df-avatar-stack" aria-label="Assigned members">
          {members.map((initials, index) => (
            <span key={`${initials}-${index}`} className="df-avatar-chip">
              {initials}
            </span>
          ))}
        </div>

        <div className="df-project-meta-right">
          <span className="df-project-branch" title={project.branch}>
            <GitBranch size={12} aria-hidden="true" />
            <span>{project.branch}</span>
          </span>
          <span className="df-project-updated">
            <Clock size={12} aria-hidden="true" />
            <span>{project.updatedAt}</span>
          </span>
        </div>
      </div>
    </article>
  );
});
