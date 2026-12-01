import { memo } from 'react';
import { FolderKanban, CheckCircle2, Clock, Zap } from 'lucide-react';

interface StatCardsProps {
  totalProjects?: number | null;
  completedTasks?: number | null;
  inProgressCount?: number | null;
  completionRate?: number | null;
  teamVelocity?: string | null;
}

export const StatCards = memo(function StatCards({
  totalProjects,
  completedTasks,
  inProgressCount,
  completionRate,
  teamVelocity,
}: StatCardsProps) {
  const stats = [
    {
      label: 'Active Projects',
      value: totalProjects != null ? String(totalProjects) : '—',
      meta: undefined,
      tone: 'accent' as const,
      icon: FolderKanban,
    },
    {
      label: 'Completed Tasks',
      value: completedTasks != null ? String(completedTasks) : '—',
      meta: completionRate != null ? `${completionRate}%` : undefined,
      tone: 'success' as const,
      icon: CheckCircle2,
    },
    {
      label: 'In Progress',
      value: inProgressCount != null ? String(inProgressCount) : '—',
      meta: undefined,
      tone: 'warning' as const,
      icon: Clock,
    },
    {
      label: 'Team Velocity',
      value: teamVelocity ?? '—',
      meta: undefined,
      tone: 'accent' as const,
      icon: Zap,
    },
  ];

  return (
    <section className="df-stats-grid" aria-label="Workspace statistics">
      {stats.map(({ label, value, meta, tone, icon: Icon }) => (
        <article key={label} className="df-stat-card">
          <div className="df-stat-top">
            <span className="df-stat-label">{label}</span>
            <span className={`df-stat-icon df-stat-icon--${tone}`} aria-hidden="true">
              <Icon size={16} />
            </span>
          </div>
          <div className="df-stat-value">{value}</div>
          {meta && <div className="df-stat-meta">{meta}</div>}
        </article>
      ))}
    </section>
  );
});
