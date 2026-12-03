export type DashboardSection = 'overview' | 'projects' | 'tasks' | 'team' | 'settings';

export type ProjectStatus = 'on-track' | 'in-review' | 'at-risk';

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

export interface DashboardData {
  message?: string;
  user?: UserProfile;
  stats?: DashboardStats;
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

export interface TaskItem {
  id: string;
  title: string;
  project: string;
  priority: 'high' | 'medium' | 'low';
  dueLabel: string;
  completed: boolean;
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
