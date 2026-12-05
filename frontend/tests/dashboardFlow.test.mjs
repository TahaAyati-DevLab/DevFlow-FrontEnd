import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const frontendRoot = path.resolve(import.meta.dirname, '..');
const srcRoot = path.join(frontendRoot, 'src');

let viteServer;
let apiClientModule;
let authServiceModule;
let dashboardServiceModule;
let loginPageModule;
let dashboardPageModule;
let notFoundPageModule;
let mainLayoutModule;
let statCardsModule;
let projectCardModule;
let taskThroughputModule;
let upcomingTasksModule;
let recentActivityModule;

async function collectSourceFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectSourceFiles(fullPath)));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

describe('DevFlow dashboard access flow', () => {
  before(async () => {
    viteServer = await createServer({
      root: frontendRoot,
      logLevel: 'silent',
      server: { middlewareMode: true },
      appType: 'custom',
    });

    apiClientModule = await viteServer.ssrLoadModule('/src/services/apiClient.ts');
    authServiceModule = await viteServer.ssrLoadModule('/src/services/authService.ts');
    dashboardServiceModule = await viteServer.ssrLoadModule('/src/services/dashboardService.ts');
    loginPageModule = await viteServer.ssrLoadModule('/src/pages/auth/LoginPage.tsx');
    dashboardPageModule = await viteServer.ssrLoadModule('/src/pages/dashboard/DashboardPage.tsx');
    notFoundPageModule = await viteServer.ssrLoadModule('/src/pages/error/NotFoundPage.tsx');
    mainLayoutModule = await viteServer.ssrLoadModule('/src/layouts/MainLayout.tsx');
    statCardsModule = await viteServer.ssrLoadModule('/src/components/dashboard/StatCards.tsx');
    projectCardModule = await viteServer.ssrLoadModule('/src/components/dashboard/ProjectCard.tsx');
    taskThroughputModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/TaskThroughputCard.tsx'
    );
    upcomingTasksModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/UpcomingTasksCard.tsx'
    );
    recentActivityModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/RecentActivityCard.tsx'
    );
  });

  after(async () => {
    await viteServer?.close();
  });

  it('configures apiClient with /api baseURL and withCredentials: true', () => {
    const { apiClient } = apiClientModule;
    assert.equal(apiClient.defaults.baseURL, '/api');
    assert.equal(apiClient.defaults.withCredentials, true);
  });

  it('sends POST /api/auth/login with withCredentials: true', async () => {
    const { apiClient } = apiClientModule;
    const { loginUser } = authServiceModule;
    const originalAdapter = apiClient.defaults.adapter;
    const capturedRequests = [];

    apiClient.defaults.adapter = async (config) => {
      capturedRequests.push(config);
      return {
        data: { message: 'Login successful' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    try {
      const response = await loginUser({
        email: 'alex@devflow.io',
        password: 'secret-password',
      });

      assert.equal(capturedRequests.length, 1);
      assert.equal(capturedRequests[0].method, 'post');
      assert.equal(capturedRequests[0].baseURL, '/api');
      assert.equal(capturedRequests[0].url, '/auth/login');
      assert.equal(capturedRequests[0].withCredentials, true);
      assert.equal(response.message, 'Login successful');
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('sends GET /api/dashboard with withCredentials: true and returns backend data unmodified', async () => {
    const { apiClient } = apiClientModule;
    const { getDashboardData } = dashboardServiceModule;
    const originalAdapter = apiClient.defaults.adapter;
    const capturedRequests = [];

    const backendPayload = {
      message: 'Workspace synced',
      user: {
        id: 'usr_42',
        name: 'Alex Morgan',
        username: 'alexm',
        email: 'alex@devflow.io',
      },
      stats: {
        totalProjects: 3,
        completedTasks: 18,
        inProgressCount: 4,
        completionRate: 82,
        teamVelocity: '34 pts',
      },
      projects: [
        {
          id: 'proj_1',
          name: 'DevFlow Core',
          description: 'Core workflow engine',
          category: 'Platform',
          status: 'on-track',
          completedTasks: 10,
          totalTasks: 12,
          members: ['AM', 'JL'],
          updatedAt: '2h ago',
          branch: 'main',
        },
      ],
      tasks: [
        {
          id: 'task_1',
          title: 'Finalize session endpoint',
          project: 'DevFlow Core',
          priority: 'high',
          dueLabel: 'Today',
          completed: false,
        },
      ],
      activities: [
        {
          id: 'act_1',
          actor: 'Alex Morgan',
          actorInitials: 'AM',
          action: 'deployed',
          target: 'v2.4.0',
          project: 'DevFlow Core',
          timestamp: '10m ago',
          type: 'deploy',
        },
      ],
      weeklyThroughput: [{ day: 'Mon', completed: 4, planned: 5 }],
      teamMembers: [
        {
          id: 'tm_1',
          name: 'Alex Morgan',
          handle: '@alexm',
          role: 'Staff Engineer',
          status: 'online',
          activeTasks: 3,
        },
      ],
    };

    apiClient.defaults.adapter = async (config) => {
      capturedRequests.push(config);
      return {
        data: backendPayload,
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    try {
      const data = await getDashboardData();

      assert.equal(capturedRequests.length, 1);
      assert.equal(capturedRequests[0].method, 'get');
      assert.equal(capturedRequests[0].baseURL, '/api');
      assert.equal(capturedRequests[0].url, '/dashboard');
      assert.equal(capturedRequests[0].withCredentials, true);

      assert.equal(data.message, 'Workspace synced');
      assert.deepEqual(data.user, backendPayload.user);
      assert.deepEqual(data.stats, backendPayload.stats);
      assert.deepEqual(data.projects, backendPayload.projects);
      assert.deepEqual(data.tasks, backendPayload.tasks);
      assert.deepEqual(data.activities, backendPayload.activities);
      assert.deepEqual(data.weeklyThroughput, backendPayload.weeklyThroughput);
      assert.deepEqual(data.teamMembers, backendPayload.teamMembers);
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('supports wrapped { success, data } backend payloads without inventing missing fields', () => {
    const { parseDashboardResponse } = dashboardServiceModule;

    const parsed = parseDashboardResponse({
      success: true,
      message: 'Loaded',
      data: {
        user: {
          username: 'minimal_user',
        },
        projects: [],
      },
    });

    assert.equal(parsed.message, 'Loaded');
    assert.deepEqual(parsed.user, { username: 'minimal_user' });
    assert.equal(parsed.stats.totalProjects, undefined);
    assert.equal(parsed.stats.completedTasks, undefined);
    assert.deepEqual(parsed.projects, []);
    assert.deepEqual(parsed.tasks, []);
    assert.deepEqual(parsed.activities, []);
    assert.deepEqual(parsed.weeklyThroughput, []);
    assert.deepEqual(parsed.teamMembers, []);
  });

  it('surfaces backend error messages on HTTP errors, { success: false }, and invalid payloads', async () => {
    const { apiClient, parseBackendError } = apiClientModule;
    const { getDashboardData } = dashboardServiceModule;
    const { AxiosError } = await viteServer.ssrLoadModule('axios');
    const originalAdapter = apiClient.defaults.adapter;

    apiClient.defaults.adapter = async (config) => {
      throw new AxiosError(
        'Request failed with status code 401',
        'ERR_BAD_REQUEST',
        config,
        {},
        {
          data: { success: false, message: 'Session expired. Please sign in again.' },
          status: 401,
          statusText: 'Unauthorized',
          headers: {},
          config,
        }
      );
    };

    try {
      await assert.rejects(
        () => getDashboardData(),
        (err) => {
          const parsed = parseBackendError(err);
          assert.equal(parsed.statusCode, 401);
          assert.equal(parsed.hasServerMessage, true);
          assert.equal(parsed.message, 'Session expired. Please sign in again.');
          return true;
        }
      );

      apiClient.defaults.adapter = async (config) => ({
        data: { success: false, message: 'Access denied by server policy.' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      });

      await assert.rejects(
        () => getDashboardData(),
        (err) => {
          assert.equal(err.message, 'Access denied by server policy.');
          return true;
        }
      );

      apiClient.defaults.adapter = async (config) => ({
        data: '<!doctype html><html></html>',
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      });

      await assert.rejects(
        () => getDashboardData(),
        (err) => {
          assert.equal(err.message, 'Invalid dashboard response returned by the server.');
          return true;
        }
      );
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('renders LoginPage, DashboardPage loading state, MainLayout cards, and NotFoundPage without frontend auth state', () => {
    const { LoginPage } = loginPageModule;
    const { DashboardPage } = dashboardPageModule;
    const { NotFoundPage } = notFoundPageModule;
    const { MainLayout } = mainLayoutModule;
    const { StatCards } = statCardsModule;
    const { ProjectCard } = projectCardModule;
    const { TaskThroughputCard } = taskThroughputModule;
    const { UpcomingTasksCard } = upcomingTasksModule;
    const { RecentActivityCard } = recentActivityModule;

    const loginHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/login'] },
        React.createElement(LoginPage)
      )
    );
    assert.match(loginHtml, /Welcome back/);
    assert.match(loginHtml, /Sign in/);

    const dashboardLoadingHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/dashboard'] },
        React.createElement(DashboardPage)
      )
    );
    assert.match(dashboardLoadingHtml, /Loading dashboard/);
    assert.match(dashboardLoadingHtml, /Retrieving your workspace data from the server/);

    const layoutWithDataHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/dashboard'] },
        React.createElement(
          MainLayout,
          {
            user: {
              id: 'usr_1',
              name: 'Alex Morgan',
              username: 'alexm',
              email: 'alex@devflow.io',
            },
          },
          React.createElement(StatCards, {
            totalProjects: 4,
            completedTasks: 27,
            inProgressCount: 6,
            completionRate: 84,
            teamVelocity: '38 pts',
          }),
          React.createElement(ProjectCard, {
            project: {
              id: 'p1',
              name: 'DevFlow API',
              description: 'Backend API',
              category: 'Platform',
              status: 'on-track',
              completedTasks: 5,
              totalTasks: 10,
              members: ['AM'],
              updatedAt: '5m ago',
              branch: 'main',
            },
          }),
          React.createElement(TaskThroughputCard, {
            data: [{ day: 'Mon', completed: 3, planned: 4 }],
          }),
          React.createElement(UpcomingTasksCard, {
            tasks: [
              {
                id: 't1',
                title: 'Review PR',
                project: 'DevFlow API',
                priority: 'high',
                dueLabel: 'Today',
                completed: false,
              },
            ],
          }),
          React.createElement(RecentActivityCard, {
            activities: [
              {
                id: 'a1',
                actor: 'Alex Morgan',
                actorInitials: 'AM',
                action: 'merged',
                target: '#12',
                project: 'DevFlow API',
                timestamp: '1m ago',
                type: 'merge',
              },
            ],
          })
        )
      )
    );
    assert.match(layoutWithDataHtml, /Alex Morgan/);
    assert.match(layoutWithDataHtml, /@alexm/);
    assert.match(layoutWithDataHtml, /38 pts/);
    assert.match(layoutWithDataHtml, /DevFlow API/);
    assert.match(layoutWithDataHtml, /Review PR/);

    const notFoundHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/missing'] },
        React.createElement(NotFoundPage)
      )
    );
    assert.match(notFoundHtml, /href="\/login"/);
  });

  it('contains no frontend authentication, cookie processing, or token storage logic', async () => {
    const files = await collectSourceFiles(srcRoot);
    assert.ok(files.length > 0);

    for (const file of files) {
      const relative = path.relative(srcRoot, file).replace(/\\/g, '/');
      const content = await fs.readFile(file, 'utf8');

      assert.equal(
        /document\.cookie/i.test(content),
        false,
        `${relative} must not read or write document.cookie`
      );
      if (relative !== 'utils/preferencesStorage.ts') {
        assert.equal(
          /\blocalStorage\b/.test(content),
          false,
          `${relative} must not use localStorage`
        );
      }
      assert.equal(
        /\b(saveUserProfile|getUserProfile|clearUserProfile|extractNameFromWelcomeMessage)\b/.test(
          content
        ),
        false,
        `${relative} must not reference removed client-side session helpers`
      );

      if (relative !== 'utils/navigationHistory.ts') {
        assert.equal(
          /\bsessionStorage\b/.test(content),
          false,
          `${relative} must not use sessionStorage`
        );
      }
    }

    const loginPage = await fs.readFile(
      path.join(srcRoot, 'pages/auth/LoginPage.tsx'),
      'utf8'
    );
    assert.match(loginPage, /navigate\('\/dashboard'/);
    assert.equal(/navigate\('\/(register|verify-email)'/.test(loginPage), false);

    const dashboardPage = await fs.readFile(
      path.join(srcRoot, 'pages/dashboard/DashboardPage.tsx'),
      'utf8'
    );
    assert.match(dashboardPage, /getDashboardData/);
    assert.equal(/<Navigate\s+to="\/login"/.test(dashboardPage), false);
    assert.equal(/statusCode\s*===\s*401/.test(dashboardPage), false);
  });
});
