import { memo } from 'react';
import { FolderKanban, CheckCircle2, Clock, Zap } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import { formatNumber, formatPercent, toLocalizedDigits } from '../../utils/formatLocale';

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
  const { language, t } = usePreferences();

  const stats = [
    {
      key: 'projects',
      label: t.stats.activeProjects,
      value: totalProjects != null ? formatNumber(totalProjects, language) : '—',
      meta: undefined,
      tone: 'accent' as const,
      icon: FolderKanban,
    },
    {
      key: 'completed',
      label: t.stats.completedTasks,
      value: completedTasks != null ? formatNumber(completedTasks, language) : '—',
      meta: completionRate != null ? formatPercent(completionRate, language) : undefined,
      tone: 'accent' as const,
      icon: CheckCircle2,
    },
    {
      key: 'progress',
      label: t.stats.inProgress,
      value: inProgressCount != null ? formatNumber(inProgressCount, language) : '—',
      meta: undefined,
      tone: 'warning' as const,
      icon: Clock,
    },
    {
      key: 'velocity',
      label: t.stats.teamVelocity,
      value: teamVelocity != null ? toLocalizedDigits(teamVelocity, language) : '—',
      meta: undefined,
      tone: 'accent' as const,
      icon: Zap,
    },
  ];

  return (
    <section className="df-stats-grid" aria-label={t.stats.sectionLabel}>
      {stats.map(({ key, label, value, meta, tone, icon: Icon }) => (
        <article key={key} className="df-stat-card">
          <div className="df-stat-top">
            <span className="df-stat-label">{label}</span>
            <span className={`df-stat-icon df-stat-icon--${tone}`} aria-hidden="true">
              <Icon size={16} />
            </span>
          </div>
          <div className="df-stat-bottom">
            <div className="df-stat-value">
              <bdi>{value}</bdi>
            </div>
            {meta && <div className="df-stat-meta">{meta}</div>}
          </div>
        </article>
      ))}
    </section>
  );
});
