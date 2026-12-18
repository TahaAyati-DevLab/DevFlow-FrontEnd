import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const frontendRoot = path.resolve(import.meta.dirname, '..');

let viteServer;
let apiClientModule;
let taskServiceModule;
let createTaskModalModule;
let editTaskModalModule;
let deleteTaskModalModule;
let upcomingTasksCardModule;
let welcomeOverviewCardModule;
let createMenuModule;
let translationsModule;
let preferencesContextModule;
let taskDisplayModule;

describe('DevFlow Create Task UI & end-to-end flow', () => {
  before(async () => {
    viteServer = await createServer({
      root: frontendRoot,
      logLevel: 'silent',
      server: { middlewareMode: true },
      appType: 'custom',
    });

    apiClientModule = await viteServer.ssrLoadModule('/src/services/apiClient.ts');
    taskServiceModule = await viteServer.ssrLoadModule('/src/services/taskService.ts');
    createTaskModalModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/CreateTaskModal.tsx'
    );
    editTaskModalModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/EditTaskModal.tsx'
    );
    deleteTaskModalModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/DeleteTaskModal.tsx'
    );
    upcomingTasksCardModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/UpcomingTasksCard.tsx'
    );
    welcomeOverviewCardModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/WelcomeOverviewCard.tsx'
    );
    createMenuModule = await viteServer.ssrLoadModule(
      '/src/components/layout/CreateMenu.tsx'
    );
    translationsModule = await viteServer.ssrLoadModule('/src/i18n/translations.ts');
    preferencesContextModule = await viteServer.ssrLoadModule(
      '/src/context/preferencesContext.ts'
    );
    taskDisplayModule = await viteServer.ssrLoadModule('/src/utils/taskDisplay.ts');
  });

  after(async () => {
    await viteServer?.close();
  });

  it('renders CreateTaskModal with title, description, checklist controls, and Liquid Glass modal attributes', () => {
    const { CreateTaskModal } = createTaskModalModule;
    const { TRANSLATIONS } = translationsModule;

    const closedHtml = renderToStaticMarkup(
      React.createElement(CreateTaskModal, {
        isOpen: false,
        onClose: () => {},
        onSubmit: async () => {},
      })
    );
    assert.equal(closedHtml, '');

    const openHtml = renderToStaticMarkup(
      React.createElement(CreateTaskModal, {
        isOpen: true,
        onClose: () => {},
        onSubmit: async () => {},
      })
    );

    assert.match(openHtml, /role="dialog"/);
    assert.match(openHtml, /aria-modal="true"/);
    assert.match(openHtml, /df-modal--task/);
    assert.match(openHtml, />Create Task</);
    assert.match(openHtml, /name="title"/);
    assert.match(openHtml, /<textarea[^>]*name="description"/);
    assert.match(openHtml, /name="checklistItem"/);
    assert.match(openHtml, /df-task-checklist-add-btn/);
    assert.match(openHtml, /No checklist items added yet\./);
    assert.match(openHtml, />Cancel</);

    assert.ok(TRANSLATIONS.en.taskModal.title);
    assert.ok(TRANSLATIONS.fa.taskModal.title);
    assert.ok(TRANSLATIONS.en.tasksCard.createAction);
    assert.ok(TRANSLATIONS.fa.tasksCard.createAction);
    assert.ok(TRANSLATIONS.en.states.taskCreatedPrefix);
    assert.ok(TRANSLATIONS.fa.states.taskCreatedPrefix);
  });

  it('renders newly created tasks with description and checklist items safely without project or dueLabel', () => {
    const { UpcomingTasksCard } = upcomingTasksCardModule;
    const { WelcomeOverviewCard } = welcomeOverviewCardModule;
    const { PreferencesContext } = preferencesContextModule;
    const { TRANSLATIONS } = translationsModule;

    const createdTask = {
      id: 'task_901',
      title: 'Implement task modal',
      description: 'Wire CreateTaskModal to POST /api/task',
      checklist: [
        { title: 'Checklist item 1', isCompleted: false },
        { title: 'Checklist item 2', isCompleted: true },
      ],
      completed: false,
    };

    const cardHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: [createdTask],
        onCreateTask: () => {},
      })
    );

    assert.match(cardHtml, /df-create-task-btn/);
    assert.match(cardHtml, />Create Task</);
    assert.match(cardHtml, /Implement task modal/);
    assert.match(cardHtml, /Wire CreateTaskModal to POST \/api\/task/);
    assert.match(cardHtml, /Checklist item 1/);
    assert.match(cardHtml, /Checklist item 2/);
    assert.match(cardHtml, /1\/2/);
    assert.equal(/undefined/.test(cardHtml), false);
    assert.equal(/df-task-meta/.test(cardHtml), false);
    assert.equal(/df-priority-dot/.test(cardHtml), false);

    // Persian localization check (must not crash when dueLabel is undefined)
    const faCardHtml = renderToStaticMarkup(
      React.createElement(
        PreferencesContext.Provider,
        {
          value: {
            theme: 'dark',
            setTheme: () => {},
            language: 'fa',
            setLanguage: () => {},
            isRtl: true,
            t: TRANSLATIONS.fa,
          },
        },
        React.createElement(UpcomingTasksCard, {
          tasks: [createdTask],
          onCreateTask: () => {},
        })
      )
    );
    assert.match(faCardHtml, /۱ از ۲/);
    assert.match(faCardHtml, /ایجاد کار/);

    const welcomeHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/dashboard'] },
        React.createElement(WelcomeOverviewCard, {
          user: { name: 'Alex Morgan' },
          projects: [],
          tasks: [createdTask],
          activities: [],
          statusFilter: 'all',
          onStatusFilterChange: () => {},
        })
      )
    );
    assert.match(welcomeHtml, /1 pending/);
    assert.match(welcomeHtml, /Implement task modal/);
    assert.equal(/Implement task modal<\/bdi>\s*·/.test(welcomeHtml), false);
    assert.equal(/undefined/.test(welcomeHtml), false);
  });

  it('sends the exact POST /api/task request body structure with { title, isCompleted } checklist items', async () => {
    const { apiClient } = apiClientModule;
    const { createTask } = taskServiceModule;
    const originalAdapter = apiClient.defaults.adapter;
    const capturedRequests = [];

    apiClient.defaults.adapter = async (config) => {
      capturedRequests.push(config);
      const body = JSON.parse(config.data);
      return {
        data: {
          success: true,
          message: 'Task created successfully.',
          data: {
            _id: 'task_exact_1',
            title: body.title,
            description: body.description,
            checklist: body.checklist,
            isCompleted: false,
          },
        },
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
      };
    };

    try {
      const result = await createTask({
        title: 'Task title',
        description: 'Task description',
        checklist: [
          { title: 'Checklist item 1', isCompleted: false },
          { title: 'Checklist item 2', isCompleted: false },
        ],
      });

      assert.equal(capturedRequests.length, 1);
      assert.equal(capturedRequests[0].method, 'post');
      assert.equal(capturedRequests[0].url, '/task');
      assert.deepEqual(JSON.parse(capturedRequests[0].data), {
        title: 'Task title',
        description: 'Task description',
        checklist: [
          { title: 'Checklist item 1', isCompleted: false },
          { title: 'Checklist item 2', isCompleted: false },
        ],
      });
      assert.deepEqual(result.task, {
        id: 'task_exact_1',
        title: 'Task title',
        description: 'Task description',
        checklist: [
          { title: 'Checklist item 1', isCompleted: false },
          { title: 'Checklist item 2', isCompleted: false },
        ],
        completed: false,
      });
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('keeps CreateTaskModal decoupled from HTTP requests and wires DashboardPage through taskService', async () => {
    const createTaskModalSource = await fs.readFile(
      path.join(frontendRoot, 'src/components/dashboard/CreateTaskModal.tsx'),
      'utf8'
    );
    assert.match(createTaskModalSource, /resolveTaskErrorMessage/);
    assert.match(createTaskModalSource, /useModalDialog/);
    assert.match(createTaskModalSource, /isSubmittingRef/);
    assert.equal(
      /apiClient|\bfetch\(|axios\.post|\bcreateTask\b/.test(createTaskModalSource),
      false,
      'CreateTaskModal must delegate API calls to the service layer via onSubmit'
    );
    assert.equal(
      /document\.cookie|localStorage|sessionStorage/i.test(createTaskModalSource),
      false
    );

    const dashboardPageSource = await fs.readFile(
      path.join(frontendRoot, 'src/pages/dashboard/DashboardPage.tsx'),
      'utf8'
    );
    assert.match(dashboardPageSource, /CreateTaskModal/);
    assert.match(dashboardPageSource, /createTask/);
    assert.match(dashboardPageSource, /handleOpenCreateTask/);
    assert.match(dashboardPageSource, /handleCreateTask/);
    assert.match(dashboardPageSource, /isCreatingTaskRef/);
    assert.match(dashboardPageSource, /onNewTask=\{handleOpenCreateTask\}/);
    assert.equal(/taskCreateUnavailable/.test(dashboardPageSource), false);

    const useModalDialogSource = await fs.readFile(
      path.join(frontendRoot, 'src/hooks/useModalDialog.ts'),
      'utf8'
    );
    assert.match(useModalDialogSource, /textarea:not\(\[disabled\]\)/);

    const dashboardCss = await fs.readFile(
      path.join(frontendRoot, 'src/styles/dashboard.css'),
      'utf8'
    );
    assert.match(dashboardCss, /\.df-modal--task/);
    assert.match(dashboardCss, /\.df-modal-textarea/);
    assert.match(dashboardCss, /\.df-task-checklist-add-row/);
    assert.match(dashboardCss, /\.df-task-modal-checklist/);
    assert.equal(
      /(#10b981|#30d158|#6ee7b7|#a7f3d0|16,\s*185,\s*129|48,\s*209,\s*88)/i.test(
        dashboardCss
      ),
      false
    );

    assert.ok(createMenuModule.CreateMenu);
  });

  it('renders UpcomingTasksCard loading, error with retry, empty, and populated states in EN and FA', async () => {
    const { UpcomingTasksCard } = upcomingTasksCardModule;
    const { PreferencesContext } = preferencesContextModule;
    const { TRANSLATIONS } = translationsModule;

    const loadingHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: [],
        isLoading: true,
        onCreateTask: () => {},
      })
    );
    assert.match(loadingHtml, /df-state-card--tasks/);
    assert.match(loadingHtml, /role="status"/);
    assert.match(loadingHtml, /aria-busy="true"/);
    assert.match(loadingHtml, /Loading tasks/);
    assert.match(loadingHtml, /Retrieving your tasks from the server/);
    assert.equal(/df-empty-state/.test(loadingHtml), false);
    assert.equal(/df-task-list/.test(loadingHtml), false);

    const faLoadingHtml = renderToStaticMarkup(
      React.createElement(
        PreferencesContext.Provider,
        {
          value: {
            theme: 'dark',
            setTheme: () => {},
            language: 'fa',
            setLanguage: () => {},
            isRtl: true,
            t: TRANSLATIONS.fa,
          },
        },
        React.createElement(UpcomingTasksCard, {
          tasks: [],
          isLoading: true,
        })
      )
    );
    assert.match(faLoadingHtml, /در حال بارگذاری کارها/);
    assert.match(faLoadingHtml, /در حال دریافت کارهای شما از سرور/);

    const errorHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: [],
        isLoading: false,
        errorMessage: 'Authentication required. Please log in to continue.',
        onRetry: () => {},
      })
    );
    assert.match(errorHtml, /df-state-card--error/);
    assert.match(errorHtml, /df-state-card--tasks/);
    assert.match(errorHtml, /role="alert"/);
    assert.match(errorHtml, /Unable to load tasks/);
    assert.match(errorHtml, /Authentication required\. Please log in to continue\./);
    assert.match(errorHtml, />Retry</);
    assert.equal(/df-empty-state/.test(errorHtml), false);

    const faErrorHtml = renderToStaticMarkup(
      React.createElement(
        PreferencesContext.Provider,
        {
          value: {
            theme: 'dark',
            setTheme: () => {},
            language: 'fa',
            setLanguage: () => {},
            isRtl: true,
            t: TRANSLATIONS.fa,
          },
        },
        React.createElement(UpcomingTasksCard, {
          tasks: [],
          errorMessage: 'احراز هویت الزامی است.',
          onRetry: () => {},
        })
      )
    );
    assert.match(faErrorHtml, /خطا در بارگذاری کارها/);
    assert.match(faErrorHtml, /احراز هویت الزامی است\./);
    assert.match(faErrorHtml, />تلاش مجدد</);

    const emptyHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: [],
        isLoading: false,
        errorMessage: null,
      })
    );
    assert.match(emptyHtml, /df-empty-state/);
    assert.match(emptyHtml, /No tasks available\./);

    const searchEmptyHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: [],
        emptyMessage: TRANSLATIONS.en.tasksCard.emptySearch,
      })
    );
    assert.match(searchEmptyHtml, /No tasks match the current search\./);

    const dashboardPageSource = await fs.readFile(
      path.join(frontendRoot, 'src/pages/dashboard/DashboardPage.tsx'),
      'utf8'
    );
    assert.match(dashboardPageSource, /getTasks/);
    assert.match(dashboardPageSource, /resolveTaskErrorMessage/);
    assert.match(dashboardPageSource, /isTasksLoading/);
    assert.match(dashboardPageSource, /tasksError/);
    assert.match(dashboardPageSource, /handleRetryTasks/);
    assert.match(dashboardPageSource, /syncTasksFromBackend/);
    assert.equal(/data\.tasks|dashboardData\?\.tasks/.test(dashboardPageSource), false);
    assert.equal(/createdTaskToTaskItem/.test(dashboardPageSource), false);
    assert.equal(/user\?\.id|userId/.test(dashboardPageSource), false);

    const dashboardCss = await fs.readFile(
      path.join(frontendRoot, 'src/styles/dashboard.css'),
      'utf8'
    );
    assert.match(dashboardCss, /\.df-state-card--tasks/);
    assert.match(dashboardCss, /\.df-task-checkbox--loading/);
    assert.match(dashboardCss, /\.df-task-checkbox-spinner/);
  });

  it('renders independent task checkboxes, completed design, per-task loading state, unaffected checklists, and DashboardPage wiring', async () => {
    const { UpcomingTasksCard } = upcomingTasksCardModule;
    const { PreferencesContext } = preferencesContextModule;
    const { TRANSLATIONS } = translationsModule;

    const sampleTasks = [
      {
        id: '6753abc123def45678900001',
        title: 'Task One',
        description: 'Pending task with checklist',
        checklist: [
          { id: 'c1', title: 'Checklist pending', isCompleted: false },
          { id: 'c2', title: 'Checklist done', isCompleted: true },
        ],
        completed: false,
      },
      {
        id: '6753abc123def45678900002',
        title: 'Task Two',
        description: 'Completed task with pending checklist',
        checklist: [{ id: 'c3', title: 'Subtask stays pending', isCompleted: false }],
        completed: true,
      },
    ];

    const idleHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: sampleTasks,
        onToggleTask: () => {},
      })
    );

    assert.match(
      idleHtml,
      /aria-checked="false"[^>]*aria-busy="false"[^>]*class="df-task-checkbox"[^>]*aria-label="Mark &quot;Task One&quot; as completed"/
    );
    assert.match(
      idleHtml,
      /aria-checked="true"[^>]*aria-busy="false"[^>]*class="df-task-checkbox df-task-checkbox--checked"[^>]*aria-label="Mark &quot;Task Two&quot; as pending"/
    );
    assert.match(idleHtml, /class="df-task-title"[^>]*><bdi>Task One<\/bdi>/);
    assert.match(
      idleHtml,
      /class="df-task-title df-task-title--done"[^>]*><bdi>Task Two<\/bdi>/
    );
    // Checklist item on completed Task Two remains pending (checkbox unchecked, no --checked or --done class)
    assert.match(
      idleHtml,
      /class="df-task-checklist-preview-item"><button[^>]*role="checkbox" aria-checked="false" aria-busy="false" class="df-task-checkbox df-task-checklist-checkbox"[^>]*aria-label="Mark checklist item &quot;Subtask stays pending&quot; as completed"><\/button><label[^>]*><bdi>Subtask stays pending<\/bdi><\/label>/
    );
    assert.match(idleHtml, /0\/2|1\/2/);
    assert.match(idleHtml, /0\/1/);

    // Only Task One's checkbox enters loading state; Task Two remains untouched and interactive
    const loadingTaskHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: sampleTasks,
        onToggleTask: () => {},
        updatingTaskIds: new Set(['6753abc123def45678900001']),
      })
    );
    assert.match(
      loadingTaskHtml,
      /aria-busy="true"[^>]*class="df-task-checkbox df-task-checkbox--loading"[^>]*disabled=""[^>]*aria-label="Mark &quot;Task One&quot; as completed"><svg[^>]*df-task-checkbox-spinner/
    );
    assert.match(
      loadingTaskHtml,
      /aria-busy="false"[^>]*class="df-task-checkbox df-task-checkbox--checked"[^>]*aria-label="Mark &quot;Task Two&quot; as pending"/
    );
    assert.equal(
      /aria-label="Mark &quot;Task Two&quot; as pending"[^>]*disabled=""/.test(
        loadingTaskHtml
      ),
      false
    );

    // Task without ID keeps checkbox disabled
    const noIdHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: [{ id: '', title: 'Missing ID Task', completed: false }],
        onToggleTask: () => {},
      })
    );
    assert.match(
      noIdHtml,
      /aria-label="Mark &quot;Missing ID Task&quot; as completed"[^>]*disabled=""|disabled=""[^>]*aria-label="Mark &quot;Missing ID Task&quot; as completed"/
    );

    // Persian localization check for checkbox aria-labels
    const faHtml = renderToStaticMarkup(
      React.createElement(
        PreferencesContext.Provider,
        {
          value: {
            theme: 'dark',
            setTheme: () => {},
            language: 'fa',
            setLanguage: () => {},
            isRtl: true,
            t: TRANSLATIONS.fa,
          },
        },
        React.createElement(UpcomingTasksCard, {
          tasks: sampleTasks,
          onToggleTask: () => {},
        })
      )
    );
    assert.match(faHtml, /علامت‌گذاری «Task One» به عنوان تکمیل‌شده/);
    assert.match(faHtml, /علامت‌گذاری «Task Two» به عنوان در انتظار/);

    // DashboardPage wiring checks
    const dashboardPageSource = await fs.readFile(
      path.join(frontendRoot, 'src/pages/dashboard/DashboardPage.tsx'),
      'utf8'
    );
    assert.match(dashboardPageSource, /updateTaskStatus/);
    assert.match(dashboardPageSource, /applyTaskStatusUpdate/);
    assert.match(dashboardPageSource, /setTaskCompleted/);
    assert.match(dashboardPageSource, /pendingTaskStatusIdsRef/);
    assert.match(dashboardPageSource, /updatingTaskIds/);
    assert.match(dashboardPageSource, /taskStatusAbortRefs/);
    assert.match(dashboardPageSource, /handleToggleTask/);
    const togglePropMatches =
      dashboardPageSource.match(/onToggleTask=\{handleToggleTask\}/g) ?? [];
    assert.equal(
      togglePropMatches.length,
      2,
      'DashboardPage must wire onToggleTask to both Overview and Tasks views'
    );
    const updatingPropMatches =
      dashboardPageSource.match(/updatingTaskIds=\{updatingTaskIds\}/g) ?? [];
    assert.equal(
      updatingPropMatches.length,
      2,
      'DashboardPage must pass updatingTaskIds to both Overview and Tasks views'
    );
  });

  it('renders Edit and Delete actions on main Tasks only, populates EditTaskModal with editable checklist, renders DeleteTaskModal confirmation, and wires DashboardPage UI', async () => {
    const { UpcomingTasksCard } = upcomingTasksCardModule;
    const { EditTaskModal } = editTaskModalModule;
    const { DeleteTaskModal } = deleteTaskModalModule;
    const { PreferencesContext } = preferencesContextModule;
    const { TRANSLATIONS } = translationsModule;
    const { getTaskDisplayId, getTaskDisplayTitle, normalizeDisplayChecklist } =
      taskDisplayModule;

    // Pure task display helpers
    assert.equal(getTaskDisplayId({ id: '6753abc123def45678900001' }), '6753abc123def45678900001');
    assert.equal(getTaskDisplayId({ id: '', _id: '6753abc123def45678900002' }), '6753abc123def45678900002');
    assert.equal(getTaskDisplayId({ id: '   ' }), undefined);
    assert.equal(getTaskDisplayTitle({ title: '  Task A  ' }, 'Fallback'), 'Task A');
    assert.equal(getTaskDisplayTitle({ title: '   ' }, 'Fallback'), 'Fallback');
    assert.deepEqual(
      normalizeDisplayChecklist([
        'Step 1',
        { _id: 'c2', title: 'Step 2', isCompleted: true },
        { text: '  ' },
      ]),
      [
        { title: 'Step 1', isCompleted: false },
        { id: 'c2', title: 'Step 2', isCompleted: true },
      ]
    );

    const sampleTasks = [
      {
        id: '6753abc123def45678900001',
        title: 'Finalize API docs',
        description: 'Document endpoint payloads',
        checklist: [
          { id: 'c1', title: 'Draft request schema', isCompleted: false },
          { id: 'c2', title: 'Review examples', isCompleted: true },
        ],
        priority: 'high',
        completed: false,
      },
      {
        id: '',
        title: 'Task without ID',
        completed: false,
      },
    ];

    const cardHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: sampleTasks,
        onRequestEdit: () => {},
        onRequestDelete: () => {},
      })
    );

    assert.match(cardHtml, /df-task-actions/);
    assert.match(cardHtml, /df-task-edit-btn/);
    assert.match(cardHtml, /df-task-delete-btn/);
    assert.match(cardHtml, /aria-label="Edit task: Finalize API docs"/);
    assert.match(cardHtml, /aria-label="Delete task: Finalize API docs"/);
    assert.match(cardHtml, /df-priority-dot--high/);
    // Checklist items remain read-only with no edit or delete buttons
    const editButtons = cardHtml.match(/df-task-edit-btn/g) ?? [];
    const deleteButtons = cardHtml.match(/df-task-delete-btn/g) ?? [];
    assert.equal(editButtons.length, 2, 'Edit button must render once per main Task, never per checklist item');
    assert.equal(deleteButtons.length, 2, 'Delete button must render once per main Task, never per checklist item');
    // Task without ID disables main task edit/delete actions
    assert.match(
      cardHtml,
      /aria-label="Edit task: Task without ID"[^>]*disabled=""|disabled=""[^>]*aria-label="Edit task: Task without ID"/
    );
    assert.match(
      cardHtml,
      /aria-label="Delete task: Task without ID"[^>]*disabled=""|disabled=""[^>]*aria-label="Delete task: Task without ID"/
    );

    // Busy lock state when editing or deleting a specific task
    const busyEditHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: sampleTasks,
        onRequestEdit: () => {},
        onRequestDelete: () => {},
        editingTaskId: '6753abc123def45678900001',
      })
    );
    assert.match(
      busyEditHtml,
      /aria-label="Edit task: Finalize API docs"[^>]*aria-busy="true"/
    );
    assert.match(
      busyEditHtml,
      /aria-label="Edit task: Finalize API docs"[^>]*disabled=""|disabled=""[^>]*aria-label="Edit task: Finalize API docs"/
    );

    // Persian localization check for main Task actions
    const faCardHtml = renderToStaticMarkup(
      React.createElement(
        PreferencesContext.Provider,
        {
          value: {
            theme: 'dark',
            setTheme: () => {},
            language: 'fa',
            setLanguage: () => {},
            isRtl: true,
            t: TRANSLATIONS.fa,
          },
        },
        React.createElement(UpcomingTasksCard, {
          tasks: [sampleTasks[0]],
          onRequestEdit: () => {},
          onRequestDelete: () => {},
        })
      )
    );
    assert.match(faCardHtml, /ویرایش کار: Finalize API docs/);
    assert.match(faCardHtml, /حذف کار: Finalize API docs/);

    // EditTaskModal closed & open states
    const closedEditHtml = renderToStaticMarkup(
      React.createElement(EditTaskModal, {
        task: null,
        onClose: () => {},
        onSubmit: async () => {},
      })
    );
    assert.equal(closedEditHtml, '');

    const openEditHtml = renderToStaticMarkup(
      React.createElement(EditTaskModal, {
        task: sampleTasks[0],
        onClose: () => {},
        onSubmit: async () => {},
      })
    );
    assert.match(openEditHtml, /role="dialog"/);
    assert.match(openEditHtml, /aria-modal="true"/);
    assert.match(openEditHtml, /df-modal--task/);
    assert.match(openEditHtml, />Edit Task</);
    assert.match(openEditHtml, /name="title"[^>]*value="Finalize API docs"|value="Finalize API docs"[^>]*name="title"/);
    assert.match(openEditHtml, /<textarea[^>]*name="description"[^>]*>Document endpoint payloads<\/textarea>/);
    assert.match(openEditHtml, /name="checklistItem"/);
    assert.match(openEditHtml, /df-task-checklist-add-btn/);
    assert.match(openEditHtml, /df-task-modal-checklist/);
    assert.match(openEditHtml, /value="Draft request schema"/);
    assert.match(openEditHtml, /value="Review examples"/);
    assert.match(
      openEditHtml,
      /aria-checked="false"[^>]*aria-label="Toggle checklist item: Draft request schema"/
    );
    assert.match(
      openEditHtml,
      /aria-checked="true"[^>]*class="df-task-checkbox df-task-checkbox--checked"[^>]*aria-label="Toggle checklist item: Review examples"/
    );
    assert.match(
      openEditHtml,
      /class="df-task-modal-checklist-item-input df-task-modal-checklist-item-input--done"[^>]*value="Review examples"/
    );
    assert.match(openEditHtml, /aria-label="Remove checklist item: Draft request schema"/);
    assert.match(openEditHtml, /aria-label="Remove checklist item: Review examples"/);
    assert.match(openEditHtml, /1\/2/);
    assert.match(openEditHtml, />Save Changes</);
    assert.match(openEditHtml, />Cancel</);

    // EditTaskModal with no checklist still shows editable checklist controls to add items
    const noChecklistEditHtml = renderToStaticMarkup(
      React.createElement(EditTaskModal, {
        task: { id: 't_empty', title: 'Simple task', description: '' },
        onClose: () => {},
        onSubmit: async () => {},
      })
    );
    assert.match(noChecklistEditHtml, /name="checklistItem"/);
    assert.match(noChecklistEditHtml, /df-task-checklist-add-btn/);
    assert.match(noChecklistEditHtml, /No checklist items added yet\./);
    assert.match(noChecklistEditHtml, />0<\/span>/);

    // Persian localization check for EditTaskModal with checklist
    const faEditHtml = renderToStaticMarkup(
      React.createElement(
        PreferencesContext.Provider,
        {
          value: {
            theme: 'dark',
            setTheme: () => {},
            language: 'fa',
            setLanguage: () => {},
            isRtl: true,
            t: TRANSLATIONS.fa,
          },
        },
        React.createElement(EditTaskModal, {
          task: sampleTasks[0],
          onClose: () => {},
          onSubmit: async () => {},
        })
      )
    );
    assert.match(faEditHtml, />ویرایش کار</);
    assert.match(faEditHtml, /۱ از ۲/);
    assert.match(faEditHtml, />ذخیره تغییرات</);

    // DeleteTaskModal closed & open states
    const closedDeleteHtml = renderToStaticMarkup(
      React.createElement(DeleteTaskModal, {
        task: null,
        onClose: () => {},
        onConfirm: async () => {},
      })
    );
    assert.equal(closedDeleteHtml, '');

    const openDeleteHtml = renderToStaticMarkup(
      React.createElement(DeleteTaskModal, {
        task: sampleTasks[0],
        onClose: () => {},
        onConfirm: async () => {},
      })
    );
    assert.match(openDeleteHtml, /role="dialog"/);
    assert.match(openDeleteHtml, /aria-modal="true"/);
    assert.match(openDeleteHtml, /df-modal--danger/);
    assert.match(openDeleteHtml, /df-modal-submit--danger/);
    assert.match(openDeleteHtml, />Delete Task</);
    assert.match(openDeleteHtml, /Finalize API docs/);
    assert.match(openDeleteHtml, />Cancel</);
    assert.equal(/<input\b/i.test(openDeleteHtml), false);

    assert.ok(TRANSLATIONS.en.editTaskModal.submit);
    assert.ok(TRANSLATIONS.fa.editTaskModal.submit);
    assert.ok(TRANSLATIONS.en.deleteTaskModal.confirm);
    assert.ok(TRANSLATIONS.fa.deleteTaskModal.confirm);
    assert.ok(TRANSLATIONS.en.states.taskUpdatedPrefix);
    assert.ok(TRANSLATIONS.en.states.taskUpdatedSuffix);
    assert.ok(TRANSLATIONS.fa.states.taskUpdatedPrefix);
    assert.ok(TRANSLATIONS.fa.states.taskUpdatedSuffix);
    assert.ok(TRANSLATIONS.en.states.taskDeletedPrefix);
    assert.ok(TRANSLATIONS.en.states.taskDeletedSuffix);
    assert.ok(TRANSLATIONS.fa.states.taskDeletedPrefix);
    assert.ok(TRANSLATIONS.fa.states.taskDeletedSuffix);
    assert.ok(TRANSLATIONS.en.states.taskEditUnavailable);
    assert.ok(TRANSLATIONS.fa.states.taskEditUnavailable);
    assert.ok(TRANSLATIONS.en.states.taskDeleteUnavailable);
    assert.ok(TRANSLATIONS.fa.states.taskDeleteUnavailable);

    // DashboardPage wiring checks for task edit (API-wired) & task delete (API-wired)
    const dashboardPageSource = await fs.readFile(
      path.join(frontendRoot, 'src/pages/dashboard/DashboardPage.tsx'),
      'utf8'
    );
    assert.match(dashboardPageSource, /EditTaskModal/);
    assert.match(dashboardPageSource, /DeleteTaskModal/);
    assert.match(dashboardPageSource, /updateTask/);
    assert.match(dashboardPageSource, /applyTaskUpdate/);
    assert.match(dashboardPageSource, /setEditingTaskId/);
    assert.match(dashboardPageSource, /updateTaskAbortRef/);
    assert.match(dashboardPageSource, /handleRequestEditTask/);
    assert.match(dashboardPageSource, /handleUpdateTask/);
    assert.match(dashboardPageSource, /handleRequestDeleteTask/);
    assert.match(dashboardPageSource, /taskUpdatedPrefix/);
    assert.match(dashboardPageSource, /taskUpdatedSuffix/);
    assert.equal(/taskEditUnavailable/.test(dashboardPageSource), false);
    assert.equal(
      (dashboardPageSource.match(/onRequestEdit=\{handleRequestEditTask\}/g) ?? []).length,
      2,
      'DashboardPage must wire onRequestEdit to both Overview and Tasks views'
    );
    assert.equal(
      (dashboardPageSource.match(/onRequestDelete=\{handleRequestDeleteTask\}/g) ?? []).length,
      2,
      'DashboardPage must wire onRequestDelete to both Overview and Tasks views'
    );

    const taskServiceSource = await fs.readFile(
      path.join(frontendRoot, 'src/services/taskService.ts'),
      'utf8'
    );
    assert.match(taskServiceSource, /export async function updateTask\b/);
    assert.match(taskServiceSource, /export function applyTaskUpdate\b/);
    assert.match(taskServiceSource, /export async function deleteTask\b/);
    assert.match(taskServiceSource, /export function removeTaskFromList\b/);

    const editTaskModalSource = await fs.readFile(
      path.join(frontendRoot, 'src/components/dashboard/EditTaskModal.tsx'),
      'utf8'
    );
    const deleteTaskModalSource = await fs.readFile(
      path.join(frontendRoot, 'src/components/dashboard/DeleteTaskModal.tsx'),
      'utf8'
    );
    for (const src of [editTaskModalSource, deleteTaskModalSource]) {
      assert.equal(/apiClient|\bfetch\(|axios\.(put|patch|delete|post)/.test(src), false);
    }

    const dashboardCss = await fs.readFile(
      path.join(frontendRoot, 'src/styles/dashboard.css'),
      'utf8'
    );
    assert.match(dashboardCss, /\.df-task-actions/);
    assert.match(dashboardCss, /\.df-task-edit-btn/);
    assert.match(dashboardCss, /\.df-task-delete-btn/);
    assert.match(dashboardCss, /\.df-task-modal-checklist-row/);
  });

  it('manages editable checklist draft state cleanly across edit, add, delete, toggle, cancel, and save without cross-item interference', () => {
    const {
      addDraftChecklistItem,
      createDraftChecklistItems,
      removeDraftChecklistItem,
      serializeDraftChecklist,
      toggleDraftChecklistItem,
      updateDraftChecklistItemTitle,
    } = taskDisplayModule;
    const { applyTaskUpdate } = taskServiceModule;

    const originalTask = {
      id: 'task_edit_1',
      title: 'Original title',
      description: 'Original description',
      checklist: [
        { _id: 'chk_a', title: 'Keep completed', isCompleted: true },
        { _id: 'chk_b', title: 'Will be edited', isCompleted: false },
        { _id: 'chk_c', title: 'Will be deleted', isCompleted: true },
      ],
      completed: false,
      priority: 'high',
      project: 'DevFlow Core',
    };

    // 1. Populate draft checklist preserving initial completion statuses
    let draft = createDraftChecklistItems(originalTask.checklist);
    assert.deepEqual(draft, [
      { id: 'init_chk_0', title: 'Keep completed', isCompleted: true },
      { id: 'init_chk_1', title: 'Will be edited', isCompleted: false },
      { id: 'init_chk_2', title: 'Will be deleted', isCompleted: true },
    ]);

    // 2. Edit item 1 title -> preserves its isCompleted (false) and leaves items 0 and 2 untouched
    draft = updateDraftChecklistItemTitle(draft, 'init_chk_1', 'Edited item title');
    assert.deepEqual(draft, [
      { id: 'init_chk_0', title: 'Keep completed', isCompleted: true },
      { id: 'init_chk_1', title: 'Edited item title', isCompleted: false },
      { id: 'init_chk_2', title: 'Will be deleted', isCompleted: true },
    ]);

    // 3. Edit item 0 title -> preserves its isCompleted (true)
    draft = updateDraftChecklistItemTitle(draft, 'init_chk_0', '  Keep completed edited  ');
    assert.equal(draft[0].isCompleted, true);

    // 4. Toggle completion status on item 1 -> flips only item 1
    draft = toggleDraftChecklistItem(draft, 'init_chk_1');
    assert.deepEqual(draft, [
      { id: 'init_chk_0', title: '  Keep completed edited  ', isCompleted: true },
      { id: 'init_chk_1', title: 'Edited item title', isCompleted: true },
      { id: 'init_chk_2', title: 'Will be deleted', isCompleted: true },
    ]);

    // 5. Delete item 2 -> removes only item 2
    draft = removeDraftChecklistItem(draft, 'init_chk_2');
    assert.deepEqual(draft, [
      { id: 'init_chk_0', title: '  Keep completed edited  ', isCompleted: true },
      { id: 'init_chk_1', title: 'Edited item title', isCompleted: true },
    ]);

    // 6. Add new item -> rejects empty/whitespace, adds non-empty as incomplete
    const beforeEmptyAdd = draft;
    draft = addDraftChecklistItem(draft, '   ', 'chk_empty');
    assert.deepEqual(draft, beforeEmptyAdd);
    draft = addDraftChecklistItem(draft, '  New checklist item  ', 'chk_1');
    assert.deepEqual(draft, [
      { id: 'init_chk_0', title: '  Keep completed edited  ', isCompleted: true },
      { id: 'init_chk_1', title: 'Edited item title', isCompleted: true },
      { id: 'chk_1', title: 'New checklist item', isCompleted: false },
    ]);

    // 7. Cleared item title is filtered out on serialize (prevents empty checklist items)
    const withCleared = updateDraftChecklistItemTitle(draft, 'init_chk_1', '   ');
    assert.deepEqual(serializeDraftChecklist(withCleared), [
      { title: 'Keep completed edited', isCompleted: true },
      { title: 'New checklist item', isCompleted: false },
    ]);

    // 8. Cancel discards unsaved draft changes: originalTask & checklist were never mutated
    assert.deepEqual(originalTask.checklist, [
      { _id: 'chk_a', title: 'Keep completed', isCompleted: true },
      { _id: 'chk_b', title: 'Will be edited', isCompleted: false },
      { _id: 'chk_c', title: 'Will be deleted', isCompleted: true },
    ]);

    // 9. Saving applies confirmed update cleanly while preserving unrelated metadata
    const serialized = serializeDraftChecklist(draft);
    const updatedTask = applyTaskUpdate(originalTask, {
      id: 'task_edit_1',
      title: 'Updated task title',
      description: 'Updated description',
      checklist: serialized,
    });
    assert.deepEqual(updatedTask, {
      id: 'task_edit_1',
      title: 'Updated task title',
      description: 'Updated description',
      checklist: [
        { title: 'Keep completed edited', isCompleted: true },
        { title: 'Edited item title', isCompleted: true },
        { title: 'New checklist item', isCompleted: false },
      ],
      completed: false,
      priority: 'high',
      project: 'DevFlow Core',
    });
  });

  it('removes a deleted task and its checklist items immediately from UI state without affecting other tasks and wires DashboardPage deletion flow', async () => {
    const { UpcomingTasksCard } = upcomingTasksCardModule;
    const { WelcomeOverviewCard } = welcomeOverviewCardModule;
    const { removeTaskFromList } = taskServiceModule;

    const initialTasks = [
      {
        id: '6753abc123def45678901001',
        title: 'Task To Delete',
        description: 'Will be removed',
        checklist: [
          { id: 'c_del_1', title: 'Deleted checklist item 1', isCompleted: false },
          { id: 'c_del_2', title: 'Deleted checklist item 2', isCompleted: true },
        ],
        completed: false,
      },
      {
        id: '6753abc123def45678901002',
        title: 'Task To Preserve',
        description: 'Remains unaffected',
        checklist: [
          { id: 'c_keep_1', title: 'Preserved checklist item 1', isCompleted: false },
          { id: 'c_keep_2', title: 'Preserved checklist item 2', isCompleted: true },
        ],
        completed: false,
      },
    ];

    const deletingHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: initialTasks,
        onRequestEdit: () => {},
        onRequestDelete: () => {},
        deletingTaskId: '6753abc123def45678901001',
      })
    );
    assert.match(
      deletingHtml,
      /aria-label="Delete task: Task To Delete"[^>]*aria-busy="true"/
    );
    assert.match(
      deletingHtml,
      /aria-label="Delete task: Task To Delete"[^>]*disabled=""|disabled=""[^>]*aria-label="Delete task: Task To Delete"/
    );
    assert.match(deletingHtml, /Deleted checklist item 1/);
    assert.match(deletingHtml, /Preserved checklist item 1/);

    const remainingTasks = removeTaskFromList(
      initialTasks,
      '6753abc123def45678901001'
    );
    assert.equal(remainingTasks.length, 1);
    assert.strictEqual(remainingTasks[0], initialTasks[1]);
    assert.strictEqual(remainingTasks[0].checklist, initialTasks[1].checklist);

    const afterDeleteCardHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: remainingTasks,
        onRequestEdit: () => {},
        onRequestDelete: () => {},
      })
    );
    assert.equal(/Task To Delete/.test(afterDeleteCardHtml), false);
    assert.equal(/Deleted checklist item 1/.test(afterDeleteCardHtml), false);
    assert.equal(/Deleted checklist item 2/.test(afterDeleteCardHtml), false);
    assert.match(afterDeleteCardHtml, /Task To Preserve/);
    assert.match(afterDeleteCardHtml, /Preserved checklist item 1/);
    assert.match(afterDeleteCardHtml, /Preserved checklist item 2/);
    assert.match(afterDeleteCardHtml, /1\/2/);

    const afterDeleteWelcomeHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/dashboard'] },
        React.createElement(WelcomeOverviewCard, {
          user: { name: 'Alex Morgan' },
          projects: [],
          tasks: remainingTasks,
          activities: [],
          statusFilter: 'all',
          onStatusFilterChange: () => {},
        })
      )
    );
    assert.match(afterDeleteWelcomeHtml, /1 pending/);
    assert.equal(/Task To Delete/.test(afterDeleteWelcomeHtml), false);

    const dashboardPageSource = await fs.readFile(
      path.join(frontendRoot, 'src/pages/dashboard/DashboardPage.tsx'),
      'utf8'
    );
    assert.match(dashboardPageSource, /deleteTask/);
    assert.match(dashboardPageSource, /removeTaskFromList/);
    assert.match(dashboardPageSource, /setDeletingTaskId/);
    assert.match(dashboardPageSource, /deleteTaskAbortRef/);
    assert.match(dashboardPageSource, /handleDeleteTask/);
    assert.match(dashboardPageSource, /taskDeleteErrorMessages/);
    assert.match(dashboardPageSource, /taskDeletedPrefix/);
    assert.match(dashboardPageSource, /taskDeletedSuffix/);
    assert.equal(/taskDeleteUnavailable/.test(dashboardPageSource), false);
    assert.equal(
      (dashboardPageSource.match(/deletingTaskId=\{deletingTaskId\}/g) ?? []).length,
      2,
      'DashboardPage must pass deletingTaskId to both Overview and Tasks views'
    );
  });

  it('renders interactive checklist checkboxes with per-item loading, optimistic helpers, rollback safety, EN/FA labels, and DashboardPage wiring across all views', async () => {
    const { UpcomingTasksCard } = upcomingTasksCardModule;
    const { EditTaskModal } = editTaskModalModule;
    const { PreferencesContext } = preferencesContextModule;
    const { TRANSLATIONS } = translationsModule;
    const {
      normalizeDisplayChecklist,
      setDraftChecklistItemCompleted,
    } = taskDisplayModule;
    const {
      applyChecklistStatusUpdate,
      getChecklistItemUpdateKey,
      setChecklistItemCompleted,
    } = taskServiceModule;

    // normalizeDisplayChecklist trims IDs and falls back from empty id to _id
    assert.deepEqual(
      normalizeDisplayChecklist([
        { id: '', _id: '  chk_mongo_1  ', title: 'Trimmed ID item', isCompleted: true },
        { id: '   ', title: 'No valid ID item', isCompleted: false },
      ]),
      [
        { id: 'chk_mongo_1', title: 'Trimmed ID item', isCompleted: true },
        { id: undefined, title: 'No valid ID item', isCompleted: false },
      ]
    );

    const sampleTasks = [
      {
        id: '6753abc123def45678902001',
        title: 'Task Alpha',
        description: 'With two checklist items',
        checklist: [
          { _id: 'chk_1', title: 'First checklist item', isCompleted: false },
          { _id: 'chk_2', title: 'Second checklist item', isCompleted: true },
        ],
        completed: false,
      },
      {
        id: '6753abc123def45678902002',
        title: 'Task Beta',
        description: 'Separate task checklist',
        checklist: [
          { _id: 'chk_3', title: 'Third checklist item', isCompleted: false },
        ],
        completed: false,
      },
    ];

    // Interactive checklist checkboxes render in UpcomingTasksCard
    const interactiveHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: sampleTasks,
        onToggleTask: () => {},
        onToggleChecklistItem: () => {},
      })
    );
    assert.match(
      interactiveHtml,
      /aria-checked="false" aria-busy="false" class="df-task-checkbox df-task-checklist-checkbox" aria-label="Mark checklist item &quot;First checklist item&quot; as completed"/
    );
    assert.match(
      interactiveHtml,
      /aria-checked="true" aria-busy="false" class="df-task-checkbox df-task-checklist-checkbox df-task-checkbox--checked" aria-label="Mark checklist item &quot;Second checklist item&quot; as pending"/
    );
    assert.match(
      interactiveHtml,
      /class="df-task-checklist-preview-item df-task-checklist-preview-item--done"[^>]*><button[^>]*aria-label="Mark checklist item &quot;Second checklist item&quot; as pending"/
    );

    // Per-item loading state: toggling chk_1 disables and spins ONLY chk_1; chk_2 and chk_3 remain interactive
    const loadingChecklistHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: sampleTasks,
        onToggleTask: () => {},
        onToggleChecklistItem: () => {},
        updatingChecklistItemKeys: new Set([
          getChecklistItemUpdateKey('6753abc123def45678902001', 'chk_1'),
        ]),
      })
    );
    assert.match(
      loadingChecklistHtml,
      /aria-busy="true" class="df-task-checkbox df-task-checklist-checkbox df-task-checkbox--loading" disabled="" aria-label="Mark checklist item &quot;First checklist item&quot; as completed"><svg[^>]*df-task-checkbox-spinner/
    );
    assert.equal(
      /aria-label="Mark checklist item &quot;Second checklist item&quot; as pending"[^>]*disabled=""|disabled=""[^>]*aria-label="Mark checklist item &quot;Second checklist item&quot; as pending"/.test(
        loadingChecklistHtml
      ),
      false
    );
    assert.equal(
      /aria-label="Mark checklist item &quot;Third checklist item&quot; as completed"[^>]*disabled=""|disabled=""[^>]*aria-label="Mark checklist item &quot;Third checklist item&quot; as completed"/.test(
        loadingChecklistHtml
      ),
      false
    );

    // Missing checklist ID disables only that item's checkbox
    const missingItemIdHtml = renderToStaticMarkup(
      React.createElement(UpcomingTasksCard, {
        tasks: [
          {
            id: 'task_has_id',
            title: 'Mixed checklist IDs',
            checklist: [
              { title: 'String-like item without ID', isCompleted: false },
              { _id: 'chk_valid', title: 'Item with ID', isCompleted: false },
            ],
            completed: false,
          },
        ],
        onToggleChecklistItem: () => {},
      })
    );
    assert.match(
      missingItemIdHtml,
      /disabled="" aria-label="Mark checklist item &quot;String-like item without ID&quot; as completed"/
    );
    assert.equal(
      /disabled=""[^>]*aria-label="Mark checklist item &quot;Item with ID&quot; as completed"/.test(
        missingItemIdHtml
      ),
      false
    );

    // Persian localization for checklist checkboxes and error messages
    const faHtml = renderToStaticMarkup(
      React.createElement(
        PreferencesContext.Provider,
        {
          value: {
            theme: 'dark',
            setTheme: () => {},
            language: 'fa',
            setLanguage: () => {},
            isRtl: true,
            t: TRANSLATIONS.fa,
          },
        },
        React.createElement(UpcomingTasksCard, {
          tasks: sampleTasks,
          onToggleChecklistItem: () => {},
        })
      )
    );
    assert.match(faHtml, /علامت‌گذاری مورد چک‌لیست «First checklist item» به عنوان تکمیل‌شده/);
    assert.match(faHtml, /علامت‌گذاری مورد چک‌لیست «Second checklist item» به عنوان در انتظار/);
    assert.ok(TRANSLATIONS.en.tasksCard.checklistUpdateErrorFallback);
    assert.ok(TRANSLATIONS.fa.tasksCard.checklistUpdateErrorFallback);
    assert.ok(TRANSLATIONS.en.tasksCard.checklistNotFoundError);
    assert.ok(TRANSLATIONS.fa.tasksCard.checklistNotFoundError);

    // Optimistic update + backend reconciliation + failure rollback leave sibling items untouched
    const optimisticTask = setChecklistItemCompleted(sampleTasks[0], 'chk_1', true);
    assert.equal(optimisticTask.checklist[0].isCompleted, true);
    assert.strictEqual(optimisticTask.checklist[1], sampleTasks[0].checklist[1]);

    const reconciledTask = applyChecklistStatusUpdate(
      optimisticTask,
      {
        taskId: '6753abc123def45678902001',
        checklistId: 'chk_1',
        isCompleted: true,
        updatedAt: '2026-12-18T15:00:00.000Z',
      },
      'chk_1'
    );
    assert.equal(reconciledTask.checklist[0].isCompleted, true);
    assert.equal(reconciledTask.updatedAt, '2026-12-18T15:00:00.000Z');
    assert.strictEqual(reconciledTask.checklist[1], sampleTasks[0].checklist[1]);

    const revertedTask = setChecklistItemCompleted(optimisticTask, 'chk_1', false);
    assert.equal(revertedTask.checklist[0].isCompleted, false);
    assert.strictEqual(revertedTask.checklist[1], sampleTasks[0].checklist[1]);

    // Draft checklist helper sets a single item without affecting siblings
    const draftItems = [
      { id: 'init_chk_0', title: 'Draft 1', isCompleted: false },
      { id: 'init_chk_1', title: 'Draft 2', isCompleted: true },
    ];
    const updatedDraft = setDraftChecklistItemCompleted(draftItems, 'init_chk_0', true);
    assert.equal(updatedDraft[0].isCompleted, true);
    assert.strictEqual(updatedDraft[1], draftItems[1]);

    // EditTaskModal supports onToggleChecklistStatus cleanly
    const editWithChecklistToggleHtml = renderToStaticMarkup(
      React.createElement(EditTaskModal, {
        task: sampleTasks[0],
        onClose: () => {},
        onSubmit: async () => {},
        onToggleChecklistStatus: async () => ({
          status: 'succeeded',
          checklistStatus: { checklistId: 'chk_1', isCompleted: true },
        }),
      })
    );
    assert.match(editWithChecklistToggleHtml, /aria-label="Toggle checklist item: First checklist item"/);

    // DashboardPage wiring checks across Overview, Tasks, and EditTaskModal
    const dashboardPageSource = await fs.readFile(
      path.join(frontendRoot, 'src/pages/dashboard/DashboardPage.tsx'),
      'utf8'
    );
    assert.match(dashboardPageSource, /updateChecklistItemStatus/);
    assert.match(dashboardPageSource, /applyChecklistStatusUpdate/);
    assert.match(dashboardPageSource, /setChecklistItemCompleted/);
    assert.match(dashboardPageSource, /handleToggleChecklistItem/);
    assert.match(dashboardPageSource, /updatingChecklistItemKeys/);
    assert.match(dashboardPageSource, /pendingChecklistStatusKeysRef/);
    assert.match(dashboardPageSource, /checklistStatusAbortRefs/);
    assert.match(dashboardPageSource, /checklistUpdateErrorMessages/);
    assert.match(
      dashboardPageSource,
      /onToggleChecklistStatus=\{handleToggleChecklistItem\}/
    );
    assert.equal(
      (dashboardPageSource.match(/onToggleChecklistItem=\{handleToggleChecklistItem\}/g) ?? [])
        .length,
      2,
      'DashboardPage must pass onToggleChecklistItem to both Overview and Tasks views'
    );
    assert.equal(
      (
        dashboardPageSource.match(
          /updatingChecklistItemKeys=\{updatingChecklistItemKeys\}/g
        ) ?? []
      ).length,
      2,
      'DashboardPage must pass updatingChecklistItemKeys to both Overview and Tasks views'
    );

    const dashboardCss = await fs.readFile(
      path.join(frontendRoot, 'src/styles/dashboard.css'),
      'utf8'
    );
    assert.match(dashboardCss, /\.df-task-checklist-checkbox/);
    assert.match(dashboardCss, /\.df-task-checklist-item-label/);
  });
});
