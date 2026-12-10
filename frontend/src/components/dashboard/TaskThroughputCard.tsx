import { memo } from 'react';
import { usePreferences } from '../../context/preferencesContext';
import type { WeeklyThroughputPoint } from '../../types/dashboard';
import { formatRatio } from '../../utils/formatLocale';

interface TaskThroughputCardProps {
  data: WeeklyThroughputPoint[];
}

export const TaskThroughputCard = memo(function TaskThroughputCard({
  data,
}: TaskThroughputCardProps) {
  const { language, t } = usePreferences();
  const maxVal = data.length > 0 ? Math.max(...data.map((d) => d.planned), 1) : 1;

  return (
    <section className="df-card cr-surface" aria-labelledby="throughput-heading">
      <div className="df-card-header">
        <div>
          <h2 id="throughput-heading" className="df-card-title">
            {t.throughput.heading}
          </h2>
        </div>

        <div className="df-chart-legend" aria-hidden="true">
          <span className="df-legend-item">
            <span className="df-legend-dot df-legend-dot--completed" />
            {t.throughput.completed}
          </span>
          <span className="df-legend-item">
            <span className="df-legend-dot df-legend-dot--planned" />
            {t.throughput.planned}
          </span>
        </div>
      </div>

      {data.length > 0 ? (
        <div
          className="df-throughput-chart"
          role="img"
          aria-label={t.throughput.chartLabel}
        >
          {data.map((point) => {
            const plannedHeight = Math.round((point.planned / maxVal) * 100);
            const completedHeight = Math.round((point.completed / maxVal) * 100);

            return (
              <div key={point.day} className="df-bar-col">
                <div
                  className="df-bar-track"
                  title={`${point.day}: ${formatRatio(point.completed, point.planned, language)} ${t.projects.tasksLabel}`}
                >
                  <div
                    className="df-bar-planned"
                    style={{ height: `${plannedHeight}%` }}
                  />
                  <div
                    className="df-bar-completed"
                    style={{ height: `${completedHeight}%` }}
                  />
                </div>
                <span className="df-bar-label">
                  <bdi>{point.day}</bdi>
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="df-empty-state">
          <p>{t.throughput.empty}</p>
        </div>
      )}
    </section>
  );
});
