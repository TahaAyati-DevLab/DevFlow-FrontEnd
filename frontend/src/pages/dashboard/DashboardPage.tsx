import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import { MainLayout } from '../../layouts/MainLayout';
import { WelcomeOverviewCard } from '../../components/dashboard/WelcomeOverviewCard';
import { StatCards } from '../../components/dashboard/StatCards';
import { CategoriesSection } from '../../components/dashboard/CategoriesSection';
import { CreateCategoryModal } from '../../components/dashboard/CreateCategoryModal';
import { CreateProjectModal } from '../../components/dashboard/CreateProjectModal';
import {
  CreateTaskModal,
  type EditTaskFormPayload,
} from '../../components/dashboard/CreateTaskModal';
import { DeleteTaskModal } from '../../components/dashboard/DeleteTaskModal';
import { EditCategoryModal } from '../../components/dashboard/EditCategoryModal';
import { EditTaskModal } from '../../components/dashboard/EditTaskModal';
import { DeleteCategoryModal } from '../../components/dashboard/DeleteCategoryModal';
import { SettingsSection } from '../../components/dashboard/SettingsSection';
import { ProjectCard } from '../../components/dashboard/ProjectCard';
import { TaskThroughputCard } from '../../components/dashboard/TaskThroughputCard';
import { UpcomingTasksCard } from '../../components/dashboard/UpcomingTasksCard';
import { RecentActivityCard } from '../../components/dashboard/RecentActivityCard';
import { usePreferences } from '../../context/preferencesContext';
import type {
  ActivityItem,
  CategoryItem,
  DashboardData,
  DashboardSection,
  ProjectItem,
  ProjectStatus,
  TaskItem,
  TeamMemberItem,
  WeeklyThroughputPoint,
} from '../../types/dashboard';
import { parseBackendError } from '../../services/apiClient';
import {
  createCategory,
  getCategories,
  getCategoryIdentifier,
  getCategoryTitle,
  removeCategory,
  resolveCategoryErrorMessage,
  updateCategory,
} from '../../services/categoryService';
import { getDashboardData } from '../../services/dashboardService';
import {
  applyChecklistStatusUpdate,
  applyTaskStatusUpdate,
  applyTaskUpdate,
  createTask,
  deleteTask,
  getChecklistItemIdentifier,
  getChecklistItemUpdateKey,
  getTaskIdentifier,
  getTasks,
  isChecklistItemCompleted,
  isTaskCompleted,
  removeTaskFromList,
  resolveTaskErrorMessage,
  setChecklistItemCompleted,
  setTaskCompleted,
  updateChecklistItemStatus,
  updateTask,
  updateTaskStatus,
  type CreateTaskPayload,
  type ToggleChecklistStatusOutcome,
} from '../../services/taskService';
import {
  LOGIN_WELCOME_DURATION_MS,
  clearTransientLoginMessage,
  readTransientLoginMessage,
  startTransientLoginCountdown,
  type TransientAuthNotice,
} from '../../utils/transientAuthNotice';
import { getInitials } from '../../utils/userDisplay';
import { formatNumber } from '../../utils/formatLocale';
import { getTaskDisplayId, getTaskDisplayTitle } from '../../utils/taskDisplay';
import '../../styles/dashboard.css';

const EMPTY_CATEGORIES: CategoryItem[] = [];
const EMPTY_PROJECTS: ProjectItem[] = [];
const EMPTY_TASKS: TaskItem[] = [];
const EMPTY_ACTIVITIES: ActivityItem[] = [];
const EMPTY_THROUGHPUT: WeeklyThroughputPoint[] = [];
const EMPTY_TEAM_MEMBERS: TeamMemberItem[] = [];

interface ActionNotice {
  id: number;
  tone: 'info' | 'success' | 'error';
  message: string;
}

export function DashboardPage() {
  const { language, t } = usePreferences();

  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [activeSection, setActiveSection] = useState<DashboardSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [welcomeNotice, setWelcomeNotice] = useState<TransientAuthNotice | null>(() =>
    readTransientLoginMessage()
  );

  const [tasks, setTasks] = useState<TaskItem[]>(EMPTY_TASKS);
  const [isTasksLoading, setIsTasksLoading] = useState(true);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [tasksReloadNonce, setTasksReloadNonce] = useState(0);
  const [updatingTaskIds, setUpdatingTaskIds] = useState<Set<string>>(() => new Set());
  const [updatingChecklistItemKeys, setUpdatingChecklistItemKeys] = useState<
    Set<string>
  >(() => new Set());
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [taskPendingEdit, setTaskPendingEdit] = useState<TaskItem | null>(null);
  const [taskPendingDelete, setTaskPendingDelete] = useState<TaskItem | null>(
    null
  );
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>(EMPTY_CATEGORIES);
  const [isCategoriesLoading, setIsCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [categoriesReloadNonce, setCategoriesReloadNonce] = useState(0);
  const [isCreateCategoryOpen, setIsCreateCategoryOpen] = useState(false);
  const [categoryPendingEdit, setCategoryPendingEdit] = useState<CategoryItem | null>(
    null
  );
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryPendingDelete, setCategoryPendingDelete] = useState<CategoryItem | null>(
    null
  );
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<ActionNotice | null>(null);
  const noticeCounterRef = useRef(0);
  const createTaskAbortRef = useRef<AbortController | null>(null);
  const updateTaskAbortRef = useRef<AbortController | null>(null);
  const deleteTaskAbortRef = useRef<AbortController | null>(null);
  const taskStatusAbortRefs = useRef<Map<string, AbortController>>(new Map());
  const checklistStatusAbortRefs = useRef<
    Map<string, { taskId: string; controller: AbortController }>
  >(new Map());
  const createCategoryAbortRef = useRef<AbortController | null>(null);
  const updateCategoryAbortRef = useRef<AbortController | null>(null);
  const deleteCategoryAbortRef = useRef<AbortController | null>(null);
  const isCreatingTaskRef = useRef(false);
  const isUpdatingTaskRef = useRef(false);
  const isDeletingTaskRef = useRef(false);
  const pendingTaskStatusIdsRef = useRef<Set<string>>(new Set());
  const pendingChecklistStatusKeysRef = useRef<Set<string>>(new Set());
  const isUpdatingCategoryRef = useRef(false);
  const isDeletingCategoryRef = useRef(false);
  const latestTasksRequestIdRef = useRef(0);
  const latestCategoriesRequestIdRef = useRef(0);
  const taskErrorMessagesRef = useRef({
    serverError: t.states.errorServer,
    networkError: t.tasksCard.networkError,
    fallbackError: t.tasksCard.errorFallback,
  });
  const categoryErrorMessagesRef = useRef({
    serverError: t.states.errorServer,
    networkError: t.categories.networkError,
    fallbackError: t.categories.errorFallback,
  });

  useEffect(() => {
    taskErrorMessagesRef.current = {
      serverError: t.states.errorServer,
      networkError: t.tasksCard.networkError,
      fallbackError: t.tasksCard.errorFallback,
    };
  }, [
    t.states.errorServer,
    t.tasksCard.errorFallback,
    t.tasksCard.networkError,
  ]);

  useEffect(() => {
    categoryErrorMessagesRef.current = {
      serverError: t.states.errorServer,
      networkError: t.categories.networkError,
      fallbackError: t.categories.errorFallback,
    };
  }, [
    t.categories.errorFallback,
    t.categories.networkError,
    t.states.errorServer,
  ]);

  const isDashboardReady = !isLoading && !errorMessage && Boolean(dashboardData);

  const sectionTitles: Record<DashboardSection, string> = useMemo(
    () => ({
      overview: t.nav.dashboard,
      projects: t.nav.projects,
      categories: t.nav.categories,
      tasks: t.nav.tasks,
      team: t.nav.team,
      settings: t.nav.settings,
    }),
    [t.nav]
  );

  useEffect(() => {
    document.title = `DevFlow — ${sectionTitles[activeSection]}`;
  }, [activeSection, sectionTitles]);

  useEffect(() => {
    if (!isDashboardReady || !welcomeNotice) return;

    const noticeId = welcomeNotice.id;
    const remainingMs = startTransientLoginCountdown(noticeId);
    const timer = window.setTimeout(() => {
      clearTransientLoginMessage(noticeId);
      setWelcomeNotice((prev) => (prev?.id === noticeId ? null : prev));
    }, remainingMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [isDashboardReady, welcomeNotice]);

  useEffect(() => {
    if (!actionNotice) return;

    const noticeId = actionNotice.id;
    const timer = window.setTimeout(() => {
      setActionNotice((prev) => (prev?.id === noticeId ? null : prev));
    }, LOGIN_WELCOME_DURATION_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [actionNotice]);

  useEffect(() => {
    const controller = new AbortController();

    getDashboardData(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setDashboardData(data);
        setErrorMessage(null);
      })
      .catch((error: unknown) => {
        if (axios.isCancel(error) || controller.signal.aborted) return;

        setDashboardData(null);
        const parsed = parseBackendError(error);
        if (parsed.hasServerMessage && parsed.message) {
          setErrorMessage(parsed.message);
        } else if (parsed.statusCode && parsed.statusCode >= 500) {
          setErrorMessage(t.states.errorServer);
        } else {
          setErrorMessage(parsed.message || t.states.errorDefault);
        }
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setIsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [reloadNonce, t.states.errorDefault, t.states.errorServer]);

  const applyTasksLoaded = useCallback(
    (freshTasks: TaskItem[], requestId: number, signal: AbortSignal) => {
      if (signal.aborted || requestId !== latestTasksRequestIdRef.current) {
        return;
      }
      setTasks(freshTasks);
      setTasksError(null);
      setIsTasksLoading(false);
    },
    []
  );

  const applyTasksFailed = useCallback(
    (error: unknown, requestId: number, signal: AbortSignal) => {
      if (
        axios.isCancel(error) ||
        signal.aborted ||
        requestId !== latestTasksRequestIdRef.current
      ) {
        return;
      }
      setTasks(EMPTY_TASKS);
      setTasksError(
        resolveTaskErrorMessage(error, taskErrorMessagesRef.current)
      );
      setIsTasksLoading(false);
    },
    []
  );

  const syncTasksFromBackend = useCallback(
    async (signal: AbortSignal) => {
      const refreshRequestId = ++latestTasksRequestIdRef.current;

      try {
        const freshTasks = await getTasks(signal);
        applyTasksLoaded(freshTasks, refreshRequestId, signal);
      } catch (refreshError: unknown) {
        applyTasksFailed(refreshError, refreshRequestId, signal);
      }
    },
    [applyTasksFailed, applyTasksLoaded]
  );

  useEffect(() => {
    const controller = new AbortController();
    const requestId = ++latestTasksRequestIdRef.current;

    getTasks(controller.signal)
      .then((items) => {
        applyTasksLoaded(items, requestId, controller.signal);
      })
      .catch((error: unknown) => {
        applyTasksFailed(error, requestId, controller.signal);
      });

    return () => {
      controller.abort();
    };
  }, [applyTasksFailed, applyTasksLoaded, tasksReloadNonce]);

  useEffect(() => {
    const controller = new AbortController();
    const requestId = ++latestCategoriesRequestIdRef.current;

    getCategories(controller.signal)
      .then((items) => {
        if (
          controller.signal.aborted ||
          requestId !== latestCategoriesRequestIdRef.current
        ) {
          return;
        }
        setCategories(items);
        setCategoriesError(null);
      })
      .catch((error: unknown) => {
        if (
          axios.isCancel(error) ||
          controller.signal.aborted ||
          requestId !== latestCategoriesRequestIdRef.current
        ) {
          return;
        }
        setCategories(EMPTY_CATEGORIES);
        setCategoriesError(
          resolveCategoryErrorMessage(error, categoryErrorMessagesRef.current)
        );
      })
      .finally(() => {
        if (
          controller.signal.aborted ||
          requestId !== latestCategoriesRequestIdRef.current
        ) {
          return;
        }
        setIsCategoriesLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [categoriesReloadNonce]);

  useEffect(() => {
    const taskStatusAborts = taskStatusAbortRefs.current;
    const pendingTaskIds = pendingTaskStatusIdsRef.current;
    const checklistStatusAborts = checklistStatusAbortRefs.current;
    const pendingChecklistKeys = pendingChecklistStatusKeysRef.current;

    return () => {
      createTaskAbortRef.current?.abort();
      updateTaskAbortRef.current?.abort();
      deleteTaskAbortRef.current?.abort();
      for (const controller of taskStatusAborts.values()) {
        controller.abort();
      }
      taskStatusAborts.clear();
      pendingTaskIds.clear();
      for (const entry of checklistStatusAborts.values()) {
        entry.controller.abort();
      }
      checklistStatusAborts.clear();
      pendingChecklistKeys.clear();
      createCategoryAbortRef.current?.abort();
      updateCategoryAbortRef.current?.abort();
      deleteCategoryAbortRef.current?.abort();
    };
  }, []);

  const showTransientActionNotice = useCallback(
    (message: string, tone: ActionNotice['tone'] = 'info') => {
      noticeCounterRef.current += 1;
      clearTransientLoginMessage();
      setWelcomeNotice(null);
      setActionNotice({
        id: noticeCounterRef.current,
        tone,
        message,
      });
    },
    []
  );

  const abortPendingChecklistStatusForTask = useCallback((taskId: string) => {
    const keysToRemove: string[] = [];
    for (const [key, entry] of checklistStatusAbortRefs.current.entries()) {
      if (entry.taskId === taskId) {
        entry.controller.abort();
        keysToRemove.push(key);
      }
    }
    if (keysToRemove.length === 0) return;

    for (const key of keysToRemove) {
      checklistStatusAbortRefs.current.delete(key);
      pendingChecklistStatusKeysRef.current.delete(key);
    }
    setUpdatingChecklistItemKeys((prev) => {
      let changed = false;
      const next = new Set(prev);
      for (const key of keysToRemove) {
        if (next.delete(key)) {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const abortPendingTaskStatusUpdates = useCallback(() => {
    for (const controller of taskStatusAbortRefs.current.values()) {
      controller.abort();
    }
    taskStatusAbortRefs.current.clear();
    pendingTaskStatusIdsRef.current.clear();
    setUpdatingTaskIds(new Set());

    for (const entry of checklistStatusAbortRefs.current.values()) {
      entry.controller.abort();
    }
    checklistStatusAbortRefs.current.clear();
    pendingChecklistStatusKeysRef.current.clear();
    setUpdatingChecklistItemKeys(new Set());
  }, []);

  const handleRetry = useCallback(() => {
    abortPendingTaskStatusUpdates();
    setIsLoading(true);
    setErrorMessage(null);
    setReloadNonce((prev) => prev + 1);
    setIsTasksLoading(true);
    setTasksError(null);
    setTasksReloadNonce((prev) => prev + 1);
    setIsCategoriesLoading(true);
    setCategoriesError(null);
    setCategoriesReloadNonce((prev) => prev + 1);
  }, [abortPendingTaskStatusUpdates]);

  const handleRetryTasks = useCallback(() => {
    abortPendingTaskStatusUpdates();
    setIsTasksLoading(true);
    setTasksError(null);
    setTasksReloadNonce((prev) => prev + 1);
  }, [abortPendingTaskStatusUpdates]);

  const handleRetryCategories = useCallback(() => {
    setIsCategoriesLoading(true);
    setCategoriesError(null);
    setCategoriesReloadNonce((prev) => prev + 1);
  }, []);

  const handleOpenCreateCategory = useCallback(() => {
    setIsCreateCategoryOpen(true);
  }, []);

  const handleCloseCreateCategory = useCallback(() => {
    setIsCreateCategoryOpen(false);
  }, []);

  const handleRequestEditCategory = useCallback((category: CategoryItem) => {
    if (isUpdatingCategoryRef.current || isDeletingCategoryRef.current) return;
    setCategoryPendingEdit(category);
  }, []);

  const handleCloseEditCategory = useCallback(() => {
    if (isUpdatingCategoryRef.current) return;
    setCategoryPendingEdit(null);
  }, []);

  const handleRequestDeleteCategory = useCallback((category: CategoryItem) => {
    if (isDeletingCategoryRef.current || isUpdatingCategoryRef.current) return;
    setCategoryPendingDelete(category);
  }, []);

  const handleCloseDeleteCategory = useCallback(() => {
    if (isDeletingCategoryRef.current) return;
    setCategoryPendingDelete(null);
  }, []);

  const handleOpenCreateProject = useCallback(() => {
    setIsCreateProjectOpen(true);
  }, []);

  const handleCloseCreateProject = useCallback(() => {
    setIsCreateProjectOpen(false);
  }, []);

  const handleOpenCreateTask = useCallback(() => {
    setIsCreateTaskOpen(true);
  }, []);

  const handleCloseCreateTask = useCallback(() => {
    if (isCreatingTaskRef.current) return;
    setIsCreateTaskOpen(false);
  }, []);

  const handleRequestEditTask = useCallback((task: TaskItem) => {
    if (isUpdatingTaskRef.current || isDeletingTaskRef.current) return;
    setTaskPendingEdit(task);
  }, []);

  const handleCloseEditTask = useCallback(() => {
    if (isUpdatingTaskRef.current) return;
    setTaskPendingEdit(null);
  }, []);

  const handleUpdateTask = useCallback(
    async (task: TaskItem, payload: EditTaskFormPayload) => {
      if (isUpdatingTaskRef.current || isDeletingTaskRef.current) return;

      const taskId = getTaskIdentifier(task) ?? getTaskDisplayId(task);
      if (!taskId) {
        throw new Error(t.editTaskModal.errorFallback);
      }

      isUpdatingTaskRef.current = true;
      setEditingTaskId(taskId);
      updateTaskAbortRef.current?.abort();
      const controller = new AbortController();
      updateTaskAbortRef.current = controller;

      try {
        const result = await updateTask(
          taskId,
          {
            title: payload.title,
            description: payload.description,
            checklist: payload.checklist,
          },
          controller.signal
        );
        if (controller.signal.aborted) return;

        abortPendingChecklistStatusForTask(taskId);
        latestTasksRequestIdRef.current += 1;
        setTasks((prev) =>
          prev.map((item) =>
            (getTaskIdentifier(item) ?? getTaskDisplayId(item)) === taskId
              ? applyTaskUpdate(item, result.task)
              : item
          )
        );
        setTasksError(null);
        setIsTasksLoading(false);

        const noticeMessage =
          result.message?.trim() ||
          `${t.states.taskUpdatedPrefix}${result.task.title}${t.states.taskUpdatedSuffix}`;
        showTransientActionNotice(noticeMessage, 'success');
      } finally {
        isUpdatingTaskRef.current = false;
        if (!controller.signal.aborted) {
          setEditingTaskId(null);
        }
        if (updateTaskAbortRef.current === controller) {
          updateTaskAbortRef.current = null;
        }
      }
    },
    [
      abortPendingChecklistStatusForTask,
      showTransientActionNotice,
      t.editTaskModal.errorFallback,
      t.states.taskUpdatedPrefix,
      t.states.taskUpdatedSuffix,
    ]
  );

  const handleRequestDeleteTask = useCallback((task: TaskItem) => {
    if (isDeletingTaskRef.current || isUpdatingTaskRef.current) return;
    setTaskPendingDelete(task);
  }, []);

  const handleCloseDeleteTask = useCallback(() => {
    if (isDeletingTaskRef.current) return;
    setTaskPendingDelete(null);
  }, []);

  const taskDeleteErrorMessages = useMemo(
    () => ({
      serverError: t.states.errorServer,
      networkError: t.deleteTaskModal.networkError,
      notFoundError: t.tasksCard.notFoundError,
      fallbackError: t.deleteTaskModal.errorFallback,
    }),
    [
      t.deleteTaskModal.errorFallback,
      t.deleteTaskModal.networkError,
      t.states.errorServer,
      t.tasksCard.notFoundError,
    ]
  );

  const handleDeleteTask = useCallback(
    async (task: TaskItem) => {
      if (isDeletingTaskRef.current || isUpdatingTaskRef.current) return;

      const taskId = getTaskIdentifier(task) ?? getTaskDisplayId(task);
      if (!taskId) {
        throw new Error(t.deleteTaskModal.errorFallback);
      }

      isDeletingTaskRef.current = true;
      setDeletingTaskId(taskId);
      deleteTaskAbortRef.current?.abort();
      const controller = new AbortController();
      deleteTaskAbortRef.current = controller;

      try {
        const result = await deleteTask(taskId, controller.signal);
        if (controller.signal.aborted) return;

        const pendingStatusController = taskStatusAbortRefs.current.get(taskId);
        if (pendingStatusController) {
          pendingStatusController.abort();
          taskStatusAbortRefs.current.delete(taskId);
        }
        pendingTaskStatusIdsRef.current.delete(taskId);
        setUpdatingTaskIds((prev) => {
          if (!prev.has(taskId)) return prev;
          const next = new Set(prev);
          next.delete(taskId);
          return next;
        });
        abortPendingChecklistStatusForTask(taskId);

        latestTasksRequestIdRef.current += 1;
        setTasks((prev) => removeTaskFromList(prev, taskId));
        setTaskPendingEdit((prev) =>
          prev && (getTaskIdentifier(prev) ?? getTaskDisplayId(prev)) === taskId
            ? null
            : prev
        );
        setTasksError(null);
        setIsTasksLoading(false);

        const displayTitle = getTaskDisplayTitle(task, t.tasksCard.untitled);
        const noticeMessage =
          result.message?.trim() ||
          `${t.states.taskDeletedPrefix}${displayTitle}${t.states.taskDeletedSuffix}`;
        showTransientActionNotice(noticeMessage, 'success');
      } catch (error: unknown) {
        if (
          axios.isCancel(error) ||
          controller.signal.aborted ||
          (error instanceof Error &&
            (error.name === 'AbortError' || error.name === 'CanceledError'))
        ) {
          throw error;
        }

        showTransientActionNotice(
          resolveTaskErrorMessage(error, taskDeleteErrorMessages),
          'error'
        );
        throw error;
      } finally {
        isDeletingTaskRef.current = false;
        if (!controller.signal.aborted) {
          setDeletingTaskId(null);
        }
        if (deleteTaskAbortRef.current === controller) {
          deleteTaskAbortRef.current = null;
        }
      }
    },
    [
      abortPendingChecklistStatusForTask,
      showTransientActionNotice,
      t.deleteTaskModal.errorFallback,
      t.states.taskDeletedPrefix,
      t.states.taskDeletedSuffix,
      t.tasksCard.untitled,
      taskDeleteErrorMessages,
    ]
  );

  const handleCreateTask = useCallback(
    async (payload: CreateTaskPayload) => {
      if (isCreatingTaskRef.current) return;

      isCreatingTaskRef.current = true;
      createTaskAbortRef.current?.abort();
      const controller = new AbortController();
      createTaskAbortRef.current = controller;

      try {
        const result = await createTask(payload, controller.signal);
        if (controller.signal.aborted) return;

        const noticeMessage =
          result.message?.trim() ||
          `${t.states.taskCreatedPrefix}${result.task.title}${t.states.taskCreatedSuffix}`;
        showTransientActionNotice(noticeMessage, 'success');

        await syncTasksFromBackend(controller.signal);
      } finally {
        isCreatingTaskRef.current = false;
        if (createTaskAbortRef.current === controller) {
          createTaskAbortRef.current = null;
        }
      }
    },
    [
      showTransientActionNotice,
      syncTasksFromBackend,
      t.states.taskCreatedPrefix,
      t.states.taskCreatedSuffix,
    ]
  );

  const taskUpdateErrorMessages = useMemo(
    () => ({
      serverError: t.states.errorServer,
      networkError: t.tasksCard.networkError,
      notFoundError: t.tasksCard.notFoundError,
      fallbackError: t.tasksCard.updateErrorFallback,
    }),
    [
      t.states.errorServer,
      t.tasksCard.networkError,
      t.tasksCard.notFoundError,
      t.tasksCard.updateErrorFallback,
    ]
  );

  const handleToggleTask = useCallback(
    async (taskId: string) => {
      if (!taskId || pendingTaskStatusIdsRef.current.has(taskId)) return;

      const targetTask = tasks.find(
        (item) => getTaskIdentifier(item) === taskId
      );
      if (!targetTask) return;

      const previousCompleted = isTaskCompleted(targetTask);
      const nextCompleted = !previousCompleted;

      pendingTaskStatusIdsRef.current.add(taskId);
      setUpdatingTaskIds((prev) => {
        const next = new Set(prev);
        next.add(taskId);
        return next;
      });
      setTasks((prev) =>
        prev.map((item) =>
          getTaskIdentifier(item) === taskId
            ? setTaskCompleted(item, nextCompleted)
            : item
        )
      );

      const controller = new AbortController();
      taskStatusAbortRefs.current.set(taskId, controller);

      try {
        const result = await updateTaskStatus(
          taskId,
          { isCompleted: nextCompleted },
          controller.signal
        );
        if (controller.signal.aborted) return;

        setTasks((prev) =>
          prev.map((item) =>
            getTaskIdentifier(item) === taskId
              ? applyTaskStatusUpdate(item, result.task)
              : item
          )
        );
        setActionNotice((prev) => (prev?.tone === 'error' ? null : prev));
      } catch (error: unknown) {
        if (
          axios.isCancel(error) ||
          controller.signal.aborted ||
          (error instanceof Error &&
            (error.name === 'AbortError' || error.name === 'CanceledError'))
        ) {
          return;
        }

        setTasks((prev) =>
          prev.map((item) =>
            getTaskIdentifier(item) === taskId
              ? setTaskCompleted(item, previousCompleted)
              : item
          )
        );
        showTransientActionNotice(
          resolveTaskErrorMessage(error, taskUpdateErrorMessages),
          'error'
        );
      } finally {
        pendingTaskStatusIdsRef.current.delete(taskId);
        if (taskStatusAbortRefs.current.get(taskId) === controller) {
          taskStatusAbortRefs.current.delete(taskId);
        }
        if (!controller.signal.aborted) {
          setUpdatingTaskIds((prev) => {
            if (!prev.has(taskId)) return prev;
            const next = new Set(prev);
            next.delete(taskId);
            return next;
          });
        }
      }
    },
    [showTransientActionNotice, taskUpdateErrorMessages, tasks]
  );

  const checklistUpdateErrorMessages = useMemo(
    () => ({
      serverError: t.states.errorServer,
      networkError: t.tasksCard.networkError,
      notFoundError: t.tasksCard.checklistNotFoundError,
      fallbackError: t.tasksCard.checklistUpdateErrorFallback,
    }),
    [
      t.states.errorServer,
      t.tasksCard.checklistNotFoundError,
      t.tasksCard.checklistUpdateErrorFallback,
      t.tasksCard.networkError,
    ]
  );

  const handleToggleChecklistItem = useCallback(
    async (
      taskId: string,
      checklistId: string
    ): Promise<ToggleChecklistStatusOutcome> => {
      if (!taskId || !checklistId) {
        return { status: 'ignored' };
      }

      const updateKey = getChecklistItemUpdateKey(taskId, checklistId);
      if (pendingChecklistStatusKeysRef.current.has(updateKey)) {
        return { status: 'ignored' };
      }

      const targetTask = tasks.find(
        (item) => (getTaskIdentifier(item) ?? getTaskDisplayId(item)) === taskId
      );
      if (!targetTask || !Array.isArray(targetTask.checklist)) {
        return { status: 'ignored' };
      }

      const targetChecklistItem = targetTask.checklist.find(
        (entry) => getChecklistItemIdentifier(entry) === checklistId
      );
      if (!targetChecklistItem) {
        return { status: 'ignored' };
      }

      const previousCompleted = isChecklistItemCompleted(targetChecklistItem);
      const nextCompleted = !previousCompleted;

      pendingChecklistStatusKeysRef.current.add(updateKey);
      setUpdatingChecklistItemKeys((prev) => {
        const next = new Set(prev);
        next.add(updateKey);
        return next;
      });
      setTasks((prev) =>
        prev.map((item) =>
          (getTaskIdentifier(item) ?? getTaskDisplayId(item)) === taskId
            ? setChecklistItemCompleted(item, checklistId, nextCompleted)
            : item
        )
      );

      const controller = new AbortController();
      checklistStatusAbortRefs.current.set(updateKey, { taskId, controller });

      try {
        const result = await updateChecklistItemStatus(
          taskId,
          checklistId,
          { isCompleted: nextCompleted },
          controller.signal
        );
        if (controller.signal.aborted) {
          return { status: 'ignored' };
        }

        setTasks((prev) =>
          prev.map((item) => {
            if ((getTaskIdentifier(item) ?? getTaskDisplayId(item)) !== taskId) {
              return item;
            }
            let reconciled = applyChecklistStatusUpdate(
              item,
              result.checklistStatus,
              checklistId
            );
            if (Array.isArray(item.checklist)) {
              for (const prevEntry of item.checklist) {
                const otherId = getChecklistItemIdentifier(prevEntry);
                if (!otherId || otherId === checklistId) continue;
                const otherKey = getChecklistItemUpdateKey(taskId, otherId);
                if (pendingChecklistStatusKeysRef.current.has(otherKey)) {
                  reconciled = setChecklistItemCompleted(
                    reconciled,
                    otherId,
                    isChecklistItemCompleted(prevEntry)
                  );
                }
              }
            }
            return reconciled;
          })
        );
        setActionNotice((prev) => (prev?.tone === 'error' ? null : prev));

        return {
          status: 'succeeded',
          checklistStatus: result.checklistStatus,
        };
      } catch (error: unknown) {
        if (
          axios.isCancel(error) ||
          controller.signal.aborted ||
          (error instanceof Error &&
            (error.name === 'AbortError' || error.name === 'CanceledError'))
        ) {
          return { status: 'ignored' };
        }

        setTasks((prev) =>
          prev.map((item) =>
            (getTaskIdentifier(item) ?? getTaskDisplayId(item)) === taskId
              ? setChecklistItemCompleted(item, checklistId, previousCompleted)
              : item
          )
        );
        const resolvedError = resolveTaskErrorMessage(
          error,
          checklistUpdateErrorMessages
        );
        showTransientActionNotice(resolvedError, 'error');
        return {
          status: 'failed',
          errorMessage: resolvedError,
        };
      } finally {
        pendingChecklistStatusKeysRef.current.delete(updateKey);
        if (
          checklistStatusAbortRefs.current.get(updateKey)?.controller === controller
        ) {
          checklistStatusAbortRefs.current.delete(updateKey);
        }
        if (!controller.signal.aborted) {
          setUpdatingChecklistItemKeys((prev) => {
            if (!prev.has(updateKey)) return prev;
            const next = new Set(prev);
            next.delete(updateKey);
            return next;
          });
        }
      }
    },
    [checklistUpdateErrorMessages, showTransientActionNotice, tasks]
  );

  const syncCategoriesFromBackend = useCallback(async (signal: AbortSignal) => {
    const refreshRequestId = ++latestCategoriesRequestIdRef.current;

    try {
      const freshCategories = await getCategories(signal);
      if (
        signal.aborted ||
        refreshRequestId !== latestCategoriesRequestIdRef.current
      ) {
        return;
      }
      setCategories(freshCategories);
      setCategoriesError(null);
      setIsCategoriesLoading(false);
    } catch (refreshError: unknown) {
      if (
        axios.isCancel(refreshError) ||
        signal.aborted ||
        refreshRequestId !== latestCategoriesRequestIdRef.current
      ) {
        return;
      }
      setCategories(EMPTY_CATEGORIES);
      setCategoriesError(
        resolveCategoryErrorMessage(
          refreshError,
          categoryErrorMessagesRef.current
        )
      );
      setIsCategoriesLoading(false);
    }
  }, []);

  const handleCreateCategory = useCallback(
    async (title: string) => {
      createCategoryAbortRef.current?.abort();
      const controller = new AbortController();
      createCategoryAbortRef.current = controller;

      try {
        const result = await createCategory({ title }, controller.signal);
        if (controller.signal.aborted) return;

        const noticeMessage =
          result.message?.trim() ||
          `${t.states.categoryCreatedPrefix}${result.category.title}${t.states.categoryCreatedSuffix}`;
        showTransientActionNotice(noticeMessage, 'success');

        await syncCategoriesFromBackend(controller.signal);
      } finally {
        if (createCategoryAbortRef.current === controller) {
          createCategoryAbortRef.current = null;
        }
      }
    },
    [
      showTransientActionNotice,
      syncCategoriesFromBackend,
      t.states.categoryCreatedPrefix,
      t.states.categoryCreatedSuffix,
    ]
  );

  const handleUpdateCategory = useCallback(
    async (category: CategoryItem, title: string) => {
      if (isUpdatingCategoryRef.current || isDeletingCategoryRef.current) return;

      const categoryId = getCategoryIdentifier(category);
      if (!categoryId) {
        throw new Error(t.editCategoryModal.errorFallback);
      }

      isUpdatingCategoryRef.current = true;
      setEditingCategoryId(categoryId);
      const controller = new AbortController();
      updateCategoryAbortRef.current = controller;

      try {
        const result = await updateCategory(categoryId, { title }, controller.signal);
        if (controller.signal.aborted) return;

        const noticeMessage =
          result.message?.trim() ||
          `${t.states.categoryUpdatedPrefix}${result.category.title}${t.states.categoryUpdatedSuffix}`;
        showTransientActionNotice(noticeMessage, 'success');

        latestCategoriesRequestIdRef.current += 1;
        if (result.categories !== undefined) {
          setCategories(result.categories);
        } else {
          setCategories((prev) =>
            prev.map((item) =>
              getCategoryIdentifier(item) === categoryId ? result.category : item
            )
          );
        }
        setCategoriesError(null);
        setIsCategoriesLoading(false);
      } finally {
        isUpdatingCategoryRef.current = false;
        if (!controller.signal.aborted) {
          setEditingCategoryId(null);
        }
        if (updateCategoryAbortRef.current === controller) {
          updateCategoryAbortRef.current = null;
        }
      }
    },
    [
      showTransientActionNotice,
      t.editCategoryModal.errorFallback,
      t.states.categoryUpdatedPrefix,
      t.states.categoryUpdatedSuffix,
    ]
  );

  const handleDeleteCategory = useCallback(
    async (category: CategoryItem) => {
      if (isDeletingCategoryRef.current) return;

      const categoryId = getCategoryIdentifier(category);
      if (!categoryId) {
        throw new Error(t.deleteCategoryModal.errorFallback);
      }

      isDeletingCategoryRef.current = true;
      setDeletingCategoryId(categoryId);
      const controller = new AbortController();
      deleteCategoryAbortRef.current = controller;

      try {
        const result = await removeCategory(categoryId, controller.signal);
        if (controller.signal.aborted) return;

        const displayTitle = getCategoryTitle(category, t.categories.untitled);
        const noticeMessage =
          result.message?.trim() ||
          `${t.states.categoryDeletedPrefix}${displayTitle}${t.states.categoryDeletedSuffix}`;
        showTransientActionNotice(noticeMessage, 'success');

        if (result.categories !== undefined) {
          latestCategoriesRequestIdRef.current += 1;
          setCategories(result.categories);
          setCategoriesError(null);
          setIsCategoriesLoading(false);
        } else {
          await syncCategoriesFromBackend(controller.signal);
        }
      } finally {
        isDeletingCategoryRef.current = false;
        if (!controller.signal.aborted) {
          setDeletingCategoryId(null);
        }
        if (deleteCategoryAbortRef.current === controller) {
          deleteCategoryAbortRef.current = null;
        }
      }
    },
    [
      showTransientActionNotice,
      syncCategoriesFromBackend,
      t.categories.untitled,
      t.deleteCategoryModal.errorFallback,
      t.states.categoryDeletedPrefix,
      t.states.categoryDeletedSuffix,
    ]
  );

  const handleDismissWelcomeNotice = useCallback(() => {
    if (welcomeNotice) {
      clearTransientLoginMessage(welcomeNotice.id);
    }
    setWelcomeNotice(null);
  }, [welcomeNotice]);

  const user = dashboardData?.user;
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const projects = dashboardData?.projects ?? EMPTY_PROJECTS;
  const activities = dashboardData?.activities ?? EMPTY_ACTIVITIES;
  const weeklyThroughput = dashboardData?.weeklyThroughput ?? EMPTY_THROUGHPUT;
  const teamMembers = dashboardData?.teamMembers ?? EMPTY_TEAM_MEMBERS;

  const filteredCategories = useMemo(() => {
    if (!normalizedQuery) return categories;
    return categories.filter((category) =>
      getCategoryTitle(category).toLowerCase().includes(normalizedQuery)
    );
  }, [categories, normalizedQuery]);

  const filteredProjects = useMemo(() => {
    return projects.filter((project) => {
      const matchesStatus = statusFilter === 'all' || project.status === statusFilter;
      if (!matchesStatus) return false;
      if (!normalizedQuery) return true;
      return (
        project.name?.toLowerCase().includes(normalizedQuery) ||
        project.description?.toLowerCase().includes(normalizedQuery) ||
        project.category?.toLowerCase().includes(normalizedQuery) ||
        project.branch?.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [normalizedQuery, projects, statusFilter]);

  const filteredTasks = useMemo(() => {
    if (!normalizedQuery) return tasks;
    return tasks.filter(
      (task) =>
        task.title?.toLowerCase().includes(normalizedQuery) ||
        task.description?.toLowerCase().includes(normalizedQuery) ||
        task.project?.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery, tasks]);

  const filteredTeamMembers = useMemo(() => {
    if (!normalizedQuery) return teamMembers;
    return teamMembers.filter(
      (member) =>
        member.name?.toLowerCase().includes(normalizedQuery) ||
        member.handle?.toLowerCase().includes(normalizedQuery) ||
        member.role?.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery, teamMembers]);

  const emptyCategoriesMessage =
    categories.length > 0 && filteredCategories.length === 0
      ? t.categories.emptySearchTitle
      : t.categories.emptyTitle;

  const emptyCategoriesHint =
    categories.length > 0 && filteredCategories.length === 0
      ? t.categories.emptySearchHint
      : t.categories.emptyHint;

  const emptyProjectsMessage =
    projects.length > 0 && filteredProjects.length === 0
      ? t.projects.emptyFiltered
      : t.projects.emptyDefault;

  const emptyTasksMessage =
    tasks.length > 0 && filteredTasks.length === 0
      ? t.tasksCard.emptySearch
      : t.tasksCard.empty;

  const emptyTeamMessage =
    teamMembers.length > 0 && filteredTeamMembers.length === 0
      ? t.team.emptySearch
      : t.team.empty;

  const handleViewAllCategories = useCallback(() => {
    setActiveSection('categories');
  }, []);

  const handleViewAllProjects = useCallback(() => {
    setActiveSection('projects');
  }, []);

  const statusFilters: Array<{ value: 'all' | ProjectStatus; label: string }> = useMemo(
    () => [
      { value: 'all', label: t.welcome.filterAll },
      { value: 'on-track', label: t.welcome.filterOnTrack },
      { value: 'in-review', label: t.welcome.filterInReview },
      { value: 'at-risk', label: t.welcome.filterAtRisk },
    ],
    [
      t.welcome.filterAll,
      t.welcome.filterAtRisk,
      t.welcome.filterInReview,
      t.welcome.filterOnTrack,
    ]
  );

  const presenceLabels: Record<TeamMemberItem['status'], string> = useMemo(
    () => ({
      online: t.team.online,
      focus: t.team.focus,
      offline: t.team.offline,
    }),
    [t.team.focus, t.team.offline, t.team.online]
  );

  return (
    <MainLayout
      title={sectionTitles[activeSection]}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onNewProject={handleOpenCreateProject}
      onNewCategory={handleOpenCreateCategory}
      onNewTask={handleOpenCreateTask}
      activities={activities}
      user={user}
    >
      <div className="df-dashboard">
        {actionNotice && (
          <div
            className={`df-status-banner cr-surface-elevated df-status-banner--${actionNotice.tone}`}
            role={actionNotice.tone === 'error' ? 'alert' : 'status'}
            aria-live={actionNotice.tone === 'error' ? 'assertive' : 'polite'}
          >
            <div className="df-status-banner-body">
              {actionNotice.tone === 'success' ? (
                <CheckCircle2 size={17} aria-hidden="true" />
              ) : actionNotice.tone === 'error' ? (
                <AlertCircle size={17} aria-hidden="true" />
              ) : (
                <Info size={17} aria-hidden="true" />
              )}
              <span>{actionNotice.message}</span>
            </div>
            <button
              type="button"
              className="df-status-banner-close"
              onClick={() => setActionNotice(null)}
              aria-label={t.states.dismissNotification}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        {isLoading && (
          <section
            className="df-card cr-surface df-state-card"
            role="status"
            aria-live="polite"
            aria-busy="true"
          >
            <Loader2 size={28} className="df-state-spinner" aria-hidden="true" />
            <h2 className="df-state-title">{t.states.loadingTitle}</h2>
            <p className="df-state-message">{t.states.loadingMessage}</p>
          </section>
        )}

        {!isLoading && errorMessage && (
          <section className="df-card cr-surface df-state-card df-state-card--error" role="alert">
            <span
              className="df-state-icon cr-facet-badge cr-facet-badge--danger df-state-icon--error"
              aria-hidden="true"
            >
              <AlertCircle size={24} />
            </span>
            <h2 className="df-state-title">{t.states.errorTitle}</h2>
            <p className="df-state-message">{errorMessage}</p>
            <div className="df-state-actions">
              <button
                type="button"
                className="df-state-btn df-state-btn--primary cr-btn-primary"
                onClick={handleRetry}
              >
                <RefreshCw size={15} aria-hidden="true" />
                <span>{t.states.retry}</span>
              </button>
              <Link to="/login" className="df-state-btn df-state-btn--secondary cr-control">
                <span>{t.states.backToSignIn}</span>
              </Link>
            </div>
          </section>
        )}

        {!isLoading && !errorMessage && dashboardData && (
          <>
            {welcomeNotice && !actionNotice && (
              <div
                className="df-status-banner cr-surface-elevated df-status-banner--welcome"
                role="status"
                aria-live="polite"
              >
                <div className="df-status-banner-body">
                  <CheckCircle2 size={17} aria-hidden="true" />
                  <span>{welcomeNotice.message}</span>
                </div>
                <button
                  type="button"
                  className="df-status-banner-close"
                  onClick={handleDismissWelcomeNotice}
                  aria-label={t.states.dismissNotification}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            )}

            {activeSection === 'overview' && (
              <>
                <WelcomeOverviewCard
                  user={user}
                  location={dashboardData.location}
                  weather={dashboardData.weather}
                  stats={dashboardData.stats}
                  projects={projects}
                  tasks={tasks}
                  activities={activities}
                  statusFilter={statusFilter}
                  onStatusFilterChange={setStatusFilter}
                />

                <StatCards
                  totalProjects={dashboardData.stats?.totalProjects}
                  completedTasks={dashboardData.stats?.completedTasks}
                  inProgressCount={dashboardData.stats?.inProgressCount}
                  completionRate={dashboardData.stats?.completionRate}
                  teamVelocity={dashboardData.stats?.teamVelocity}
                />

                <div className="df-dashboard-grid">
                  <div className="df-dashboard-primary">
                    <section aria-labelledby="projects-heading">
                      <div className="df-section-header">
                        <h2 id="projects-heading" className="df-section-heading">
                          {t.projects.activeHeading}
                        </h2>
                        <button
                          type="button"
                          className="df-text-link-btn"
                          onClick={handleViewAllProjects}
                        >
                          {t.projects.viewAll}
                        </button>
                      </div>

                      {filteredProjects.length > 0 ? (
                        <div className="df-projects-grid">
                          {filteredProjects.slice(0, 4).map((project) => (
                            <ProjectCard key={project.id} project={project} />
                          ))}
                        </div>
                      ) : (
                        <div className="df-empty-state">
                          <p>{emptyProjectsMessage}</p>
                        </div>
                      )}
                    </section>

                    <CategoriesSection
                      categories={filteredCategories}
                      isLoading={isCategoriesLoading}
                      errorMessage={categoriesError}
                      onRetry={handleRetryCategories}
                      onRequestEdit={handleRequestEditCategory}
                      onRequestDelete={handleRequestDeleteCategory}
                      editingCategoryId={editingCategoryId}
                      deletingCategoryId={deletingCategoryId}
                      emptyMessage={emptyCategoriesMessage}
                      emptyHint={emptyCategoriesHint}
                      onViewAll={handleViewAllCategories}
                      layout="overview"
                    />
                  </div>

                  <div className="df-dashboard-secondary">
                    <UpcomingTasksCard
                      tasks={filteredTasks}
                      isLoading={isTasksLoading}
                      errorMessage={tasksError}
                      onRetry={handleRetryTasks}
                      onToggleTask={handleToggleTask}
                      updatingTaskIds={updatingTaskIds}
                      onToggleChecklistItem={handleToggleChecklistItem}
                      updatingChecklistItemKeys={updatingChecklistItemKeys}
                      onRequestEdit={handleRequestEditTask}
                      onRequestDelete={handleRequestDeleteTask}
                      editingTaskId={editingTaskId}
                      deletingTaskId={deletingTaskId}
                      emptyMessage={emptyTasksMessage}
                      onCreateTask={handleOpenCreateTask}
                    />
                    <TaskThroughputCard data={weeklyThroughput} />
                    <RecentActivityCard activities={activities} />
                  </div>
                </div>
              </>
            )}

            {activeSection === 'projects' && (
              <section aria-labelledby="all-projects-heading">
                <div className="df-section-header df-section-header--wrap">
                  <h2 id="all-projects-heading" className="df-section-heading">
                    {t.projects.allHeading}
                  </h2>

                  <div className="df-projects-header-actions">
                    <div
                      className="df-filter-pills cr-segment-track"
                      role="tablist"
                      aria-label={t.welcome.filterAriaLabel}
                    >
                      {statusFilters.map((filter) => (
                        <button
                          key={filter.value}
                          type="button"
                          role="tab"
                          aria-selected={statusFilter === filter.value}
                          className={`df-filter-pill${
                            statusFilter === filter.value ? ' df-filter-pill--active' : ''
                          }`}
                          onClick={() => setStatusFilter(filter.value)}
                        >
                          {filter.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      className="df-text-link-btn df-create-task-btn"
                      onClick={handleOpenCreateProject}
                    >
                      <Plus size={14} aria-hidden="true" />
                      <span>{t.projects.createAction}</span>
                    </button>
                  </div>
                </div>

                {filteredProjects.length > 0 ? (
                  <div className="df-projects-grid df-projects-grid--three">
                    {filteredProjects.map((project) => (
                      <ProjectCard key={project.id} project={project} />
                    ))}
                  </div>
                ) : (
                  <div className="df-empty-state">
                    <p>{emptyProjectsMessage}</p>
                  </div>
                )}
              </section>
            )}

            {activeSection === 'categories' && (
              <CategoriesSection
                categories={filteredCategories}
                isLoading={isCategoriesLoading}
                errorMessage={categoriesError}
                onRetry={handleRetryCategories}
                onRequestEdit={handleRequestEditCategory}
                onRequestDelete={handleRequestDeleteCategory}
                editingCategoryId={editingCategoryId}
                deletingCategoryId={deletingCategoryId}
                emptyMessage={emptyCategoriesMessage}
                emptyHint={emptyCategoriesHint}
                layout="full"
              />
            )}

            {activeSection === 'tasks' && (
              <div className="df-dashboard-grid">
                <div className="df-dashboard-primary">
                  <UpcomingTasksCard
                    tasks={filteredTasks}
                    isLoading={isTasksLoading}
                    errorMessage={tasksError}
                    onRetry={handleRetryTasks}
                    onToggleTask={handleToggleTask}
                    updatingTaskIds={updatingTaskIds}
                    onToggleChecklistItem={handleToggleChecklistItem}
                    updatingChecklistItemKeys={updatingChecklistItemKeys}
                    onRequestEdit={handleRequestEditTask}
                    onRequestDelete={handleRequestDeleteTask}
                    editingTaskId={editingTaskId}
                    deletingTaskId={deletingTaskId}
                    emptyMessage={emptyTasksMessage}
                    onCreateTask={handleOpenCreateTask}
                  />
                </div>
                <div className="df-dashboard-secondary">
                  <TaskThroughputCard data={weeklyThroughput} />
                </div>
              </div>
            )}

            {activeSection === 'team' && (
              <section className="df-card cr-surface" aria-labelledby="team-heading">
                <div className="df-card-header">
                  <div>
                    <h2 id="team-heading" className="df-card-title">
                      {t.team.heading}
                    </h2>
                  </div>
                </div>

                {filteredTeamMembers.length > 0 ? (
                  <div className="df-team-list">
                    {filteredTeamMembers.map((member) => (
                      <div key={member.id} className="df-team-row cr-surface-recessed">
                        <div className="df-team-member-info">
                          <span className="df-team-avatar cr-facet-badge" aria-hidden="true" dir="ltr">
                            {member.name ? getInitials(member.name) : 'DF'}
                          </span>
                          <div>
                            <div className="df-team-name">
                              <bdi>{member.name}</bdi>
                            </div>
                            <div className="df-team-role">
                              <bdi>{member.role}</bdi> · <bdi dir="ltr">{member.handle}</bdi>
                            </div>
                          </div>
                        </div>
                        <div className="df-team-meta">
                          <span className={`df-presence-pill df-presence-pill--${member.status}`}>
                            {presenceLabels[member.status] ?? member.status}
                          </span>
                          <span className="df-team-tasks">
                            {formatNumber(member.activeTasks, language)}{' '}
                            {t.team.activeTasksSuffix}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="df-empty-state">
                    <p>{emptyTeamMessage}</p>
                  </div>
                )}
              </section>
            )}

            {activeSection === 'settings' && <SettingsSection user={user} />}
          </>
        )}
      </div>

      <CreateProjectModal
        isOpen={isCreateProjectOpen}
        onClose={handleCloseCreateProject}
        creator={user}
      />

      <CreateTaskModal
        isOpen={isCreateTaskOpen}
        onClose={handleCloseCreateTask}
        onSubmit={handleCreateTask}
      />

      <EditTaskModal
        task={taskPendingEdit}
        onClose={handleCloseEditTask}
        onSubmit={handleUpdateTask}
        onToggleChecklistStatus={handleToggleChecklistItem}
      />

      <DeleteTaskModal
        task={taskPendingDelete}
        onClose={handleCloseDeleteTask}
        onConfirm={handleDeleteTask}
      />

      <CreateCategoryModal
        isOpen={isCreateCategoryOpen}
        onClose={handleCloseCreateCategory}
        onSubmit={handleCreateCategory}
      />

      <EditCategoryModal
        category={categoryPendingEdit}
        onClose={handleCloseEditCategory}
        onSubmit={handleUpdateCategory}
      />

      <DeleteCategoryModal
        category={categoryPendingDelete}
        onClose={handleCloseDeleteCategory}
        onConfirm={handleDeleteCategory}
      />
    </MainLayout>
  );
}
