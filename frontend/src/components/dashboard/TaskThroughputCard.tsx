import { memo } from 'react';
import type { WeeklyThroughputPoint } from '../../types/dashboard';

interface TaskThroughputCardProps {
  data: WeeklyThroughputPoint[];
}

export const TaskThroughputCard = memo(function TaskThroughputCard({
  data,
}: TaskThroughputCardProps) {
  const maxVal = data.length > 0 ? Math.max(...data.map((d) => d.planned), 1) : 1;

  return (
    <section className="df-card" aria-labelledby="throughput-heading">
      <div className="df-card-header">
        <div>
          <h2 id="throughput-heading" className="df-card-title">
            Task Statistics
          </h2>
        </div>

        <div className="df-chart-legend" aria-hidden="true">
          <span className="df-legend-item">
            <span className="df-legend-dot df-legend-dot--completed" />
            Completed
          </span>
          <span className="df-legend-item">
            <span className="df-legend-dot df-legend-dot--planned" />
            Planned
          </span>
        </div>
      </div>

      {data.length > 0 ? (
        <div className="df-throughput-chart" role="img" aria-label="Weekly task completion chart">
          {data.map((point) => {
            const plannedHeight = Math.round((point.planned / maxVal) * 100);
            const completedHeight = Math.round((point.completed / maxVal) * 100);

            return (
              <div key={point.day} className="df-bar-col">
                <div className="df-bar-track" title={`${point.day}: ${point.completed}/${point.planned} tasks`}>
                  <div
                    className="df-bar-planned"
                    style={{ height: `${plannedHeight}%` }}
                  />
                  <div
                    className="df-bar-completed"
                    style={{ height: `${completedHeight}%` }}
                  />
                </div>
                <span className="df-bar-label">{point.day}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="df-empty-state">
          <p>No task statistics available.</p>
        </div>
      )}
    </section>
  );
});
