import { memo } from 'react';
import { Check } from 'lucide-react';
import { usePreferences } from '../../context/preferencesContext';
import type { TaskItem } from '../../types/dashboard';
import { toLocalizedDigits } from '../../utils/formatLocale';

interface UpcomingTasksCardProps {
  tasks: TaskItem[];
  onToggleTask?: (taskId: string) => void;
}

export const UpcomingTasksCard = memo(function UpcomingTasksCard({
  tasks,
  onToggleTask,
}: UpcomingTasksCardProps) {
  const { language, t } = usePreferences();

  return (
    <section className="df-card" aria-labelledby="upcoming-tasks-heading">
      <div className="df-card-header">
        <div>
          <h2 id="upcoming-tasks-heading" className="df-card-title">
            {t.tasksCard.heading}
          </h2>
        </div>
      </div>

      {tasks.length > 0 ? (
        <ul className="df-task-list">
          {tasks.map((task) => (
            <li key={task.id} className="df-task-row">
              <button
                type="button"
                role="checkbox"
                aria-checked={task.completed}
                className={`df-task-checkbox${task.completed ? ' df-task-checkbox--checked' : ''}`}
                onClick={() => onToggleTask?.(task.id)}
                disabled={!onToggleTask}
                aria-label={`Mark "${task.title}" as ${task.completed ? 'incomplete' : 'complete'}`}
              >
                {task.completed && <Check size={12} strokeWidth={3} aria-hidden="true" />}
              </button>

              <div className="df-task-content">
                <span
                  className={`df-task-title${task.completed ? ' df-task-title--done' : ''}`}
                >
                  <bdi>{task.title}</bdi>
                </span>
                <span className="df-task-meta">
                  <bdi>{task.project}</bdi> · <bdi>{toLocalizedDigits(task.dueLabel, language)}</bdi>
                </span>
              </div>

              <span
                className={`df-priority-dot df-priority-dot--${task.priority}`}
                title={`${task.priority} ${t.tasksCard.prioritySuffix}`}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="df-empty-state">
          <p>{t.tasksCard.empty}</p>
        </div>
      )}
    </section>
  );
});
