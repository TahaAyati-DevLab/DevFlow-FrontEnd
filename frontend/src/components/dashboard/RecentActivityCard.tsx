import { memo } from 'react';
import { GitMerge, Rocket, CheckCircle2, FolderPlus } from 'lucide-react';
import type { ActivityItem } from '../../types/dashboard';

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
  return (
    <section className="df-card" aria-labelledby="recent-activity-heading">
      <div className="df-card-header">
        <div>
          <h2 id="recent-activity-heading" className="df-card-title">
            Recent Activity
          </h2>
          <p className="df-card-subtitle">Latest updates across your team</p>
        </div>
      </div>

      {activities.length > 0 ? (
        <ul className="df-activity-list">
          {activities.map((item) => {
            const Icon = ACTIVITY_ICONS[item.type] ?? CheckCircle2;
            return (
              <li key={item.id} className="df-activity-item">
                <span className={`df-activity-icon df-activity-icon--${item.type}`} aria-hidden="true">
                  <Icon size={14} />
                </span>

                <div className="df-activity-body">
                  <p className="df-activity-text">
                    <strong>{item.actor}</strong> {item.action}{' '}
                    <span className="df-activity-target">{item.target}</span>
                  </p>
                  <span className="df-activity-meta">
                    {item.project} · {item.timestamp}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="df-empty-state">
          <p>No recent activity.</p>
        </div>
      )}
    </section>
  );
});
