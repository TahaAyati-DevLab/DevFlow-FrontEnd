import { memo } from 'react';
import { Check } from 'lucide-react';
import type { TaskItem } from '../../types/dashboard';

interface UpcomingTasksCardProps {
  tasks: TaskItem[];
  onToggleTask?: (taskId: string) => void;
}

export const UpcomingTasksCard = memo(function UpcomingTasksCard({
  tasks,
  onToggleTask,
}: UpcomingTasksCardProps) {
  return (
    <section className="df-card" aria-labelledby="upcoming-tasks-heading">
      <div className="df-card-header">
        <div>
          <h2 id="upcoming-tasks-heading" className="df-card-title">
            My Tasks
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
                  {task.title}
                </span>
                <span className="df-task-meta">
                  {task.project} · {task.dueLabel}
                </span>
              </div>

              <span className={`df-priority-dot df-priority-dot--${task.priority}`} title={`${task.priority} priority`} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="df-empty-state">
          <p>No tasks available.</p>
        </div>
      )}
    </section>
  );
});
