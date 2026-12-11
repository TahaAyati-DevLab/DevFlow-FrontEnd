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
let upcomingTasksCardModule;
let welcomeOverviewCardModule;
let createMenuModule;
let translationsModule;
let preferencesContextModule;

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
  });
});
