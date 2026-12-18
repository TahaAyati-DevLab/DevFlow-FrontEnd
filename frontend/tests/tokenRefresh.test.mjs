import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const frontendRoot = path.resolve(import.meta.dirname, '..');

let viteServer;
let apiClientModule;
let authServiceModule;
let tokenRefreshModule;
let dashboardServiceModule;
let categoryServiceModule;
let taskServiceModule;
let transientAuthNoticeModule;
let authSessionProviderModule;
let AxiosError;

async function flushMicrotasks(cycles = 3) {
  for (let i = 0; i < cycles; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
}

function createFakeEventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, listener) {
      if (!listeners.has(type)) {
        listeners.set(type, new Set());
      }
      listeners.get(type).add(listener);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent(type, event = {}) {
      for (const listener of listeners.get(type) ?? []) {
        listener(event);
      }
    },
    listenerCount(type) {
      return listeners.get(type)?.size ?? 0;
    },
  };
}

describe('DevFlow automatic Access Token renewal', () => {
  let originalAdapter;
  let originalBaseURL;
  let originalWindow;
  let originalDocument;

  before(async () => {
    viteServer = await createServer({
      root: frontendRoot,
      logLevel: 'silent',
      server: { middlewareMode: true },
      appType: 'custom',
    });

    apiClientModule = await viteServer.ssrLoadModule('/src/services/apiClient.ts');
    authServiceModule = await viteServer.ssrLoadModule('/src/services/authService.ts');
    tokenRefreshModule = await viteServer.ssrLoadModule('/src/services/tokenRefreshService.ts');
    dashboardServiceModule = await viteServer.ssrLoadModule('/src/services/dashboardService.ts');
    categoryServiceModule = await viteServer.ssrLoadModule('/src/services/categoryService.ts');
    taskServiceModule = await viteServer.ssrLoadModule('/src/services/taskService.ts');
    transientAuthNoticeModule = await viteServer.ssrLoadModule('/src/utils/transientAuthNotice.ts');
    authSessionProviderModule = await viteServer.ssrLoadModule(
      '/src/context/AuthSessionProvider.tsx'
    );
    ({ AxiosError } = await viteServer.ssrLoadModule('axios'));

    originalAdapter = apiClientModule.apiClient.defaults.adapter;
    originalBaseURL = apiClientModule.apiClient.defaults.baseURL;
    originalWindow = globalThis.window;
    originalDocument = globalThis.document;
  });

  beforeEach(() => {
    tokenRefreshModule.resetTokenRefreshServiceForTests();
    transientAuthNoticeModule.clearTransientLoginMessage();
    apiClientModule.registerNotFoundHandler(null);
    apiClientModule.apiClient.defaults.adapter = originalAdapter;
    apiClientModule.apiClient.defaults.baseURL = originalBaseURL;
  });

  afterEach(() => {
    mock.timers.reset();
    tokenRefreshModule.resetTokenRefreshServiceForTests();
    transientAuthNoticeModule.clearTransientLoginMessage();
    apiClientModule.registerNotFoundHandler(null);
    apiClientModule.apiClient.defaults.adapter = originalAdapter;
    apiClientModule.apiClient.defaults.baseURL = originalBaseURL;

    if (originalWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }

    if (originalDocument === undefined) {
      delete globalThis.document;
    } else {
      globalThis.document = originalDocument;
    }
  });

  after(async () => {
    await viteServer?.close();
  });

  it('automatically sends POST /api/auth/refresh-token with withCredentials: true at exact 14-minute intervals', async () => {
    const { apiClient } = apiClientModule;
    const { loginUser, registerUser, verifyEmail } = authServiceModule;
    const {
      ACCESS_TOKEN_REFRESH_INTERVAL_MS,
      endAuthenticatedSession,
      getTokenRefreshStateSnapshot,
      mountTokenRefreshLifecycle,
    } = tokenRefreshModule;

    assert.equal(ACCESS_TOKEN_REFRESH_INTERVAL_MS, 14 * 60 * 1000);

    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_700_000_000_000 });

    const requests = [];
    let sessionExpiredCalls = 0;

    apiClient.defaults.adapter = async (config) => {
      requests.push({
        method: config.method,
        baseURL: config.baseURL,
        url: config.url,
        withCredentials: config.withCredentials,
        skipNotFoundInterceptor: config.skipNotFoundInterceptor,
        skipAuthRefresh: config.skipAuthRefresh,
        data: config.data,
      });

      return {
        data: { success: true, message: 'OK' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    mountTokenRefreshLifecycle({
      onSessionExpired: () => {
        sessionExpiredCalls += 1;
      },
    });

    // Registration alone must NOT start token refresh timers.
    await registerUser({
      name: 'Alex Morgan',
      username: 'alexm',
      email: 'alex@devflow.io',
      password: 'password123',
    });
    assert.equal(getTokenRefreshStateSnapshot().isAuthenticated, false);
    assert.equal(getTokenRefreshStateSnapshot().hasScheduledTimer, false);

    // Login starts the exact 14-minute renewal timer.
    await loginUser({ email: 'alex@devflow.io', password: 'password123' });
    assert.equal(getTokenRefreshStateSnapshot().isAuthenticated, true);
    assert.equal(getTokenRefreshStateSnapshot().hasScheduledTimer, true);
    assert.equal(requests.length, 2);

    // 1 ms before 14 minutes: no refresh request yet.
    mock.timers.tick(ACCESS_TOKEN_REFRESH_INTERVAL_MS - 1);
    await flushMicrotasks();
    assert.equal(requests.length, 2);

    // Exact 14-minute mark: first refresh runs automatically.
    mock.timers.tick(1);
    await flushMicrotasks();
    assert.equal(requests.length, 3);
    assert.deepEqual(requests[2], {
      method: 'post',
      baseURL: '/api',
      url: '/auth/refresh-token',
      withCredentials: true,
      skipNotFoundInterceptor: true,
      skipAuthRefresh: true,
      data: undefined,
    });
    assert.equal(sessionExpiredCalls, 0);
    assert.equal(getTokenRefreshStateSnapshot().isAuthenticated, true);
    assert.equal(getTokenRefreshStateSnapshot().hasScheduledTimer, true);

    // Another 14 minutes later: second automatic refresh executes.
    mock.timers.tick(ACCESS_TOKEN_REFRESH_INTERVAL_MS);
    await flushMicrotasks();
    assert.equal(requests.length, 4);
    assert.equal(requests[3].url, '/auth/refresh-token');
    assert.equal(requests[3].withCredentials, true);

    // Verify-email flow also arms the 14-minute timer cleanly.
    endAuthenticatedSession();
    assert.equal(getTokenRefreshStateSnapshot().isAuthenticated, false);
    assert.equal(getTokenRefreshStateSnapshot().hasScheduledTimer, false);

    await verifyEmail({ email: 'alex@devflow.io', code: '123456' });
    assert.equal(getTokenRefreshStateSnapshot().isAuthenticated, true);
    mock.timers.tick(ACCESS_TOKEN_REFRESH_INTERVAL_MS);
    await flushMicrotasks();
    assert.equal(requests.length, 6);
    assert.equal(requests[5].url, '/auth/refresh-token');
  });

  it('ends the session and redirects to login when refresh fails with 401 or invalid token payload', async () => {
    const { apiClient, registerNotFoundHandler } = apiClientModule;
    const { loginUser } = authServiceModule;
    const {
      ACCESS_TOKEN_REFRESH_INTERVAL_MS,
      getTokenRefreshStateSnapshot,
      mountTokenRefreshLifecycle,
      refreshAccessToken,
      startAuthenticatedSession,
    } = tokenRefreshModule;
    const { readTransientLoginMessage, setTransientLoginMessage } = transientAuthNoticeModule;

    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_700_000_000_000 });

    let sessionExpiredCalls = 0;
    let notFoundCalls = 0;
    let refreshCallCount = 0;

    registerNotFoundHandler(() => {
      notFoundCalls += 1;
    });

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/login') {
        return {
          data: { message: 'Welcome back' },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }

      if (config.url === '/auth/refresh-token') {
        refreshCallCount += 1;
        throw new AxiosError(
          'Request failed with status code 401',
          'ERR_BAD_REQUEST',
          config,
          {},
          {
            status: 401,
            statusText: 'Unauthorized',
            headers: {},
            config,
            data: { success: false, message: 'Refresh token expired.' },
          }
        );
      }

      throw new Error(`Unexpected request: ${config.url}`);
    };

    mountTokenRefreshLifecycle({
      onSessionExpired: () => {
        sessionExpiredCalls += 1;
      },
    });

    await loginUser({ email: 'alex@devflow.io', password: 'password123' });
    setTransientLoginMessage('Welcome back');
    assert.ok(readTransientLoginMessage());

    mock.timers.tick(ACCESS_TOKEN_REFRESH_INTERVAL_MS);
    await flushMicrotasks();

    assert.equal(refreshCallCount, 1);
    assert.equal(sessionExpiredCalls, 1);
    assert.equal(notFoundCalls, 0);
    assert.equal(readTransientLoginMessage(), null);
    assert.deepEqual(getTokenRefreshStateSnapshot(), {
      isAuthenticated: false,
      isLifecycleMounted: true,
      hasScheduledTimer: false,
      hasInFlightRefresh: false,
      pendingNetworkRetry: false,
      networkRetryCount: 0,
      nextRefreshAt: null,
      lastRefreshSucceededAt: null,
    });

    // No additional refresh calls occur after session termination.
    mock.timers.tick(ACCESS_TOKEN_REFRESH_INTERVAL_MS * 2);
    await flushMicrotasks();
    assert.equal(refreshCallCount, 1);

    // Explicit { success: false } payload also terminates the session.
    apiClient.defaults.adapter = async (config) => ({
      data: { success: false, message: 'Invalid refresh token.' },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    });
    startAuthenticatedSession();
    const result = await refreshAccessToken();
    assert.deepEqual(result, { refreshed: false, reason: 'unauthorized' });
    assert.equal(sessionExpiredCalls, 2);
    assert.equal(getTokenRefreshStateSnapshot().isAuthenticated, false);
  });

  it('handles network errors gracefully without logging out and retries with backoff until recovered', async () => {
    const { apiClient } = apiClientModule;
    const { loginUser } = authServiceModule;
    const {
      ACCESS_TOKEN_REFRESH_INTERVAL_MS,
      NETWORK_RETRY_DELAYS_MS,
      getTokenRefreshStateSnapshot,
      mountTokenRefreshLifecycle,
    } = tokenRefreshModule;

    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_700_000_000_000 });

    const fakeWindow = createFakeEventTarget();
    const fakeDocument = {
      ...createFakeEventTarget(),
      visibilityState: 'visible',
    };
    globalThis.window = fakeWindow;
    globalThis.document = fakeDocument;

    let sessionExpiredCalls = 0;
    let refreshAttempt = 0;
    let networkShouldFail = true;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/login') {
        return {
          data: { message: 'Login successful' },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }

      if (config.url === '/auth/refresh-token') {
        refreshAttempt += 1;
        if (networkShouldFail) {
          throw new AxiosError('Network Error', 'ERR_NETWORK', config);
        }
        return {
          data: { success: true },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }

      throw new Error(`Unexpected request: ${config.url}`);
    };

    mountTokenRefreshLifecycle({
      onSessionExpired: () => {
        sessionExpiredCalls += 1;
      },
    });

    await loginUser({ email: 'alex@devflow.io', password: 'password123' });

    // Initial 14m refresh hits a network failure.
    mock.timers.tick(ACCESS_TOKEN_REFRESH_INTERVAL_MS);
    await flushMicrotasks();

    assert.equal(refreshAttempt, 1);
    assert.equal(sessionExpiredCalls, 0);
    assert.equal(getTokenRefreshStateSnapshot().isAuthenticated, true);
    assert.equal(getTokenRefreshStateSnapshot().pendingNetworkRetry, true);
    assert.equal(getTokenRefreshStateSnapshot().networkRetryCount, 1);

    // Retry #1 after first backoff fails again: still authenticated.
    mock.timers.tick(NETWORK_RETRY_DELAYS_MS[0]);
    await flushMicrotasks();

    assert.equal(refreshAttempt, 2);
    assert.equal(sessionExpiredCalls, 0);
    assert.equal(getTokenRefreshStateSnapshot().isAuthenticated, true);
    assert.equal(getTokenRefreshStateSnapshot().networkRetryCount, 2);

    // Network recovers before Retry #2; second backoff succeeds and re-arms 14-minute schedule.
    networkShouldFail = false;
    mock.timers.tick(NETWORK_RETRY_DELAYS_MS[1]);
    await flushMicrotasks();

    assert.equal(refreshAttempt, 3);
    assert.equal(sessionExpiredCalls, 0);
    assert.equal(getTokenRefreshStateSnapshot().isAuthenticated, true);
    assert.equal(getTokenRefreshStateSnapshot().pendingNetworkRetry, false);
    assert.equal(getTokenRefreshStateSnapshot().networkRetryCount, 0);

    // Next scheduled refresh runs 14 minutes after recovery.
    mock.timers.tick(ACCESS_TOKEN_REFRESH_INTERVAL_MS);
    await flushMicrotasks();
    assert.equal(refreshAttempt, 4);

    // Browser 'online' event triggers immediate retry when a network error is pending.
    networkShouldFail = true;
    mock.timers.tick(ACCESS_TOKEN_REFRESH_INTERVAL_MS);
    await flushMicrotasks();
    assert.equal(refreshAttempt, 5);
    assert.equal(getTokenRefreshStateSnapshot().pendingNetworkRetry, true);

    networkShouldFail = false;
    fakeWindow.dispatchEvent('online');
    await flushMicrotasks();
    assert.equal(refreshAttempt, 6);
    assert.equal(getTokenRefreshStateSnapshot().pendingNetworkRetry, false);
    assert.equal(sessionExpiredCalls, 0);
  });

  it('coalesces simultaneous refresh triggers and retries concurrent 401 API requests using a single shared POST /api/auth/refresh-token over real HTTP cookies', async () => {
    const { apiClient } = apiClientModule;
    const { loginUser } = authServiceModule;
    const { getDashboardData } = dashboardServiceModule;
    const { getCategories } = categoryServiceModule;
    const {
      createTask,
      deleteTask,
      getTasks,
      updateChecklistItemStatus,
      updateTask,
      updateTaskStatus,
    } = taskServiceModule;
    const {
      mountTokenRefreshLifecycle,
      refreshAccessToken,
      revalidateSessionOnReturn,
    } = tokenRefreshModule;

    // 1. Direct simultaneous calls share the exact same in-flight promise.
    let releaseAdapter;
    const pendingBarrier = new Promise((resolve) => {
      releaseAdapter = resolve;
    });
    let adapterRefreshCount = 0;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh-token') {
        adapterRefreshCount += 1;
        await pendingBarrier;
        return {
          data: { success: true },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }
      throw new Error(`Unexpected URL: ${config.url}`);
    };

    const p1 = refreshAccessToken();
    const p2 = refreshAccessToken();
    const p3 = refreshAccessToken();
    assert.equal(p1, p2);
    assert.equal(p2, p3);

    releaseAdapter();
    const results = await Promise.all([p1, p2, p3]);
    assert.equal(adapterRefreshCount, 1);
    assert.deepEqual(results, [
      { refreshed: true, reason: 'success' },
      { refreshed: true, reason: 'success' },
      { refreshed: true, reason: 'success' },
    ]);

    // 2. Concurrent protected API calls getting 401 over real HTTP TCP trigger one shared refresh and retry once.
    apiClient.defaults.adapter = originalAdapter;
    tokenRefreshModule.resetTokenRefreshServiceForTests();

    let accessTokenVersion = 0;
    let serverRefreshCalls = 0;
    let serverLogin401Calls = 0;
    const createdTaskPayloads = [];
    const updatedTaskPayloads = [];
    const updatedTaskStatusPayloads = [];
    const updatedChecklistStatusPayloads = [];
    const deletedTaskIds = [];

    const server = http.createServer((req, res) => {
      const chunks = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => {
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const body = rawBody ? JSON.parse(rawBody) : null;
        const cookieHeader = req.headers.cookie ?? '';
        const accessMatch = /(?:^|;\s*)df_access=([^;]+)/.exec(cookieHeader);
        const refreshMatch = /(?:^|;\s*)df_refresh=([^;]+)/.exec(cookieHeader);
        const accessCookie = accessMatch?.[1];
        const refreshCookie = refreshMatch?.[1];

        if (req.method === 'POST' && req.url === '/api/auth/login') {
          if (body?.password === 'wrong') {
            serverLogin401Calls += 1;
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, message: 'Invalid credentials.' }));
            return;
          }
          accessTokenVersion = 1;
          res.writeHead(200, {
            'Content-Type': 'application/json',
            'Set-Cookie': [
              'df_access=access_v1; HttpOnly; Path=/',
              'df_refresh=refresh_v1; HttpOnly; Path=/',
            ],
          });
          res.end(JSON.stringify({ message: 'Login successful' }));
          return;
        }

        if (req.method === 'POST' && req.url === '/api/auth/refresh-token') {
          serverRefreshCalls += 1;
          if (refreshCookie !== 'refresh_v1') {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, message: 'Invalid refresh token.' }));
            return;
          }
          accessTokenVersion = 2;
          res.writeHead(200, {
            'Content-Type': 'application/json',
            'Set-Cookie': 'df_access=access_v2; HttpOnly; Path=/',
          });
          res.end(JSON.stringify({ success: true, message: 'Access token renewed' }));
          return;
        }

        if (accessCookie !== 'access_v2') {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, message: 'Access token expired.' }));
          return;
        }

        if (req.method === 'GET' && req.url === '/api/dashboard') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, user: { name: 'Alex Morgan' } }));
          return;
        }

        if (req.method === 'GET' && req.url === '/api/category') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, data: [{ _id: 'c1', title: 'Core' }] }));
          return;
        }

        if (req.method === 'GET' && req.url === '/api/task') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, data: [{ _id: 't1', title: 'Ship auth' }] }));
          return;
        }

        if (req.method === 'POST' && req.url === '/api/task') {
          createdTaskPayloads.push(body);
          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              message: 'Created',
              data: {
                _id: 't2',
                title: body.title,
                description: body.description,
                checklist: body.checklist,
              },
            })
          );
          return;
        }

        if (req.method === 'PUT' && req.url === '/api/task/updateTask/t1') {
          updatedTaskPayloads.push(body);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              message: 'Task updated',
              data: {
                _id: 't1',
                title: body.title,
                description: body.description,
                checklist: body.checklist,
              },
            })
          );
          return;
        }

        if (req.method === 'PUT' && req.url === '/api/task/t1/checklist-status/chk_1') {
          updatedChecklistStatusPayloads.push(body);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              message: 'Checklist updated',
              data: {
                _id: 'chk_1',
                title: 'Checklist retry',
                isCompleted: body.isCompleted,
              },
            })
          );
          return;
        }

        if (req.method === 'PUT' && req.url === '/api/task/t1') {
          updatedTaskStatusPayloads.push(body);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              message: 'Updated',
              data: {
                _id: 't1',
                title: 'Ship auth',
                isCompleted: body.isCompleted,
              },
            })
          );
          return;
        }

        if (req.method === 'DELETE' && req.url === '/api/task/t_del') {
          deletedTaskIds.push('t_del');
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              message: 'Deleted',
              data: { _id: 't_del' },
            })
          );
          return;
        }

        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Not found' }));
      });
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');

    const cookieJar = new Map();
    const reqInterceptorId = apiClient.interceptors.request.use((config) => {
      if (config.withCredentials && cookieJar.size > 0) {
        config.headers.Cookie = Array.from(cookieJar.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join('; ');
      }
      return config;
    });
    const resInterceptorId = apiClient.interceptors.response.use((response) => {
      const setCookies = response.headers['set-cookie'];
      if (Array.isArray(setCookies)) {
        for (const rawCookie of setCookies) {
          const [pair] = rawCookie.split(';');
          const eqIdx = pair.indexOf('=');
          if (eqIdx > 0) {
            cookieJar.set(pair.slice(0, eqIdx).trim(), pair.slice(eqIdx + 1).trim());
          }
        }
      }
      return response;
    });

    try {
      apiClient.defaults.baseURL = `http://127.0.0.1:${address.port}/api`;
      mountTokenRefreshLifecycle({});

      // Wrong login 401 must NOT trigger refresh.
      await assert.rejects(() => loginUser({ email: 'alex@devflow.io', password: 'wrong' }));
      assert.equal(serverLogin401Calls, 1);
      assert.equal(serverRefreshCalls, 0);

      // Log in successfully (receives access_v1 + refresh_v1; server requires access_v2).
      await loginUser({ email: 'alex@devflow.io', password: 'secret' });
      assert.equal(accessTokenVersion, 1);

      // Simulate 8 simultaneous requests returning 401 + concurrent return revalidation.
      const [
        dashboard,
        categories,
        tasks,
        created,
        taskUpdated,
        statusUpdated,
        checklistUpdated,
        deleted,
      ] = await Promise.all([
        getDashboardData(),
        getCategories(),
        getTasks(),
        createTask({
          title: 'Verify retry payload',
          description: 'Ensure POST JSON body survives 401 retry',
          checklist: [{ title: 'Check body', isCompleted: true }],
        }),
        updateTask('t1', {
          title: 'Updated retry title',
          description: 'Ensure PUT updateTask JSON body survives 401 retry',
          checklist: [{ title: 'Checklist retry', isCompleted: true }],
        }),
        updateTaskStatus('t1', { isCompleted: true }),
        updateChecklistItemStatus('t1', 'chk_1', { isCompleted: true }),
        deleteTask('t_del'),
        Promise.resolve().then(() => revalidateSessionOnReturn({ trigger: 'visibility' })),
      ]);

      assert.equal(serverRefreshCalls, 1, 'Multiple concurrent 401s must trigger exactly 1 refresh');
      assert.equal(accessTokenVersion, 2);
      assert.equal(dashboard.user?.name, 'Alex Morgan');
      assert.deepEqual(categories, [{ id: 'c1', title: 'Core' }]);
      assert.equal(tasks[0].title, 'Ship auth');
      assert.equal(created.task.title, 'Verify retry payload');
      assert.equal(taskUpdated.task.title, 'Updated retry title');
      assert.deepEqual(taskUpdated.task.checklist, [{ title: 'Checklist retry', isCompleted: true }]);
      assert.equal(statusUpdated.task.completed, true);
      assert.equal(checklistUpdated.checklistStatus.checklistId, 'chk_1');
      assert.equal(checklistUpdated.checklistStatus.isCompleted, true);
      assert.deepEqual(deleted, { deletedId: 't_del', message: 'Deleted' });
      assert.deepEqual(deletedTaskIds, ['t_del']);
      assert.deepEqual(updatedTaskPayloads, [
        {
          title: 'Updated retry title',
          description: 'Ensure PUT updateTask JSON body survives 401 retry',
          checklist: [{ title: 'Checklist retry', isCompleted: true }],
        },
      ]);
      assert.deepEqual(updatedTaskStatusPayloads, [{ isCompleted: true }]);
      assert.deepEqual(updatedChecklistStatusPayloads, [{ isCompleted: true }]);
      assert.deepEqual(createdTaskPayloads, [
        {
          title: 'Verify retry payload',
          description: 'Ensure POST JSON body survives 401 retry',
          checklist: [{ title: 'Check body', isCompleted: true }],
        },
      ]);

      // If refresh token itself is invalidated, a subsequent 401 does not loop infinitely.
      cookieJar.set('df_refresh', 'expired_refresh');
      cookieJar.set('df_access', 'expired_access');
      let expiredRedirectCount = 0;
      mountTokenRefreshLifecycle({
        onSessionExpired: () => {
          expiredRedirectCount += 1;
        },
      });
      await assert.rejects(() => getTasks(), /Access token expired/);
      assert.equal(serverRefreshCalls, 2);
      assert.equal(expiredRedirectCount, 1);
    } finally {
      apiClient.interceptors.request.eject(reqInterceptorId);
      apiClient.interceptors.response.eject(resInterceptorId);
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('handles tab inactivity, background throttling, device sleep, logout, and unmount cleanup', async () => {
    const { apiClient } = apiClientModule;
    const { loginUser } = authServiceModule;
    const {
      ACCESS_TOKEN_REFRESH_INTERVAL_MS,
      DRIFT_CHECK_INTERVAL_MS,
      endAuthenticatedSession,
      getTokenRefreshStateSnapshot,
      mountTokenRefreshLifecycle,
      refreshAccessToken,
      unmountTokenRefreshLifecycle,
    } = tokenRefreshModule;

    const startTime = 1_700_000_000_000;
    mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: startTime });

    const fakeWindow = createFakeEventTarget();
    const fakeDocument = {
      ...createFakeEventTarget(),
      visibilityState: 'visible',
    };
    globalThis.window = fakeWindow;
    globalThis.document = fakeDocument;

    let refreshCount = 0;
    let sessionExpiredCalls = 0;
    let failRefreshWith401 = false;

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/login') {
        return {
          data: { message: 'Login successful' },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }

      if (config.url === '/auth/refresh-token') {
        refreshCount += 1;
        if (failRefreshWith401) {
          throw new AxiosError(
            'Request failed with status code 401',
            'ERR_BAD_REQUEST',
            config,
            {},
            {
              status: 401,
              statusText: 'Unauthorized',
              headers: {},
              config,
              data: { success: false, message: 'Refresh token expired.' },
            }
          );
        }
        return {
          data: { success: true },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }

      throw new Error(`Unexpected request: ${config.url}`);
    };

    mountTokenRefreshLifecycle({
      isProtectedRoute: () => true,
      onSessionExpired: () => {
        sessionExpiredCalls += 1;
      },
    });

    await loginUser({ email: 'alex@devflow.io', password: 'password123' });

    // Scenario A: Device sleeps for 10 minutes (< 14m) without advancing browser timers.
    fakeDocument.visibilityState = 'hidden';
    mock.timers.setTime(startTime + 10 * 60 * 1000);
    fakeDocument.visibilityState = 'visible';
    fakeDocument.dispatchEvent('visibilitychange');
    await flushMicrotasks();

    // Should NOT refresh prematurely at 10 minutes, but realigns timer to remaining 4 minutes.
    assert.equal(refreshCount, 0);
    mock.timers.tick(4 * 60 * 1000 - 1);
    await flushMicrotasks();
    assert.equal(refreshCount, 0);
    mock.timers.tick(1);
    await flushMicrotasks();
    assert.equal(refreshCount, 1);

    // Scenario B: Tab is hidden/throttled for 16 minutes (>= 14m) and user returns.
    const afterFirstRefresh = startTime + 14 * 60 * 1000;
    fakeDocument.visibilityState = 'hidden';
    mock.timers.setTime(afterFirstRefresh + 16 * 60 * 1000);
    fakeDocument.visibilityState = 'visible';
    fakeDocument.dispatchEvent('visibilitychange');
    fakeWindow.dispatchEvent('focus');
    await flushMicrotasks();

    assert.equal(
      refreshCount,
      2,
      'Returning from background inactivity past 14 minutes must immediately revalidate once'
    );

    // Scenario C: Focused tab sleeps past 14 minutes -> drift check detects elapsed wall clock.
    const afterSecondRefresh = afterFirstRefresh + 16 * 60 * 1000;
    mock.timers.setTime(afterSecondRefresh + 15 * 60 * 1000);
    mock.timers.tick(DRIFT_CHECK_INTERVAL_MS);
    await flushMicrotasks();
    assert.equal(refreshCount, 3);

    // Scenario C2: bfcache restore (pageshow persisted: true) revalidates immediately and redirects if 401.
    failRefreshWith401 = true;
    fakeWindow.dispatchEvent('pageshow', { persisted: true });
    await flushMicrotasks();
    assert.equal(refreshCount, 4);
    assert.equal(sessionExpiredCalls, 1);
    assert.equal(getTokenRefreshStateSnapshot().isAuthenticated, false);
    failRefreshWith401 = false;
    await loginUser({ email: 'alex@devflow.io', password: 'password123' });

    // Scenario D: Logout aborts an in-flight refresh cleanly and clears timers.
    let abortSignalObserved = false;
    let markAdapterEntered;
    const adapterEntered = new Promise((resolve) => {
      markAdapterEntered = resolve;
    });
    apiClient.defaults.adapter = (config) =>
      new Promise((_, reject) => {
        markAdapterEntered();
        config.signal?.addEventListener('abort', () => {
          abortSignalObserved = true;
          const err = new Error('canceled');
          err.name = 'CanceledError';
          reject(err);
        });
      });

    const inFlightOnLogout = refreshAccessToken();
    await adapterEntered;
    endAuthenticatedSession();
    const logoutResult = await inFlightOnLogout;
    assert.equal(abortSignalObserved, true);
    assert.deepEqual(logoutResult, { refreshed: false, reason: 'aborted' });
    assert.equal(getTokenRefreshStateSnapshot().hasScheduledTimer, false);
    assert.equal(getTokenRefreshStateSnapshot().isAuthenticated, false);
    assert.equal(sessionExpiredCalls, 1);

    // Scenario E: Unmount removes all listeners and clears all timers.
    apiClient.defaults.adapter = async (config) => ({
      data: { success: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    });
    await loginUser({ email: 'alex@devflow.io', password: 'password123' });
    assert.ok(fakeDocument.listenerCount('visibilitychange') > 0);
    assert.ok(fakeWindow.listenerCount('focus') > 0);
    assert.ok(fakeWindow.listenerCount('online') > 0);

    unmountTokenRefreshLifecycle();
    assert.equal(fakeDocument.listenerCount('visibilitychange'), 0);
    assert.equal(fakeWindow.listenerCount('focus'), 0);
    assert.equal(fakeWindow.listenerCount('pageshow'), 0);
    assert.equal(fakeWindow.listenerCount('online'), 0);
    assert.equal(fakeDocument.listenerCount('resume'), 0);
    assert.equal(getTokenRefreshStateSnapshot().hasScheduledTimer, false);
    assert.equal(getTokenRefreshStateSnapshot().isLifecycleMounted, false);

    // Advancing time after unmount sends zero requests.
    const callsBeforeWait = refreshCount;
    mock.timers.tick(ACCESS_TOKEN_REFRESH_INTERVAL_MS * 2);
    await flushMicrotasks();
    assert.equal(refreshCount, callsBeforeWait);
  });

  it('keeps AuthSessionProvider invisible and enforces no cookie/storage/UI side effects', async () => {
    const { AuthSessionProvider } = authSessionProviderModule;
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/dashboard'] },
        React.createElement(
          AuthSessionProvider,
          null,
          React.createElement('div', { id: 'child' }, 'Dashboard content')
        )
      )
    );
    assert.equal(html, '<div id="child">Dashboard content</div>');

    const tokenRefreshSource = await fs.readFile(
      path.join(frontendRoot, 'src/services/tokenRefreshService.ts'),
      'utf8'
    );
    const authServiceSource = await fs.readFile(
      path.join(frontendRoot, 'src/services/authService.ts'),
      'utf8'
    );
    const providerSource = await fs.readFile(
      path.join(frontendRoot, 'src/context/AuthSessionProvider.tsx'),
      'utf8'
    );
    const appSource = await fs.readFile(path.join(frontendRoot, 'src/App.tsx'), 'utf8');
    const sidebarSource = await fs.readFile(
      path.join(frontendRoot, 'src/components/layout/Sidebar.tsx'),
      'utf8'
    );

    for (const [name, src] of [
      ['tokenRefreshService.ts', tokenRefreshSource],
      ['authService.ts', authServiceSource],
      ['AuthSessionProvider.tsx', providerSource],
    ]) {
      assert.equal(
        /document\.cookie|localStorage|sessionStorage/i.test(src),
        false,
        `${name} must not access document.cookie, localStorage, or sessionStorage`
      );
      assert.equal(
        /window\.location|location\.reload|alert\(|toast/i.test(src),
        false,
        `${name} must not trigger full-page reloads, alerts, or toasts`
      );
    }

    assert.match(appSource, /<AuthSessionProvider>/);
    assert.match(sidebarSource, /endAuthenticatedSession/);
  });
});
