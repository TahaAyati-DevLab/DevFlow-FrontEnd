import { memo } from 'react';
import { GitMerge, Rocket, CheckCircle2, FolderPlus } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import type { ActivityItem } from '../../types/dashboard';
import { toLocalizedDigits } from '../../utils/formatLocale';

interface RecentActivityCardProps {
  activities: ActivityItem[];
}

const ACTIVITY_ICONS = {
  merge: GitMerge,
  deploy: Rocket,
  task: CheckCircle2,
  create: FolderPlus,
};

export const RecentActivityCard = memo(function RecentActivityCard({
  activities,
}: RecentActivityCardProps) {
  const { language, t } = usePreferences();

  return (
    <section className="df-card cr-surface" aria-labelledby="recent-activity-heading">
      <div className="df-card-header">
        <div>
          <h2 id="recent-activity-heading" className="df-card-title">
            {t.activity.heading}
          </h2>
          <p className="df-card-subtitle">{t.activity.subtitle}</p>
        </div>
      </div>

      {activities.length > 0 ? (
        <ul className="df-activity-list">
          {activities.map((item) => {
            const Icon = ACTIVITY_ICONS[item.type] ?? CheckCircle2;
            return (
              <li key={item.id} className="df-activity-item">
                <span
                  className={`df-activity-icon cr-facet-badge${
                    item.type === 'create' ? ' cr-facet-badge--warning' : ''
                  } df-activity-icon--${item.type}`}
                  aria-hidden="true"
                >
                  <Icon size={14} />
                </span>

                <div className="df-activity-body">
                  <p className="df-activity-text">
                    <strong>
                      <bdi>{item.actor}</bdi>
                    </strong>{' '}
                    <bdi>{item.action}</bdi>{' '}
                    <span className="df-activity-target">
                      <bdi>{item.target}</bdi>
                    </span>
                  </p>
                  <span className="df-activity-meta">
                    <bdi>{item.project}</bdi> · <bdi>{toLocalizedDigits(item.timestamp, language)}</bdi>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="df-empty-state">
          <p>{t.activity.empty}</p>
        </div>
      )}
    </section>
  );
});
