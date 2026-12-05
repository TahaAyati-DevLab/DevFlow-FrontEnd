import type {
  ActivityItem,
  CategoryItem,
  DashboardData,
  DashboardStats,
  ProjectItem,
  TaskItem,
  TeamMemberItem,
  UserProfile,
  WeatherSummary,
  WeeklyThroughputPoint,
} from '../types/dashboard';
import { apiClient } from './apiClient';

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readId(value: unknown): string | undefined {
  if (typeof value === 'string') return readString(value);
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return undefined;
}

function readNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function readStringOrNumberAsString(value: unknown): string | undefined {
  if (typeof value === 'string') return readString(value);
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return undefined;
}

function readRecordArray<T>(value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord) as unknown as T[];
}

function hasDirectDashboardKeys(record: UnknownRecord): boolean {
  return (
    'user' in record ||
    'categories' in record ||
    'projects' in record ||
    'tasks' in record ||
    'stats' in record ||
    'activities' in record ||
    'weeklyThroughput' in record ||
    'teamMembers' in record
  );
}

function unwrapDashboardPayload(raw: UnknownRecord): UnknownRecord {
  if (!hasDirectDashboardKeys(raw)) {
    if (isRecord(raw.data)) return raw.data;
    if (isRecord(raw.dashboard)) return raw.dashboard;
  }
  return raw;
}

function extractUserProfile(source: UnknownRecord): UserProfile | undefined {
  const candidate = isRecord(source.user)
    ? source.user
    : isRecord(source.profile)
      ? source.profile
      : typeof source.email === 'string' || typeof source.username === 'string'
        ? source
        : undefined;

  if (!candidate) return undefined;

  const id = readId(candidate.id ?? candidate._id);
  const name = readString(candidate.name ?? candidate.fullName);
  const username = readString(candidate.username);
  const email = readString(candidate.email);

  if (!id && !name && !username && !email) return undefined;

  return {
    ...(id ? { id } : {}),
    ...(name ? { name } : {}),
    ...(username ? { username } : {}),
    ...(email ? { email } : {}),
  };
}

function extractStats(source: UnknownRecord): DashboardStats {
  const statsSource = isRecord(source.stats)
    ? source.stats
    : isRecord(source.summary)
      ? source.summary
      : isRecord(source.metrics)
        ? source.metrics
        : source;

  return {
    totalProjects: readNumber(statsSource.totalProjects ?? statsSource.activeProjects),
    completedTasks: readNumber(statsSource.completedTasks),
    inProgressCount: readNumber(statsSource.inProgressCount ?? statsSource.inProgressTasks),
    completionRate: readNumber(statsSource.completionRate),
    teamVelocity: readStringOrNumberAsString(statsSource.teamVelocity ?? statsSource.velocity),
  };
}

function extractWeather(source: UnknownRecord): WeatherSummary | undefined {
  if (!isRecord(source.weather)) return undefined;
  const summary = readString(source.weather.summary ?? source.weather.condition);
  const temperature = readStringOrNumberAsString(
    source.weather.temperature ?? source.weather.temp
  );
  if (!summary && !temperature) return undefined;
  return {
    ...(summary ? { summary } : {}),
    ...(temperature ? { temperature } : {}),
  };
}

/**
 * Normalizes a backend dashboard payload into DashboardData without fabricating user data.
 */
export function parseDashboardResponse(raw: unknown): DashboardData {
  if (!isRecord(raw)) {
    throw new Error('Invalid dashboard response returned by the server.');
  }

  if (raw.success === false) {
    throw new Error(readString(raw.message) || 'Failed to load dashboard data.');
  }

  const source = unwrapDashboardPayload(raw);
  const message = readString(source.message) ?? readString(raw.message);
  const location = readString(source.location);
  const weather = extractWeather(source);

  return {
    ...(message ? { message } : {}),
    user: extractUserProfile(source),
    ...(location ? { location } : {}),
    ...(weather ? { weather } : {}),
    stats: extractStats(source),
    categories: readRecordArray<CategoryItem>(source.categories),
    projects: readRecordArray<ProjectItem>(source.projects),
    tasks: readRecordArray<TaskItem>(source.tasks ?? source.upcomingTasks),
    activities: readRecordArray<ActivityItem>(
      source.activities ?? source.recentActivity ?? source.recentActivities
    ),
    weeklyThroughput: readRecordArray<WeeklyThroughputPoint>(
      source.weeklyThroughput ?? source.throughput ?? source.taskStatistics
    ),
    teamMembers: readRecordArray<TeamMemberItem>(source.teamMembers ?? source.team),
  };
}

/**
 * Retrieves dashboard data via GET /api/dashboard with browser cookies included automatically.
 */
export async function getDashboardData(signal?: AbortSignal): Promise<DashboardData> {
  const response = await apiClient.get<unknown>('/dashboard', {
    withCredentials: true,
    ...(signal ? { signal } : {}),
  });

  return parseDashboardResponse(response.data);
}
