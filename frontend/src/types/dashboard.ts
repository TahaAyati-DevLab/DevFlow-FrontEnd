export type DashboardSection =
  | 'overview'
  | 'projects'
  | 'categories'
  | 'tasks'
  | 'team'
  | 'settings';

export type ProjectStatus = 'on-track' | 'in-review' | 'at-risk';

export interface CategoryItem {
  id: string;
  title: string;
}

export interface UserProfile {
  id?: string;
  name?: string;
  username?: string;
  email?: string;
}

export interface DashboardStats {
  totalProjects?: number | null;
  completedTasks?: number | null;
  inProgressCount?: number | null;
  completionRate?: number | null;
  teamVelocity?: string | null;
}

export interface WeatherSummary {
  summary?: string;
  temperature?: string;
}

export interface DashboardData {
  message?: string;
  user?: UserProfile;
  location?: string;
  weather?: WeatherSummary;
  stats?: DashboardStats;
  categories: CategoryItem[];
  projects: ProjectItem[];
  tasks: TaskItem[];
  activities: ActivityItem[];
  weeklyThroughput: WeeklyThroughputPoint[];
  teamMembers: TeamMemberItem[];
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  category: string;
  status: ProjectStatus;
  completedTasks: number;
  totalTasks: number;
  members: string[];
  updatedAt: string;
  branch: string;
}

export interface TaskChecklistDisplayItem {
  id?: string;
  _id?: string;
  title?: string;
  text?: string;
  label?: string;
  completed?: boolean;
  isCompleted?: boolean;
  done?: boolean;
}

export interface TaskItem {
  id: string;
  _id?: string;
  title: string;
  description?: string;
  checklist?: Array<string | TaskChecklistDisplayItem>;
  project?: string;
  priority?: 'high' | 'medium' | 'low';
  dueLabel?: string;
  completed?: boolean;
  isCompleted?: boolean;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ActivityItem {
  id: string;
  actor: string;
  actorInitials: string;
  action: string;
  target: string;
  project: string;
  timestamp: string;
  type: 'merge' | 'task' | 'deploy' | 'create';
}

export interface WeeklyThroughputPoint {
  day: string;
  completed: number;
  planned: number;
}

export interface TeamMemberItem {
  id: string;
  name: string;
  handle: string;
  role: string;
  status: 'online' | 'focus' | 'offline';
  activeTasks: number;
}
