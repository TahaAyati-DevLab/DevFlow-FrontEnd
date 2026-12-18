import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createServer } from 'vite';

const frontendRoot = path.resolve(import.meta.dirname, '..');

let viteServer;
let apiClientModule;
let authServiceModule;
let taskServiceModule;

describe('DevFlow task service', () => {
  before(async () => {
    viteServer = await createServer({
      root: frontendRoot,
      logLevel: 'silent',
      server: { middlewareMode: true },
      appType: 'custom',
    });

    apiClientModule = await viteServer.ssrLoadModule('/src/services/apiClient.ts');
    authServiceModule = await viteServer.ssrLoadModule('/src/services/authService.ts');
    taskServiceModule = await viteServer.ssrLoadModule('/src/services/taskService.ts');
  });

  after(async () => {
    await viteServer?.close();
  });

  it('sends POST /api/task with title, description, and checklist array using apiClient configuration', async () => {
    const { apiClient } = apiClientModule;
    const { createTask } = taskServiceModule;
    const originalAdapter = apiClient.defaults.adapter;
    const capturedRequests = [];

    apiClient.defaults.adapter = async (config) => {
      capturedRequests.push(config);
      const parsedBody = JSON.parse(config.data);
      return {
        data: {
          success: true,
          message: 'Task created successfully.',
          data: {
            _id: 'task_101',
            title: parsedBody.title,
            description: parsedBody.description,
            checklist: parsedBody.checklist,
            creator: 'usr_1',
            status: 'todo',
          },
        },
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
      };
    };

    try {
      const checklistItems = [
        { title: 'Write service function', completed: true },
        { title: 'Add unit tests', completed: false },
      ];
      const result = await createTask({
        title: '  Implement task service  ',
        description: '  Create POST /api/task wrapper  ',
        checklist: checklistItems,
      });

      assert.equal(capturedRequests.length, 1);
      assert.equal(capturedRequests[0].method, 'post');
      assert.equal(capturedRequests[0].baseURL, '/api');
      assert.equal(capturedRequests[0].url, '/task');
      assert.equal(capturedRequests[0].withCredentials, true);
      assert.equal(capturedRequests[0].skipNotFoundInterceptor, true);
      assert.equal(capturedRequests[0].headers['Content-Type'], 'application/json');

      const sentBody = JSON.parse(capturedRequests[0].data);
      assert.deepEqual(sentBody, {
        title: 'Implement task service',
        description: 'Create POST /api/task wrapper',
        checklist: checklistItems,
      });

      assert.equal(result.message, 'Task created successfully.');
      assert.deepEqual(result.task, {
        id: 'task_101',
        title: 'Implement task service',
        description: 'Create POST /api/task wrapper',
        checklist: checklistItems,
        status: 'todo',
      });
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('always sends checklist as an array even when empty, omitted, null, or invalid', async () => {
    const { apiClient } = apiClientModule;
    const { createTask } = taskServiceModule;
    const originalAdapter = apiClient.defaults.adapter;
    const capturedBodies = [];

    apiClient.defaults.adapter = async (config) => {
      const body = JSON.parse(config.data);
      capturedBodies.push(body);
      return {
        data: {
          success: true,
          message: 'Created',
          data: {
            _id: `task_${capturedBodies.length}`,
            title: body.title,
            description: body.description,
            checklist: body.checklist,
          },
        },
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
      };
    };

    try {
      const emptyChecklistResult = await createTask({
        title: 'Empty checklist task',
        description: '',
        checklist: [],
      });
      assert.deepEqual(capturedBodies[0], {
        title: 'Empty checklist task',
        description: '',
        checklist: [],
      });
      assert.deepEqual(emptyChecklistResult.task.checklist, []);

      await createTask({
        title: 'Omitted fields task',
      });
      assert.deepEqual(capturedBodies[1], {
        title: 'Omitted fields task',
        description: '',
        checklist: [],
      });

      await createTask({
        title: 'Null checklist task',
        description: null,
        checklist: null,
      });
      assert.deepEqual(capturedBodies[2], {
        title: 'Null checklist task',
        description: '',
        checklist: [],
      });

      await createTask({
        title: 'Non-array checklist task',
        description: 'Desc',
        checklist: 'invalid-checklist',
      });
      assert.deepEqual(capturedBodies[3], {
        title: 'Non-array checklist task',
        description: 'Desc',
        checklist: [],
      });

      await createTask({
        title: 'String checklist task',
        description: 'Checklist of strings',
        checklist: ['Step 1', null, undefined, 'Step 2'],
      });
      assert.deepEqual(capturedBodies[4], {
        title: 'String checklist task',
        description: 'Checklist of strings',
        checklist: ['Step 1', 'Step 2'],
      });
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('parses all supported success response shapes and rejects invalid or failed payloads', async () => {
    const { parseCreateTaskResponse } = taskServiceModule;

    assert.deepEqual(
      parseCreateTaskResponse({
        success: true,
        message: 'Task created',
        task: {
          id: 't_2',
          title: 'Wrapped under task',
          description: 'Task details',
          checklist: ['Item A'],
          completed: false,
          priority: 'high',
        },
      }),
      {
        task: {
          id: 't_2',
          title: 'Wrapped under task',
          description: 'Task details',
          checklist: ['Item A'],
          completed: false,
          priority: 'high',
        },
        message: 'Task created',
      }
    );

    assert.deepEqual(
      parseCreateTaskResponse({
        success: true,
        data: {
          message: 'Created via data.task',
          task: {
            _id: 't_3',
            title: 'Nested data.task',
          },
        },
      }),
      {
        task: {
          id: 't_3',
          title: 'Nested data.task',
          description: '',
          checklist: [],
        },
        message: 'Created via data.task',
      }
    );

    assert.deepEqual(
      parseCreateTaskResponse({
        id: 't_4',
        title: 'Direct task response',
        description: 'No wrapper',
        checklist: [{ title: 'Check 1', completed: true }],
      }),
      {
        task: {
          id: 't_4',
          title: 'Direct task response',
          description: 'No wrapper',
          checklist: [{ title: 'Check 1', completed: true }],
        },
      }
    );

    assert.deepEqual(
      parseCreateTaskResponse(
        {
          success: true,
          message: 'Task created successfully.',
        },
        {
          title: 'Fallback task',
          description: 'Fallback description',
          checklist: ['Step 1'],
        }
      ),
      {
        task: {
          title: 'Fallback task',
          description: 'Fallback description',
          checklist: ['Step 1'],
        },
        message: 'Task created successfully.',
      }
    );

    assert.throws(
      () => parseCreateTaskResponse('<!doctype html><html></html>'),
      /Invalid task response/
    );
    assert.throws(
      () => parseCreateTaskResponse({ unexpected: true }),
      /Invalid task response/
    );
    assert.throws(
      () => parseCreateTaskResponse({ success: false, message: 'Task limit exceeded.' }),
      /Task limit exceeded\./
    );
  });

  it('propagates API error messages, preserves Axios metadata, skips global 404 hijacking, and supports AbortSignal', async () => {
    const { apiClient, parseBackendError, registerNotFoundHandler } = apiClientModule;
    const { createTask, resolveTaskErrorMessage } = taskServiceModule;
    const { AxiosError } = await viteServer.ssrLoadModule('axios');
    const originalAdapter = apiClient.defaults.adapter;
    let notFoundCalls = 0;

    registerNotFoundHandler(() => {
      notFoundCalls += 1;
    });

    try {
      const errorCases = [
        {
          status: 400,
          data: {
            success: false,
            message: 'Validation failed.',
            errors: [{ field: 'title', message: 'Task title is required.' }],
          },
          expectedMessage: 'Task title is required.',
          expectedResolved: 'Task title is required.',
        },
        {
          status: 400,
          data: {
            errors: {
              checklist: ['Checklist must be an array.'],
            },
          },
          expectedMessage: 'Checklist must be an array.',
          expectedResolved: 'Checklist must be an array.',
        },
        {
          status: 401,
          data: {
            success: false,
            message: 'Authentication required. Please log in to continue.',
          },
          expectedMessage: 'Authentication required. Please log in to continue.',
          expectedResolved: 'Authentication required. Please log in to continue.',
        },
        {
          status: 404,
          data: {
            success: false,
            message: 'Task endpoint not found.',
          },
          expectedMessage: 'Task endpoint not found.',
          expectedResolved: 'Task endpoint not found.',
        },
        {
          status: 409,
          data: {
            success: false,
            message: 'A task with this title already exists.',
          },
          expectedMessage: 'A task with this title already exists.',
          expectedResolved: 'A task with this title already exists.',
        },
        {
          status: 422,
          data: {
            error: 'Unprocessable task payload.',
          },
          expectedMessage: 'Unprocessable task payload.',
          expectedResolved: 'Unprocessable task payload.',
        },
        {
          status: 500,
          data: {
            success: false,
            message: 'MongoServerError: E11000 internal stack trace',
          },
          expectedMessage: 'MongoServerError: E11000 internal stack trace',
          expectedResolved: 'Server error',
        },
        {
          status: 502,
          data: '<html>502 Bad Gateway</html>',
          expectedMessage: 'An unexpected server error occurred. Please try again.',
          expectedResolved: 'Server error',
        },
      ];

      const resolverMessages = {
        serverError: 'Server error',
        networkError: 'Network error',
        fallbackError: 'Fallback error',
      };

      for (const testCase of errorCases) {
        apiClient.defaults.adapter = async (config) => {
          throw new AxiosError(
            `Request failed with status code ${testCase.status}`,
            'ERR_BAD_REQUEST',
            config,
            {},
            {
              status: testCase.status,
              statusText: 'Error',
              headers: {},
              config,
              data: testCase.data,
            }
          );
        };

        await assert.rejects(
          () => createTask({ title: 'Test', description: 'Desc', checklist: [] }),
          (err) => {
            assert.equal(err.message, testCase.expectedMessage);
            assert.equal(parseBackendError(err).statusCode, testCase.status);
            assert.equal(
              resolveTaskErrorMessage(err, resolverMessages),
              testCase.expectedResolved
            );
            return true;
          }
        );
      }

      assert.equal(notFoundCalls, 0, 'POST /api/task 404 must not hijack full-page NotFoundView');

      // Network error (no response)
      apiClient.defaults.adapter = async (config) => {
        throw new AxiosError('Network Error', 'ERR_NETWORK', config);
      };
      await assert.rejects(
        () => createTask({ title: 'Offline task', description: '', checklist: [] }),
        (err) => {
          assert.equal(parseBackendError(err).isNetworkError, true);
          assert.equal(resolveTaskErrorMessage(err, resolverMessages), 'Network error');
          return true;
        }
      );

      // HTTP 200 with { success: false, message }
      apiClient.defaults.adapter = async (config) => ({
        data: { success: false, message: 'Workspace quota exceeded.' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      });
      await assert.rejects(
        () => createTask({ title: 'Quota task', description: '', checklist: [] }),
        (err) => {
          assert.equal(err.message, 'Workspace quota exceeded.');
          assert.equal(
            resolveTaskErrorMessage(err, resolverMessages),
            'Workspace quota exceeded.'
          );
          return true;
        }
      );

      // AbortSignal cancellation propagates untouched
      apiClient.defaults.adapter = async (config) => {
        if (config.signal?.aborted) {
          const canceled = new Error('canceled');
          canceled.name = 'CanceledError';
          throw canceled;
        }
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
      };
      const controller = new AbortController();
      controller.abort();
      await assert.rejects(
        () =>
          createTask(
            { title: 'Aborted task', description: '', checklist: [] },
            controller.signal
          ),
        (err) => err.name === 'CanceledError' || err.name === 'AbortError'
      );
    } finally {
      registerNotFoundHandler(null);
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('completes real HTTP POST /api/task requests over TCP for success and validation failures', async () => {
    const { apiClient } = apiClientModule;
    const { createTask } = taskServiceModule;
    const originalBaseUrl = apiClient.defaults.baseURL;
    const receivedRequests = [];

    const server = http.createServer((req, res) => {
      const chunks = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => {
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const body = rawBody ? JSON.parse(rawBody) : null;
        receivedRequests.push({
          method: req.method,
          url: req.url,
          contentType: req.headers['content-type'] ?? '',
          body,
        });

        if (req.method === 'POST' && req.url === '/api/task') {
          if (!body?.title) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message: 'Title is required.',
              })
            );
            return;
          }

          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              message: 'Task created.',
              data: {
                _id: 'srv_task_1',
                title: body.title,
                description: body.description,
                checklist: body.checklist,
              },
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

    try {
      apiClient.defaults.baseURL = `http://127.0.0.1:${address.port}/api`;

      const created = await createTask({
        title: 'Deploy service',
        description: 'Ship task endpoint integration',
        checklist: [],
      });

      assert.equal(receivedRequests.length, 1);
      assert.equal(receivedRequests[0].method, 'POST');
      assert.equal(receivedRequests[0].url, '/api/task');
      assert.match(receivedRequests[0].contentType, /application\/json/);
      assert.deepEqual(receivedRequests[0].body, {
        title: 'Deploy service',
        description: 'Ship task endpoint integration',
        checklist: [],
      });
      assert.equal(created.message, 'Task created.');
      assert.deepEqual(created.task, {
        id: 'srv_task_1',
        title: 'Deploy service',
        description: 'Ship task endpoint integration',
        checklist: [],
      });

      await assert.rejects(
        () => createTask({ title: '   ', description: 'Missing title' }),
        (err) => {
          assert.equal(err.message, 'Title is required.');
          return true;
        }
      );
    } finally {
      apiClient.defaults.baseURL = originalBaseUrl;
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('sends GET /api/task with withCredentials: true, no user IDs, and supports AbortSignal', async () => {
    const { apiClient } = apiClientModule;
    const { getTasks } = taskServiceModule;
    const originalAdapter = apiClient.defaults.adapter;
    const capturedRequests = [];

    apiClient.defaults.adapter = async (config) => {
      capturedRequests.push(config);
      if (config.signal?.aborted) {
        const canceled = new Error('canceled');
        canceled.name = 'CanceledError';
        throw canceled;
      }
      return {
        data: {
          success: true,
          data: [
            {
              _id: 'task_srv_1',
              title: 'Audit auth cookies',
              description: 'Verify cookie-based task fetching',
              checklist: [
                { _id: 'chk_1', title: 'Check withCredentials', isCompleted: true },
                { _id: 'chk_2', title: 'Check empty state', isCompleted: false },
              ],
              isCompleted: false,
              priority: 'HIGH',
              project: 'DevFlow Core',
              dueLabel: 'Today',
              status: 'in-progress',
              creator: 'usr_99',
              createdAt: '2026-12-10T10:00:00.000Z',
            },
          ],
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    try {
      const tasks = await getTasks();

      assert.equal(capturedRequests.length, 1);
      assert.equal(capturedRequests[0].method, 'get');
      assert.equal(capturedRequests[0].baseURL, '/api');
      assert.equal(capturedRequests[0].url, '/task');
      assert.equal(capturedRequests[0].withCredentials, true);
      assert.equal(capturedRequests[0].skipNotFoundInterceptor, true);
      assert.equal(capturedRequests[0].params, undefined);
      assert.equal(capturedRequests[0].data, undefined);

      assert.deepEqual(tasks, [
        {
          id: 'task_srv_1',
          title: 'Audit auth cookies',
          description: 'Verify cookie-based task fetching',
          checklist: [
            { _id: 'chk_1', title: 'Check withCredentials', isCompleted: true },
            { _id: 'chk_2', title: 'Check empty state', isCompleted: false },
          ],
          completed: false,
          priority: 'high',
          project: 'DevFlow Core',
          dueLabel: 'Today',
          status: 'in-progress',
          createdAt: '2026-12-10T10:00:00.000Z',
        },
      ]);
      assert.equal('creator' in tasks[0], false);

      const controller = new AbortController();
      controller.abort();
      await assert.rejects(
        () => getTasks(controller.signal),
        (err) => err.name === 'CanceledError' || err.name === 'AbortError'
      );
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('parses all GET /api/task payload shapes without client-side user filtering and rejects invalid payloads', () => {
    const { parseTasksResponse } = taskServiceModule;

    assert.deepEqual(
      parseTasksResponse([
        { _id: 't1', title: 'Direct task', creator: 'usr_1' },
        { id: 2, name: 'Numeric ID task', completed: true, creator: 'usr_2' },
        null,
        {},
      ]),
      [
        { id: 't1', title: 'Direct task', description: '', checklist: [] },
        { id: '2', title: 'Numeric ID task', description: '', checklist: [], completed: true },
      ]
    );

    assert.deepEqual(
      parseTasksResponse({
        tasks: [{ _id: 't3', title: 'Tasks key task', checklist: ['Step 1', null, 'Step 2'] }],
      }),
      [
        {
          id: 't3',
          title: 'Tasks key task',
          description: '',
          checklist: ['Step 1', 'Step 2'],
        },
      ]
    );

    assert.deepEqual(
      parseTasksResponse({
        data: {
          tasks: [{ id: 't4', title: 'Nested data.tasks' }],
        },
      }),
      [{ id: 't4', title: 'Nested data.tasks', description: '', checklist: [] }]
    );

    assert.deepEqual(
      parseTasksResponse({
        data: {
          items: [{ id: 't5', title: 'Nested data.items' }],
        },
      }),
      [{ id: 't5', title: 'Nested data.items', description: '', checklist: [] }]
    );

    assert.deepEqual(parseTasksResponse([]), []);
    assert.deepEqual(parseTasksResponse({ success: true, data: [] }), []);
    assert.deepEqual(parseTasksResponse({ success: true }), []);

    assert.throws(
      () => parseTasksResponse('<!doctype html><html></html>'),
      /Invalid tasks response/
    );
    assert.throws(
      () => parseTasksResponse({ unexpected: true }),
      /Invalid tasks response/
    );
    assert.throws(
      () => parseTasksResponse({ success: false, message: 'Authentication required.' }),
      /Authentication required\./
    );
  });

  it('handles GET /api/task 401/403/404/500/network errors safely without triggering full-page 404 hijacking', async () => {
    const { apiClient, registerNotFoundHandler } = apiClientModule;
    const { getTasks, resolveTaskErrorMessage } = taskServiceModule;
    const { AxiosError } = await viteServer.ssrLoadModule('axios');
    const originalAdapter = apiClient.defaults.adapter;
    let notFoundCalls = 0;

    registerNotFoundHandler(() => {
      notFoundCalls += 1;
    });

    const messages = {
      serverError: 'Server error',
      networkError: 'Network error',
      fallbackError: 'Fallback error',
    };

    try {
      for (const [status, data, expected] of [
        [401, { success: false, message: 'Authentication required. Please log in.' }, 'Authentication required. Please log in.'],
        [403, { success: false, message: 'Access denied.' }, 'Access denied.'],
        [404, { success: false, message: 'Tasks endpoint unavailable.' }, 'Tasks endpoint unavailable.'],
        [500, { success: false, message: 'MongoServerError: internal stack trace' }, 'Server error'],
      ]) {
        apiClient.defaults.adapter = async (config) => {
          throw new AxiosError(
            `Request failed with status code ${status}`,
            'ERR_BAD_REQUEST',
            config,
            {},
            {
              status,
              statusText: 'Error',
              headers: {},
              config,
              data,
            }
          );
        };

        await assert.rejects(
          () => getTasks(),
          (err) => {
            assert.equal(resolveTaskErrorMessage(err, messages), expected);
            return true;
          }
        );
      }

      assert.equal(notFoundCalls, 0, 'GET /api/task 404 must not hijack full-page NotFoundView');

      apiClient.defaults.adapter = async (config) => {
        throw new AxiosError('Network Error', 'ERR_NETWORK', config);
      };
      await assert.rejects(
        () => getTasks(),
        (err) => {
          assert.equal(resolveTaskErrorMessage(err, messages), 'Network error');
          return true;
        }
      );

      apiClient.defaults.adapter = async (config) => ({
        data: { success: false, message: 'Session token expired.' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      });
      await assert.rejects(
        () => getTasks(),
        (err) => {
          assert.equal(resolveTaskErrorMessage(err, messages), 'Session token expired.');
          return true;
        }
      );
    } finally {
      registerNotFoundHandler(null);
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('verifies over real HTTP TCP with session cookies that each authenticated user only receives their own tasks', async () => {
    const { apiClient } = apiClientModule;
    const { loginUser } = authServiceModule;
    const { createTask, getTasks, resolveTaskErrorMessage } = taskServiceModule;
    const originalBaseUrl = apiClient.defaults.baseURL;

    const usersByEmail = new Map([
      ['alice@devflow.io', 'usr_alice'],
      ['bob@devflow.io', 'usr_bob'],
      ['carol@devflow.io', 'usr_carol'],
    ]);
    const sessions = new Map();
    const tasksByUser = new Map([
      [
        'usr_alice',
        [
          {
            _id: 'alice_t1',
            title: 'Alice API architecture',
            description: 'Finalize endpoint auth',
            checklist: [{ title: 'Check JWT cookie', isCompleted: true }],
            isCompleted: false,
            creator: 'usr_alice',
          },
          {
            _id: 'alice_t2',
            title: 'Alice release notes',
            description: 'Prepare v2.5 notes',
            checklist: [],
            isCompleted: true,
            creator: 'usr_alice',
          },
        ],
      ],
      [
        'usr_bob',
        [
          {
            _id: 'bob_t1',
            title: 'Bob Crystal UI audit',
            description: 'Review card spacing',
            checklist: [{ title: 'Check mobile breakpoint', isCompleted: false }],
            isCompleted: false,
            creator: 'usr_bob',
          },
        ],
      ],
      ['usr_carol', []],
    ]);

    const observedGetRequests = [];

    function parseCookieToken(cookieHeader) {
      if (!cookieHeader) return undefined;
      const match = /(?:^|;\s*)df_session=([^;]+)/.exec(cookieHeader);
      return match ? match[1] : undefined;
    }

    const server = http.createServer((req, res) => {
      const chunks = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => {
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const body = rawBody ? JSON.parse(rawBody) : null;

        if (req.method === 'POST' && req.url === '/api/auth/login') {
          const userId = usersByEmail.get(body?.email);
          if (!userId) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, message: 'Invalid credentials.' }));
            return;
          }

          const token = `sess_${userId}`;
          sessions.set(token, userId);
          res.writeHead(200, {
            'Content-Type': 'application/json',
            'Set-Cookie': `df_session=${token}; HttpOnly; Path=/; SameSite=Lax`,
          });
          res.end(JSON.stringify({ message: 'Login successful' }));
          return;
        }

        if (req.method === 'GET' && req.url === '/api/task') {
          const token = parseCookieToken(req.headers.cookie);
          const userId = token ? sessions.get(token) : undefined;
          observedGetRequests.push({
            method: req.method,
            url: req.url,
            cookie: req.headers.cookie ?? '',
            resolvedUserId: userId ?? null,
          });

          if (!userId) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message: 'Authentication required. Please log in to continue.',
              })
            );
            return;
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              data: tasksByUser.get(userId) ?? [],
            })
          );
          return;
        }

        if (req.method === 'POST' && req.url === '/api/task') {
          const token = parseCookieToken(req.headers.cookie);
          const userId = token ? sessions.get(token) : undefined;
          if (!userId) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message: 'Authentication required. Please log in to continue.',
              })
            );
            return;
          }

          const created = {
            _id: `${userId}_t_${Date.now()}`,
            title: body.title,
            description: body.description,
            checklist: body.checklist,
            isCompleted: false,
            creator: userId,
          };
          tasksByUser.set(userId, [created, ...(tasksByUser.get(userId) ?? [])]);
          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              message: 'Task created.',
              data: created,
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

    // Simulate separate browser cookie jars enforcing config.withCredentials === true
    const aliceJar = new Map();
    const bobJar = new Map();
    const carolJar = new Map();
    const anonJar = new Map();
    let activeJar = anonJar;

    const reqInterceptorId = apiClient.interceptors.request.use((config) => {
      if (config.withCredentials && activeJar.size > 0) {
        const cookieHeader = Array.from(activeJar.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join('; ');
        config.headers.Cookie = cookieHeader;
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
            activeJar.set(pair.slice(0, eqIdx).trim(), pair.slice(eqIdx + 1).trim());
          }
        }
      }
      return response;
    });

    try {
      apiClient.defaults.baseURL = `http://127.0.0.1:${address.port}/api`;

      // Unauthenticated browser receives 401
      activeJar = anonJar;
      await assert.rejects(
        () => getTasks(),
        (err) => {
          assert.equal(
            resolveTaskErrorMessage(err, {
              serverError: 'Server error',
              networkError: 'Network error',
              fallbackError: 'Fallback error',
            }),
            'Authentication required. Please log in to continue.'
          );
          return true;
        }
      );

      // Browser A (Alice) logs in and fetches only Alice's tasks
      activeJar = aliceJar;
      await loginUser({ email: 'alice@devflow.io', password: 'secret' });
      const aliceTasks = await getTasks();
      assert.deepEqual(
        aliceTasks.map((t) => t.title),
        ['Alice API architecture', 'Alice release notes']
      );

      // Browser B (Bob) logs in and fetches only Bob's tasks
      activeJar = bobJar;
      await loginUser({ email: 'bob@devflow.io', password: 'secret' });
      const bobTasks = await getTasks();
      assert.deepEqual(
        bobTasks.map((t) => t.title),
        ['Bob Crystal UI audit']
      );

      // Browser C (Carol) logs in with zero tasks and receives empty list
      activeJar = carolJar;
      await loginUser({ email: 'carol@devflow.io', password: 'secret' });
      const carolTasks = await getTasks();
      assert.deepEqual(carolTasks, []);

      // Alice creates a new task; Alice receives it via GET /api/task, Bob remains isolated
      activeJar = aliceJar;
      await createTask({
        title: 'Alice follow-up task',
        description: 'Added after initial fetch',
        checklist: [{ title: 'Verify isolation', isCompleted: false }],
      });
      const aliceUpdatedTasks = await getTasks();
      assert.deepEqual(
        aliceUpdatedTasks.map((t) => t.title),
        ['Alice follow-up task', 'Alice API architecture', 'Alice release notes']
      );

      activeJar = bobJar;
      const bobTasksAfterAliceCreate = await getTasks();
      assert.deepEqual(
        bobTasksAfterAliceCreate.map((t) => t.title),
        ['Bob Crystal UI audit']
      );

      // Verify every GET /api/task request had exact URL /api/task with no user ID params
      assert.equal(observedGetRequests.length, 6);
      for (const reqInfo of observedGetRequests) {
        assert.equal(reqInfo.method, 'GET');
        assert.equal(reqInfo.url, '/api/task');
      }
      assert.equal(observedGetRequests[0].resolvedUserId, null);
      assert.equal(observedGetRequests[1].resolvedUserId, 'usr_alice');
      assert.equal(observedGetRequests[2].resolvedUserId, 'usr_bob');
      assert.equal(observedGetRequests[3].resolvedUserId, 'usr_carol');
      assert.equal(observedGetRequests[4].resolvedUserId, 'usr_alice');
      assert.equal(observedGetRequests[5].resolvedUserId, 'usr_bob');
    } finally {
      apiClient.interceptors.request.eject(reqInterceptorId);
      apiClient.interceptors.response.eject(resInterceptorId);
      apiClient.defaults.baseURL = originalBaseUrl;
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('sends PUT /api/task/:id with strictly { isCompleted: boolean }, parses all server responses, and preserves checklist items', async () => {
    const { apiClient, parseBackendError, registerNotFoundHandler } = apiClientModule;
    const {
      applyTaskStatusUpdate,
      getTaskIdentifier,
      isTaskCompleted,
      parseUpdateTaskStatusResponse,
      resolveTaskErrorMessage,
      setTaskCompleted,
      updateTaskStatus,
    } = taskServiceModule;
    const { AxiosError } = await viteServer.ssrLoadModule('axios');
    const originalAdapter = apiClient.defaults.adapter;
    const capturedRequests = [];
    let notFoundCalls = 0;

    registerNotFoundHandler(() => {
      notFoundCalls += 1;
    });

    apiClient.defaults.adapter = async (config) => {
      capturedRequests.push(config);
      if (config.signal?.aborted) {
        const canceled = new Error('canceled');
        canceled.name = 'CanceledError';
        throw canceled;
      }

      const body = JSON.parse(config.data);
      return {
        data: {
          success: true,
          message: 'Task status updated.',
          data: {
            _id: '6753abc123def45678901234',
            title: 'Implement completion toggle',
            description: 'Keep checklist untouched',
            checklist: [
              { _id: 'chk_1', title: 'Keep pending', isCompleted: false },
              { _id: 'chk_2', title: 'Keep done', isCompleted: true },
            ],
            isCompleted: body.isCompleted,
            status: body.isCompleted ? 'completed' : 'pending',
            updatedAt: '2026-12-14T10:30:00.000Z',
          },
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    try {
      const completeResult = await updateTaskStatus('6753abc123def45678901234', {
        isCompleted: true,
      });
      const pendingResult = await updateTaskStatus('6753abc123def45678901234', {
        isCompleted: false,
      });

      assert.equal(capturedRequests.length, 2);
      assert.equal(capturedRequests[0].method, 'put');
      assert.equal(capturedRequests[0].baseURL, '/api');
      assert.equal(capturedRequests[0].url, '/task/6753abc123def45678901234');
      assert.equal(capturedRequests[0].withCredentials, true);
      assert.equal(capturedRequests[0].skipNotFoundInterceptor, true);
      assert.equal(capturedRequests[0].headers['Content-Type'], 'application/json');

      const bodyTrue = JSON.parse(capturedRequests[0].data);
      const bodyFalse = JSON.parse(capturedRequests[1].data);
      assert.deepEqual(bodyTrue, { isCompleted: true });
      assert.deepEqual(bodyFalse, { isCompleted: false });
      assert.deepEqual(Object.keys(bodyTrue), ['isCompleted']);
      assert.equal(typeof bodyTrue.isCompleted, 'boolean');
      assert.equal(typeof bodyFalse.isCompleted, 'boolean');

      assert.equal(completeResult.message, 'Task status updated.');
      assert.equal(completeResult.task.id, '6753abc123def45678901234');
      assert.equal(completeResult.task.completed, true);
      assert.equal('checklist' in completeResult.task, false);
      assert.equal(pendingResult.task.completed, false);

      // URL-encodes IDs and rejects invalid inputs
      await updateTaskStatus('task/special?1', { isCompleted: true });
      assert.equal(capturedRequests[2].url, '/task/task%2Fspecial%3F1');
      await assert.rejects(
        () => updateTaskStatus('   ', { isCompleted: true }),
        /Task identifier is required/
      );
      await assert.rejects(
        () => updateTaskStatus('task_1', { isCompleted: 'true' }),
        /Task completion status must be a boolean/
      );

      // Response parsing shapes & authoritative server value
      assert.deepEqual(
        parseUpdateTaskStatusResponse(
          {
            success: true,
            data: { _id: 't_srv', isCompleted: false },
          },
          't_srv',
          true
        ),
        {
          task: { id: 't_srv', completed: false },
        }
      );
      assert.deepEqual(
        parseUpdateTaskStatusResponse({
          success: true,
          message: 'Updated',
          task: { id: 't_2', completed: true },
        }),
        {
          task: { id: 't_2', completed: true },
          message: 'Updated',
        }
      );
      assert.deepEqual(
        parseUpdateTaskStatusResponse({
          _id: 't_3',
          isCompleted: true,
        }),
        {
          task: { id: 't_3', completed: true },
        }
      );
      assert.deepEqual(
        parseUpdateTaskStatusResponse(
          { success: true, message: 'Task updated.' },
          't_4',
          true
        ),
        {
          task: { id: 't_4', completed: true },
          message: 'Task updated.',
        }
      );
      assert.deepEqual(parseUpdateTaskStatusResponse('', 't_5', false), {
        task: { id: 't_5', completed: false },
      });

      assert.throws(
        () => parseUpdateTaskStatusResponse({ unexpected: true }, 't_6', true),
        /Invalid task response/
      );
      assert.throws(
        () => parseUpdateTaskStatusResponse('<!doctype html><html></html>', 't_6', true),
        /Invalid task response/
      );
      assert.throws(
        () =>
          parseUpdateTaskStatusResponse(
            { success: false, message: 'Cannot update archived task.' },
            't_6',
            true
          ),
        /Cannot update archived task\./
      );

      // Pure state helpers leave checklist items and other properties untouched
      const originalChecklist = [
        { _id: 'chk_1', title: 'Keep pending', isCompleted: false },
        { _id: 'chk_2', title: 'Keep done', isCompleted: true },
      ];
      const existingTask = {
        id: '6753abc123def45678901234',
        title: 'Implement completion toggle',
        description: 'Keep checklist untouched',
        checklist: originalChecklist,
        completed: false,
        priority: 'high',
      };
      assert.equal(getTaskIdentifier(existingTask), '6753abc123def45678901234');
      assert.equal(getTaskIdentifier({ id: '', _id: 'mongo_1' }), 'mongo_1');
      assert.equal(getTaskIdentifier({ id: '' }), undefined);
      assert.equal(isTaskCompleted(existingTask), false);
      assert.equal(isTaskCompleted({ isCompleted: true }), true);

      const optimisticTask = setTaskCompleted(existingTask, true);
      assert.equal(optimisticTask.completed, true);
      assert.strictEqual(optimisticTask.checklist, originalChecklist);

      const syncedTask = applyTaskStatusUpdate(optimisticTask, completeResult.task);
      assert.equal(syncedTask.completed, true);
      assert.equal(syncedTask.status, 'completed');
      assert.equal(syncedTask.updatedAt, '2026-12-14T10:30:00.000Z');
      assert.strictEqual(syncedTask.checklist, originalChecklist);
      assert.deepEqual(syncedTask.checklist, [
        { _id: 'chk_1', title: 'Keep pending', isCompleted: false },
        { _id: 'chk_2', title: 'Keep done', isCompleted: true },
      ]);

      const revertedTask = setTaskCompleted(optimisticTask, false);
      assert.equal(revertedTask.completed, false);
      assert.strictEqual(revertedTask.checklist, originalChecklist);

      // Error handling (400 / 401 / 403 / 404 without full-page hijacking / 500 / network / abort)
      const resolverMessages = {
        serverError: 'Server error',
        networkError: 'Network error',
        notFoundError: 'Fallback task not found',
        fallbackError: 'Fallback update error',
      };

      for (const [status, data, expected] of [
        [
          400,
          {
            success: false,
            message: 'Validation failed.',
            errors: [{ field: 'isCompleted', message: 'isCompleted must be a boolean.' }],
          },
          'isCompleted must be a boolean.',
        ],
        [401, { success: false, message: 'Authentication required.' }, 'Authentication required.'],
        [403, { success: false, message: 'Permission denied.' }, 'Permission denied.'],
        [404, { success: false, message: 'Task not found.' }, 'Task not found.'],
        [404, '', 'Fallback task not found'],
        [500, { success: false, message: 'MongoServerError: stack trace' }, 'Server error'],
      ]) {
        apiClient.defaults.adapter = async (config) => {
          throw new AxiosError(
            `Request failed with status code ${status}`,
            'ERR_BAD_REQUEST',
            config,
            {},
            {
              status,
              statusText: 'Error',
              headers: {},
              config,
              data,
            }
          );
        };

        await assert.rejects(
          () => updateTaskStatus('6753abc123def45678901234', { isCompleted: true }),
          (err) => {
            assert.equal(parseBackendError(err).statusCode, status);
            assert.equal(resolveTaskErrorMessage(err, resolverMessages), expected);
            return true;
          }
        );
      }
      assert.equal(notFoundCalls, 0, 'PUT /api/task/:id 404 must not trigger full-page NotFoundView');

      apiClient.defaults.adapter = async (config) => {
        throw new AxiosError('Network Error', 'ERR_NETWORK', config);
      };
      await assert.rejects(
        () => updateTaskStatus('6753abc123def45678901234', { isCompleted: true }),
        (err) => {
          assert.equal(resolveTaskErrorMessage(err, resolverMessages), 'Network error');
          return true;
        }
      );

      apiClient.defaults.adapter = async (config) => {
        if (config.signal?.aborted) {
          const canceled = new Error('canceled');
          canceled.name = 'CanceledError';
          throw canceled;
        }
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
      };
      const controller = new AbortController();
      controller.abort();
      await assert.rejects(
        () =>
          updateTaskStatus(
            '6753abc123def45678901234',
            { isCompleted: true },
            controller.signal
          ),
        (err) => err.name === 'CanceledError' || err.name === 'AbortError'
      );
    } finally {
      registerNotFoundHandler(null);
      apiClient.defaults.adapter = originalAdapter;
    }

    // Real HTTP TCP integration with session cookies & checklist preservation
    const originalBaseUrl = apiClient.defaults.baseURL;
    const serverTasks = new Map([
      [
        '6753abc123def45678901234',
        {
          _id: '6753abc123def45678901234',
          title: 'HTTP task A',
          description: 'Checklist stays untouched',
          checklist: [
            { _id: 'c1', title: 'Checklist 1', isCompleted: false },
            { _id: 'c2', title: 'Checklist 2', isCompleted: true },
          ],
          isCompleted: false,
          creator: 'usr_alice',
        },
      ],
      [
        '6753abc123def45678909999',
        {
          _id: '6753abc123def45678909999',
          title: 'HTTP task B',
          description: 'Remains pending',
          checklist: [],
          isCompleted: false,
          creator: 'usr_alice',
        },
      ],
    ]);
    const putRequests = [];

    const server = http.createServer((req, res) => {
      const chunks = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => {
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const body = rawBody ? JSON.parse(rawBody) : null;
        const hasValidSession = /(?:^|;\s*)df_session=sess_alice/.test(
          req.headers.cookie ?? ''
        );

        if (req.method === 'PUT' && req.url?.startsWith('/api/task/')) {
          const taskId = decodeURIComponent(req.url.slice('/api/task/'.length));
          putRequests.push({ method: req.method, url: req.url, body });

          if (!hasValidSession) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message: 'Authentication required. Please log in to continue.',
              })
            );
            return;
          }

          const task = serverTasks.get(taskId);
          if (!task) {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, message: 'Task not found.' }));
            return;
          }

          if (typeof body?.isCompleted !== 'boolean' || Object.keys(body).length !== 1) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message: 'Only boolean isCompleted is allowed.',
              })
            );
            return;
          }

          task.isCompleted = body.isCompleted;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              message: 'Task updated.',
              data: task,
            })
          );
          return;
        }

        if (req.method === 'GET' && req.url === '/api/task') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              data: Array.from(serverTasks.values()),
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

    let sendCookie = false;
    const reqInterceptorId = apiClient.interceptors.request.use((config) => {
      if (config.withCredentials && sendCookie) {
        config.headers.Cookie = 'df_session=sess_alice';
      }
      return config;
    });

    try {
      apiClient.defaults.baseURL = `http://127.0.0.1:${address.port}/api`;

      await assert.rejects(
        () => updateTaskStatus('6753abc123def45678901234', { isCompleted: true }),
        (err) => {
          assert.equal(err.message, 'Authentication required. Please log in to continue.');
          return true;
        }
      );

      sendCookie = true;
      const markedDone = await updateTaskStatus('6753abc123def45678901234', {
        isCompleted: true,
      });
      assert.equal(markedDone.task.completed, true);

      let fetched = await taskServiceModule.getTasks();
      assert.equal(fetched[0].completed, true);
      assert.equal(fetched[1].completed, false);
      assert.deepEqual(fetched[0].checklist, [
        { _id: 'c1', title: 'Checklist 1', isCompleted: false },
        { _id: 'c2', title: 'Checklist 2', isCompleted: true },
      ]);

      const reverted = await updateTaskStatus('6753abc123def45678901234', {
        isCompleted: false,
      });
      assert.equal(reverted.task.completed, false);

      fetched = await taskServiceModule.getTasks();
      assert.equal(fetched[0].completed, false);
      assert.equal(fetched[1].completed, false);
      assert.deepEqual(fetched[0].checklist, [
        { _id: 'c1', title: 'Checklist 1', isCompleted: false },
        { _id: 'c2', title: 'Checklist 2', isCompleted: true },
      ]);

      assert.equal(putRequests.length, 3);
      assert.deepEqual(putRequests[1], {
        method: 'PUT',
        url: '/api/task/6753abc123def45678901234',
        body: { isCompleted: true },
      });
      assert.deepEqual(putRequests[2], {
        method: 'PUT',
        url: '/api/task/6753abc123def45678901234',
        body: { isCompleted: false },
      });
    } finally {
      apiClient.interceptors.request.eject(reqInterceptorId);
      apiClient.defaults.baseURL = originalBaseUrl;
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('sends DELETE /api/task/:id with dynamic ID, withCredentials: true, skips global 404 hijacking, and handles all responses and errors', async () => {
    const { apiClient, parseBackendError, registerNotFoundHandler } = apiClientModule;
    const {
      deleteTask,
      parseDeleteTaskResponse,
      removeTaskFromList,
      resolveTaskErrorMessage,
    } = taskServiceModule;
    const { AxiosError } = await viteServer.ssrLoadModule('axios');
    const originalAdapter = apiClient.defaults.adapter;
    const capturedRequests = [];
    let notFoundCalls = 0;

    registerNotFoundHandler(() => {
      notFoundCalls += 1;
    });

    apiClient.defaults.adapter = async (config) => {
      capturedRequests.push(config);
      if (config.signal?.aborted) {
        const canceled = new Error('canceled');
        canceled.name = 'CanceledError';
        throw canceled;
      }

      return {
        data: {
          success: true,
          message: 'Task deleted successfully.',
          data: {
            _id: '6753abc123def45678901234',
            title: 'Task to remove',
          },
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    try {
      const deleted = await deleteTask('6753abc123def45678901234');
      assert.equal(capturedRequests.length, 1);
      assert.equal(capturedRequests[0].method, 'delete');
      assert.equal(capturedRequests[0].baseURL, '/api');
      assert.equal(capturedRequests[0].url, '/task/6753abc123def45678901234');
      assert.equal(capturedRequests[0].withCredentials, true);
      assert.equal(capturedRequests[0].skipNotFoundInterceptor, true);
      assert.deepEqual(deleted, {
        deletedId: '6753abc123def45678901234',
        message: 'Task deleted successfully.',
      });

      await deleteTask('task/special?1');
      assert.equal(capturedRequests[1].url, '/task/task%2Fspecial%3F1');

      await assert.rejects(() => deleteTask('   '), /Task identifier is required/);

      // Response parsing shapes
      assert.deepEqual(parseDeleteTaskResponse(undefined), {});
      assert.deepEqual(parseDeleteTaskResponse(null, 't_204'), { deletedId: 't_204' });
      assert.deepEqual(parseDeleteTaskResponse('', 't_empty'), { deletedId: 't_empty' });
      assert.deepEqual(
        parseDeleteTaskResponse({ success: true, message: 'Removed', task: { id: 't_2' } }),
        { deletedId: 't_2', message: 'Removed' }
      );
      assert.deepEqual(
        parseDeleteTaskResponse({ message: 'Deleted', deletedId: 't_3' }),
        { deletedId: 't_3', message: 'Deleted' }
      );
      assert.deepEqual(
        parseDeleteTaskResponse({ success: true }, 't_4'),
        { deletedId: 't_4' }
      );

      assert.throws(
        () => parseDeleteTaskResponse('<!doctype html><html></html>'),
        /Invalid task response/
      );
      assert.throws(
        () => parseDeleteTaskResponse({ unexpected: true }),
        /Invalid task response/
      );
      assert.throws(
        () => parseDeleteTaskResponse([]),
        /Invalid task response/
      );
      assert.throws(
        () => parseDeleteTaskResponse({ success: false, message: 'Cannot delete locked task.' }),
        /Cannot delete locked task\./
      );

      // Pure state removal leaves remaining tasks and their checklist items completely untouched
      const keepChecklist1 = [
        { _id: 'chk_a', title: 'Keep A', isCompleted: false },
        { _id: 'chk_b', title: 'Keep B', isCompleted: true },
      ];
      const keepChecklist2 = [{ _id: 'chk_c', title: 'Keep C', isCompleted: false }];
      const task1 = {
        id: 't_keep_1',
        title: 'First task',
        description: 'Stays',
        checklist: keepChecklist1,
        completed: false,
      };
      const task2 = {
        id: '',
        _id: 't_delete_2',
        title: 'Task with checklist to delete',
        description: 'Removed',
        checklist: [
          { _id: 'chk_del_1', title: 'Gone 1', isCompleted: false },
          { _id: 'chk_del_2', title: 'Gone 2', isCompleted: true },
        ],
        completed: false,
      };
      const task3 = {
        id: 't_keep_3',
        title: 'Third task',
        description: 'Also stays',
        checklist: keepChecklist2,
        completed: true,
      };

      const afterDelete = removeTaskFromList([task1, task2, task3], 't_delete_2');
      assert.equal(afterDelete.length, 2);
      assert.strictEqual(afterDelete[0], task1);
      assert.strictEqual(afterDelete[1], task3);
      assert.strictEqual(afterDelete[0].checklist, keepChecklist1);
      assert.strictEqual(afterDelete[1].checklist, keepChecklist2);
      assert.deepEqual(
        removeTaskFromList([task1, task2], '   '),
        [task1, task2]
      );

      // Failed deletion (400 / 401 / 403 / 404 without global hijacking / 500 / network / 200 false / abort)
      const resolverMessages = {
        serverError: 'Server error',
        networkError: 'Network error',
        notFoundError: 'Task not found. It may have been deleted.',
        fallbackError: 'Unable to delete task. Please try again.',
      };

      for (const [status, data, expected] of [
        [400, { success: false, message: 'Invalid task ID.' }, 'Invalid task ID.'],
        [401, { success: false, message: 'Authentication required.' }, 'Authentication required.'],
        [403, { success: false, message: 'You do not have permission to delete this task.' }, 'You do not have permission to delete this task.'],
        [404, { success: false, message: 'Task not found.' }, 'Task not found.'],
        [404, '', 'Task not found. It may have been deleted.'],
        [500, { success: false, message: 'MongoServerError: stack trace' }, 'Server error'],
      ]) {
        apiClient.defaults.adapter = async (config) => {
          throw new AxiosError(
            `Request failed with status code ${status}`,
            'ERR_BAD_REQUEST',
            config,
            {},
            {
              status,
              statusText: 'Error',
              headers: {},
              config,
              data,
            }
          );
        };

        await assert.rejects(
          () => deleteTask('6753abc123def45678901234'),
          (err) => {
            assert.equal(parseBackendError(err).statusCode, status);
            assert.equal(resolveTaskErrorMessage(err, resolverMessages), expected);
            return true;
          }
        );
      }
      assert.equal(notFoundCalls, 0, 'DELETE /api/task/:id 404 must not trigger full-page NotFoundView');

      apiClient.defaults.adapter = async (config) => {
        throw new AxiosError('Network Error', 'ERR_NETWORK', config);
      };
      await assert.rejects(
        () => deleteTask('6753abc123def45678901234'),
        (err) => {
          assert.equal(resolveTaskErrorMessage(err, resolverMessages), 'Network error');
          return true;
        }
      );

      apiClient.defaults.adapter = async (config) => ({
        data: { success: false, message: 'Task cannot be deleted right now.' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      });
      await assert.rejects(
        () => deleteTask('6753abc123def45678901234'),
        (err) => {
          assert.equal(
            resolveTaskErrorMessage(err, resolverMessages),
            'Task cannot be deleted right now.'
          );
          return true;
        }
      );

      apiClient.defaults.adapter = async (config) => {
        if (config.signal?.aborted) {
          const canceled = new Error('canceled');
          canceled.name = 'CanceledError';
          throw canceled;
        }
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
      };
      const controller = new AbortController();
      controller.abort();
      await assert.rejects(
        () => deleteTask('6753abc123def45678901234', controller.signal),
        (err) => err.name === 'CanceledError' || err.name === 'AbortError'
      );
    } finally {
      registerNotFoundHandler(null);
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('completes real HTTP DELETE /api/task/:id over TCP with auth cookies and preserves remaining tasks and checklists', async () => {
    const { apiClient } = apiClientModule;
    const { deleteTask, getTasks, resolveTaskErrorMessage } = taskServiceModule;
    const originalBaseUrl = apiClient.defaults.baseURL;

    const tasksByUser = new Map([
      [
        'usr_alice',
        [
          {
            _id: 'alice_t1',
            title: 'Delete me',
            description: 'Task with checklist to remove',
            checklist: [
              { _id: 'c1', title: 'Removed item 1', isCompleted: false },
              { _id: 'c2', title: 'Removed item 2', isCompleted: true },
            ],
            isCompleted: false,
          },
          {
            _id: 'alice_t2',
            title: 'Keep me',
            description: 'Remaining task stays untouched',
            checklist: [{ _id: 'c3', title: 'Keep checklist item', isCompleted: true }],
            isCompleted: true,
          },
        ],
      ],
      [
        'usr_bob',
        [
          {
            _id: 'bob_t1',
            title: 'Bob task',
            description: 'Isolated from Alice',
            checklist: [{ _id: 'c4', title: 'Bob checklist item', isCompleted: false }],
            isCompleted: false,
          },
        ],
      ],
    ]);

    const observedDeleteRequests = [];

    const server = http.createServer((req, res) => {
      const cookieHeader = req.headers.cookie ?? '';
      const sessionMatch = /(?:^|;\s*)df_session=([^;]+)/.exec(cookieHeader);
      const token = sessionMatch?.[1];
      const userId =
        token === 'sess_alice'
          ? 'usr_alice'
          : token === 'sess_bob'
            ? 'usr_bob'
            : undefined;

      if (req.method === 'DELETE' && req.url?.startsWith('/api/task/')) {
        const taskId = decodeURIComponent(req.url.slice('/api/task/'.length));
        observedDeleteRequests.push({
          method: req.method,
          url: req.url,
          cookie: cookieHeader,
          taskId,
        });

        if (!userId) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: false,
              message: 'Authentication required. Please log in to continue.',
            })
          );
          return;
        }

        const userTasks = tasksByUser.get(userId) ?? [];
        const targetIndex = userTasks.findIndex((item) => item._id === taskId);
        if (targetIndex === -1) {
          const belongsToOtherUser = Array.from(tasksByUser.entries()).some(
            ([otherUser, list]) =>
              otherUser !== userId && list.some((item) => item._id === taskId)
          );
          res.writeHead(belongsToOtherUser ? 403 : 404, {
            'Content-Type': 'application/json',
          });
          res.end(
            JSON.stringify({
              success: false,
              message: belongsToOtherUser
                ? 'You do not have permission to delete this task.'
                : 'Task not found.',
            })
          );
          return;
        }

        const [deleted] = userTasks.splice(targetIndex, 1);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            success: true,
            message: 'Task deleted successfully.',
            data: deleted,
          })
        );
        return;
      }

      if (req.method === 'GET' && req.url === '/api/task') {
        if (!userId) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: false,
              message: 'Authentication required. Please log in to continue.',
            })
          );
          return;
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            success: true,
            data: tasksByUser.get(userId) ?? [],
          })
        );
        return;
      }

      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: 'Not found' }));
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');

    let activeSessionCookie = '';
    const reqInterceptorId = apiClient.interceptors.request.use((config) => {
      if (config.withCredentials && activeSessionCookie) {
        config.headers.Cookie = activeSessionCookie;
      }
      return config;
    });

    const resolverMessages = {
      serverError: 'Server error',
      networkError: 'Network error',
      notFoundError: 'Task not found. It may have been deleted.',
      fallbackError: 'Unable to delete task. Please try again.',
    };

    try {
      apiClient.defaults.baseURL = `http://127.0.0.1:${address.port}/api`;

      // Unauthenticated delete returns 401 and leaves tasks untouched
      await assert.rejects(
        () => deleteTask('alice_t1'),
        (err) => {
          assert.equal(
            resolveTaskErrorMessage(err, resolverMessages),
            'Authentication required. Please log in to continue.'
          );
          return true;
        }
      );
      assert.equal(tasksByUser.get('usr_alice')?.length, 2);

      // Authenticated Alice cannot delete Bob's task (403)
      activeSessionCookie = 'df_session=sess_alice';
      await assert.rejects(
        () => deleteTask('bob_t1'),
        (err) => {
          assert.equal(
            resolveTaskErrorMessage(err, resolverMessages),
            'You do not have permission to delete this task.'
          );
          return true;
        }
      );
      assert.equal(tasksByUser.get('usr_bob')?.length, 1);

      // Authenticated Alice deletes alice_t1
      const deleteResult = await deleteTask('alice_t1');
      assert.deepEqual(deleteResult, {
        deletedId: 'alice_t1',
        message: 'Task deleted successfully.',
      });

      const aliceTasks = await getTasks();
      assert.deepEqual(aliceTasks, [
        {
          id: 'alice_t2',
          title: 'Keep me',
          description: 'Remaining task stays untouched',
          checklist: [{ _id: 'c3', title: 'Keep checklist item', isCompleted: true }],
          completed: true,
        },
      ]);

      // Bob's tasks and checklist items remain completely unaffected
      activeSessionCookie = 'df_session=sess_bob';
      const bobTasks = await getTasks();
      assert.deepEqual(bobTasks, [
        {
          id: 'bob_t1',
          title: 'Bob task',
          description: 'Isolated from Alice',
          checklist: [{ _id: 'c4', title: 'Bob checklist item', isCompleted: false }],
          completed: false,
        },
      ]);

      assert.equal(observedDeleteRequests.length, 3);
      assert.equal(observedDeleteRequests[2].method, 'DELETE');
      assert.equal(observedDeleteRequests[2].url, '/api/task/alice_t1');
      assert.equal(observedDeleteRequests[2].cookie, 'df_session=sess_alice');
    } finally {
      apiClient.interceptors.request.eject(reqInterceptorId);
      apiClient.defaults.baseURL = originalBaseUrl;
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('sends PUT /api/task/updateTask/:id with title, description, and checklist, parses all responses, and handles errors', async () => {
    const { apiClient, parseBackendError, registerNotFoundHandler } = apiClientModule;
    const {
      applyTaskUpdate,
      parseUpdateTaskResponse,
      resolveTaskErrorMessage,
      updateTask,
    } = taskServiceModule;
    const { AxiosError } = await viteServer.ssrLoadModule('axios');
    const originalAdapter = apiClient.defaults.adapter;
    const capturedRequests = [];
    let notFoundCalls = 0;

    registerNotFoundHandler(() => {
      notFoundCalls += 1;
    });

    apiClient.defaults.adapter = async (config) => {
      capturedRequests.push(config);
      if (config.signal?.aborted) {
        const canceled = new Error('canceled');
        canceled.name = 'CanceledError';
        throw canceled;
      }

      const body = JSON.parse(config.data);
      return {
        data: {
          success: true,
          message: 'Task updated successfully.',
          data: {
            _id: '6753abc123def45678901234',
            title: body.title,
            description: body.description,
            checklist: body.checklist.map((item, idx) => ({
              _id: `chk_srv_${idx + 1}`,
              title: item.title,
              isCompleted: item.isCompleted,
            })),
            isCompleted: false,
            updatedAt: '2026-12-17T12:00:00.000Z',
          },
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    try {
      const result = await updateTask('6753abc123def45678901234', {
        title: '  Updated task title  ',
        description: '  Updated description  ',
        checklist: [
          { _id: 'chk_old_1', title: '  First checklist item  ', isCompleted: true },
          { title: 'Second checklist item', isCompleted: false },
          { title: '   ', isCompleted: true },
        ],
      });

      assert.equal(capturedRequests.length, 1);
      assert.equal(capturedRequests[0].method, 'put');
      assert.equal(capturedRequests[0].baseURL, '/api');
      assert.equal(capturedRequests[0].url, '/task/updateTask/6753abc123def45678901234');
      assert.equal(capturedRequests[0].withCredentials, true);
      assert.equal(capturedRequests[0].skipNotFoundInterceptor, true);
      assert.equal(capturedRequests[0].headers['Content-Type'], 'application/json');
      assert.deepEqual(JSON.parse(capturedRequests[0].data), {
        title: 'Updated task title',
        description: 'Updated description',
        checklist: [
          { title: 'First checklist item', isCompleted: true },
          { title: 'Second checklist item', isCompleted: false },
        ],
      });

      assert.equal(result.message, 'Task updated successfully.');
      assert.deepEqual(result.task, {
        id: '6753abc123def45678901234',
        title: 'Updated task title',
        description: 'Updated description',
        checklist: [
          { _id: 'chk_srv_1', title: 'First checklist item', isCompleted: true },
          { _id: 'chk_srv_2', title: 'Second checklist item', isCompleted: false },
        ],
        completed: false,
        updatedAt: '2026-12-17T12:00:00.000Z',
      });

      // Empty checklist is always sent as []
      await updateTask('task/special?1', {
        title: 'Cleared checklist task',
        description: '',
        checklist: [],
      });
      assert.equal(capturedRequests[1].url, '/task/updateTask/task%2Fspecial%3F1');
      assert.deepEqual(JSON.parse(capturedRequests[1].data), {
        title: 'Cleared checklist task',
        description: '',
        checklist: [],
      });

      await assert.rejects(
        () => updateTask('   ', { title: 'Missing ID', description: '', checklist: [] }),
        /Task identifier is required/
      );

      // Response parsing shapes
      assert.deepEqual(
        parseUpdateTaskResponse({
          success: true,
          message: 'Updated',
          task: {
            id: 't_2',
            title: 'Wrapped task',
            description: 'Details',
            checklist: [{ title: 'Step A', isCompleted: true }],
            priority: 'medium',
          },
        }),
        {
          task: {
            id: 't_2',
            title: 'Wrapped task',
            description: 'Details',
            checklist: [{ title: 'Step A', isCompleted: true }],
            priority: 'medium',
          },
          message: 'Updated',
        }
      );

      assert.deepEqual(
        parseUpdateTaskResponse(
          {
            success: true,
            message: 'Task updated.',
          },
          {
            id: 't_fallback',
            title: 'Fallback title',
            description: 'Fallback desc',
            checklist: [{ title: 'Check 1', isCompleted: true }],
          }
        ),
        {
          task: {
            id: 't_fallback',
            title: 'Fallback title',
            description: 'Fallback desc',
            checklist: [{ title: 'Check 1', isCompleted: true }],
          },
          message: 'Task updated.',
        }
      );

      assert.deepEqual(
        parseUpdateTaskResponse('', {
          id: 't_204',
          title: 'No content update',
          description: '',
          checklist: [],
        }),
        {
          task: {
            id: 't_204',
            title: 'No content update',
            description: '',
            checklist: [],
          },
        }
      );

      assert.throws(
        () => parseUpdateTaskResponse('<!doctype html><html></html>'),
        /Invalid task response/
      );
      assert.throws(
        () => parseUpdateTaskResponse({ unexpected: true }),
        /Invalid task response/
      );
      assert.throws(
        () => parseUpdateTaskResponse({ success: false, message: 'Task update rejected.' }),
        /Task update rejected\./
      );

      // Pure state merge helper
      const baseTask = {
        id: '6753abc123def45678901234',
        title: 'Old title',
        description: 'Old desc',
        checklist: [{ _id: 'c_old', title: 'Old item', isCompleted: false }],
        completed: true,
        priority: 'high',
        project: 'DevFlow Core',
        dueLabel: 'Tomorrow',
      };
      const merged = applyTaskUpdate(baseTask, {
        id: '6753abc123def45678901234',
        title: 'New title',
        description: '',
        checklist: [{ title: 'New item', isCompleted: true }],
      });
      assert.deepEqual(merged, {
        id: '6753abc123def45678901234',
        title: 'New title',
        description: '',
        checklist: [{ title: 'New item', isCompleted: true }],
        completed: true,
        priority: 'high',
        project: 'DevFlow Core',
        dueLabel: 'Tomorrow',
      });

      // Error handling (400 / 401 / 403 / 404 without global hijacking / 409 / 500 / network / 200 false / abort)
      const resolverMessages = {
        serverError: 'Server error',
        networkError: 'Network error',
        notFoundError: 'Task not found. It may have been deleted.',
        conflictError: 'A task with this title already exists.',
        fallbackError: 'Unable to update task. Please try again.',
      };

      for (const [status, data, expected] of [
        [
          400,
          {
            success: false,
            message: 'Validation failed.',
            errors: [{ field: 'checklist', message: 'Checklist item title is required.' }],
          },
          'Checklist item title is required.',
        ],
        [401, { success: false, message: 'Authentication required.' }, 'Authentication required.'],
        [403, { success: false, message: 'Permission denied.' }, 'Permission denied.'],
        [404, { success: false, message: 'Task not found.' }, 'Task not found.'],
        [404, '', 'Task not found. It may have been deleted.'],
        [409, { success: false, message: 'Duplicate task title.' }, 'Duplicate task title.'],
        [409, '', 'A task with this title already exists.'],
        [500, { success: false, message: 'MongoServerError: stack trace' }, 'Server error'],
      ]) {
        apiClient.defaults.adapter = async (config) => {
          throw new AxiosError(
            `Request failed with status code ${status}`,
            'ERR_BAD_REQUEST',
            config,
            {},
            {
              status,
              statusText: 'Error',
              headers: {},
              config,
              data,
            }
          );
        };

        await assert.rejects(
          () => updateTask('6753abc123def45678901234', { title: 'Test', description: '', checklist: [] }),
          (err) => {
            assert.equal(parseBackendError(err).statusCode, status);
            assert.equal(resolveTaskErrorMessage(err, resolverMessages), expected);
            return true;
          }
        );
      }
      assert.equal(notFoundCalls, 0, 'PUT /api/task/updateTask/:id 404 must not trigger full-page NotFoundView');

      apiClient.defaults.adapter = async (config) => {
        throw new AxiosError('Network Error', 'ERR_NETWORK', config);
      };
      await assert.rejects(
        () => updateTask('6753abc123def45678901234', { title: 'Offline', description: '', checklist: [] }),
        (err) => {
          assert.equal(resolveTaskErrorMessage(err, resolverMessages), 'Network error');
          return true;
        }
      );

      apiClient.defaults.adapter = async (config) => ({
        data: { success: false, message: 'Task cannot be edited while locked.' },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      });
      await assert.rejects(
        () => updateTask('6753abc123def45678901234', { title: 'Locked', description: '', checklist: [] }),
        (err) => {
          assert.equal(
            resolveTaskErrorMessage(err, resolverMessages),
            'Task cannot be edited while locked.'
          );
          return true;
        }
      );

      apiClient.defaults.adapter = async (config) => {
        if (config.signal?.aborted) {
          const canceled = new Error('canceled');
          canceled.name = 'CanceledError';
          throw canceled;
        }
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
      };
      const controller = new AbortController();
      controller.abort();
      await assert.rejects(
        () =>
          updateTask(
            '6753abc123def45678901234',
            { title: 'Aborted', description: '', checklist: [] },
            controller.signal
          ),
        (err) => err.name === 'CanceledError' || err.name === 'AbortError'
      );
    } finally {
      registerNotFoundHandler(null);
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('completes real HTTP PUT /api/task/updateTask/:id over TCP and persists updated title, description, and checklist across GET /api/task', async () => {
    const { apiClient } = apiClientModule;
    const { getTasks, resolveTaskErrorMessage, updateTask } = taskServiceModule;
    const originalBaseUrl = apiClient.defaults.baseURL;

    const tasksByUser = new Map([
      [
        'usr_alice',
        [
          {
            _id: 'alice_t1',
            title: 'Initial task title',
            description: 'Initial task description',
            checklist: [
              { _id: 'c1', title: 'Keep done item', isCompleted: true },
              { _id: 'c2', title: 'Edit and toggle me', isCompleted: false },
              { _id: 'c3', title: 'Delete me', isCompleted: false },
            ],
            isCompleted: false,
          },
          {
            _id: 'alice_t2',
            title: 'Untouched task',
            description: 'Remains unchanged',
            checklist: [{ _id: 'c4', title: 'Other task item', isCompleted: true }],
            isCompleted: true,
          },
        ],
      ],
      [
        'usr_bob',
        [
          {
            _id: 'bob_t1',
            title: 'Bob isolated task',
            description: 'Belongs to Bob',
            checklist: [{ _id: 'c5', title: 'Bob item', isCompleted: false }],
            isCompleted: false,
          },
        ],
      ],
    ]);

    const observedPutRequests = [];

    const server = http.createServer((req, res) => {
      const chunks = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => {
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const body = rawBody ? JSON.parse(rawBody) : null;
        const cookieHeader = req.headers.cookie ?? '';
        const sessionMatch = /(?:^|;\s*)df_session=([^;]+)/.exec(cookieHeader);
        const token = sessionMatch?.[1];
        const resolvedSession =
          token === 'sess_alice'
            ? 'usr_alice'
            : token === 'sess_bob'
              ? 'usr_bob'
              : undefined;

        if (req.method === 'PUT' && req.url?.startsWith('/api/task/updateTask/')) {
          const taskId = decodeURIComponent(req.url.slice('/api/task/updateTask/'.length));
          observedPutRequests.push({
            method: req.method,
            url: req.url,
            cookie: cookieHeader,
            body,
          });

          if (!resolvedSession) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message: 'Authentication required. Please log in to continue.',
              })
            );
            return;
          }

          const userTasks = tasksByUser.get(resolvedSession) ?? [];
          const targetTask = userTasks.find((item) => item._id === taskId);
          if (!targetTask) {
            const belongsToOther = Array.from(tasksByUser.entries()).some(
              ([otherKey, list]) =>
                otherKey !== resolvedSession && list.some((item) => item._id === taskId)
            );
            res.writeHead(belongsToOther ? 403 : 404, {
              'Content-Type': 'application/json',
            });
            res.end(
              JSON.stringify({
                success: false,
                message: belongsToOther
                  ? 'You do not have permission to update this task.'
                  : 'Task not found.',
              })
            );
            return;
          }

          if (!body?.title || !Array.isArray(body?.checklist)) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message: 'Valid title and checklist array are required.',
              })
            );
            return;
          }

          targetTask.title = body.title;
          targetTask.description = body.description ?? '';
          targetTask.checklist = body.checklist.map((item, idx) => ({
            _id: `persisted_chk_${idx + 1}`,
            title: item.title,
            isCompleted: Boolean(item.isCompleted),
          }));

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              message: 'Task updated successfully.',
              data: targetTask,
            })
          );
          return;
        }

        if (req.method === 'GET' && req.url === '/api/task') {
          if (!resolvedSession) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message: 'Authentication required. Please log in to continue.',
              })
            );
            return;
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              data: tasksByUser.get(resolvedSession) ?? [],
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

    let activeSessionCookie = '';
    const reqInterceptorId = apiClient.interceptors.request.use((config) => {
      if (config.withCredentials && activeSessionCookie) {
        config.headers.Cookie = activeSessionCookie;
      }
      return config;
    });

    const resolverMessages = {
      serverError: 'Server error',
      networkError: 'Network error',
      notFoundError: 'Task not found.',
      fallbackError: 'Unable to update task.',
    };

    try {
      apiClient.defaults.baseURL = `http://127.0.0.1:${address.port}/api`;

      // Unauthenticated update rejected with 401 and leaves tasks intact
      await assert.rejects(
        () =>
          updateTask('alice_t1', {
            title: 'Unauthorized update',
            description: '',
            checklist: [],
          }),
        (err) => {
          assert.equal(
            resolveTaskErrorMessage(err, resolverMessages),
            'Authentication required. Please log in to continue.'
          );
          return true;
        }
      );

      // Alice cannot update Bob's task (403)
      activeSessionCookie = 'df_session=sess_alice';
      await assert.rejects(
        () =>
          updateTask('bob_t1', {
            title: 'Forbidden update',
            description: '',
            checklist: [],
          }),
        (err) => {
          assert.equal(
            resolveTaskErrorMessage(err, resolverMessages),
            'You do not have permission to update this task.'
          );
          return true;
        }
      );

      // Alice edits title, description, edits existing item (preserving completion), toggles an item, deletes an item, and adds a new item
      const updateResult = await updateTask('alice_t1', {
        title: 'Updated task title',
        description: 'Updated description',
        checklist: [
          { title: 'Keep done item (renamed)', isCompleted: true },
          { title: 'Edited and toggled item', isCompleted: true },
          { title: 'Newly added item', isCompleted: false },
        ],
      });

      assert.equal(updateResult.message, 'Task updated successfully.');
      assert.equal(updateResult.task.title, 'Updated task title');
      assert.equal(updateResult.task.description, 'Updated description');
      assert.deepEqual(updateResult.task.checklist, [
        { _id: 'persisted_chk_1', title: 'Keep done item (renamed)', isCompleted: true },
        { _id: 'persisted_chk_2', title: 'Edited and toggled item', isCompleted: true },
        { _id: 'persisted_chk_3', title: 'Newly added item', isCompleted: false },
      ]);

      // Fetch tasks again via GET /api/task to verify server persistence and isolation
      const persistedAliceTasks = await getTasks();
      assert.deepEqual(persistedAliceTasks, [
        {
          id: 'alice_t1',
          title: 'Updated task title',
          description: 'Updated description',
          checklist: [
            { _id: 'persisted_chk_1', title: 'Keep done item (renamed)', isCompleted: true },
            { _id: 'persisted_chk_2', title: 'Edited and toggled item', isCompleted: true },
            { _id: 'persisted_chk_3', title: 'Newly added item', isCompleted: false },
          ],
          completed: false,
        },
        {
          id: 'alice_t2',
          title: 'Untouched task',
          description: 'Remains unchanged',
          checklist: [{ _id: 'c4', title: 'Other task item', isCompleted: true }],
          completed: true,
        },
      ]);

      // Deleting all checklist items persists as []
      await updateTask('alice_t1', {
        title: 'Task with cleared checklist',
        description: '',
        checklist: [],
      });
      const afterClearTasks = await getTasks();
      assert.equal(afterClearTasks[0].title, 'Task with cleared checklist');
      assert.equal(afterClearTasks[0].description, '');
      assert.deepEqual(afterClearTasks[0].checklist, []);

      // Bob's task remains completely unaffected
      activeSessionCookie = 'df_session=sess_bob';
      const bobTasks = await getTasks();
      assert.deepEqual(bobTasks, [
        {
          id: 'bob_t1',
          title: 'Bob isolated task',
          description: 'Belongs to Bob',
          checklist: [{ _id: 'c5', title: 'Bob item', isCompleted: false }],
          completed: false,
        },
      ]);

      assert.equal(observedPutRequests.length, 4);
      assert.equal(observedPutRequests[2].method, 'PUT');
      assert.equal(observedPutRequests[2].url, '/api/task/updateTask/alice_t1');
      assert.equal(observedPutRequests[2].cookie, 'df_session=sess_alice');
      assert.deepEqual(observedPutRequests[2].body, {
        title: 'Updated task title',
        description: 'Updated description',
        checklist: [
          { title: 'Keep done item (renamed)', isCompleted: true },
          { title: 'Edited and toggled item', isCompleted: true },
          { title: 'Newly added item', isCompleted: false },
        ],
      });
    } finally {
      apiClient.interceptors.request.eject(reqInterceptorId);
      apiClient.defaults.baseURL = originalBaseUrl;
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('sends PUT /api/task/:id/checklist-status/:checklistID with { isCompleted }, parses all shapes, isolates sibling items, and handles errors', async () => {
    const { apiClient, parseBackendError, registerNotFoundHandler } = apiClientModule;
    const {
      applyChecklistStatusUpdate,
      getChecklistItemIdentifier,
      getChecklistItemUpdateKey,
      isChecklistItemCompleted,
      parseUpdateChecklistStatusResponse,
      resolveTaskErrorMessage,
      setChecklistItemCompleted,
      updateChecklistItemStatus,
    } = taskServiceModule;
    const { AxiosError } = await viteServer.ssrLoadModule('axios');
    const originalAdapter = apiClient.defaults.adapter;
    const capturedRequests = [];
    let notFoundCalls = 0;

    registerNotFoundHandler(() => {
      notFoundCalls += 1;
    });

    apiClient.defaults.adapter = async (config) => {
      capturedRequests.push(config);
      if (config.signal?.aborted) {
        const canceled = new Error('canceled');
        canceled.name = 'CanceledError';
        throw canceled;
      }

      const body = JSON.parse(config.data);
      return {
        data: {
          success: true,
          message: 'Checklist item status updated.',
          data: {
            _id: '6753abc123def45678901234',
            title: 'Ship checklist updates',
            checklist: [
              { _id: 'chk_101', title: 'Toggle target item', isCompleted: body.isCompleted },
              { _id: 'chk_102', title: 'Sibling stays false', isCompleted: false },
            ],
            isCompleted: false,
            updatedAt: '2026-12-18T14:30:00.000Z',
          },
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    try {
      const result = await updateChecklistItemStatus(
        '6753abc123def45678901234',
        'chk_101',
        { isCompleted: true }
      );

      assert.equal(capturedRequests.length, 1);
      assert.equal(capturedRequests[0].method, 'put');
      assert.equal(capturedRequests[0].baseURL, '/api');
      assert.equal(
        capturedRequests[0].url,
        '/task/6753abc123def45678901234/checklist-status/chk_101'
      );
      assert.equal(capturedRequests[0].withCredentials, true);
      assert.equal(capturedRequests[0].skipNotFoundInterceptor, true);
      assert.equal(capturedRequests[0].headers['Content-Type'], 'application/json');
      assert.deepEqual(JSON.parse(capturedRequests[0].data), { isCompleted: true });

      assert.equal(result.message, 'Checklist item status updated.');
      assert.equal(result.checklistStatus.taskId, '6753abc123def45678901234');
      assert.equal(result.checklistStatus.checklistId, 'chk_101');
      assert.equal(result.checklistStatus.isCompleted, true);
      assert.equal(result.checklistStatus.taskCompleted, false);
      assert.equal(result.checklistStatus.updatedAt, '2026-12-18T14:30:00.000Z');
      assert.deepEqual(result.checklistStatus.checklist, [
        { _id: 'chk_101', title: 'Toggle target item', isCompleted: true },
        { _id: 'chk_102', title: 'Sibling stays false', isCompleted: false },
      ]);

      // Encodes IDs safely and validates required inputs
      await updateChecklistItemStatus('task/a?1', 'chk/b?2', { isCompleted: false });
      assert.equal(
        capturedRequests[1].url,
        '/task/task%2Fa%3F1/checklist-status/chk%2Fb%3F2'
      );
      assert.deepEqual(JSON.parse(capturedRequests[1].data), { isCompleted: false });

      await assert.rejects(
        () => updateChecklistItemStatus('   ', 'chk_101', { isCompleted: true }),
        /Task identifier is required/
      );
      await assert.rejects(
        () => updateChecklistItemStatus('task_1', '   ', { isCompleted: true }),
        /Checklist item identifier is required/
      );
      await assert.rejects(
        () => updateChecklistItemStatus('task_1', 'chk_101', { isCompleted: 'yes' }),
        /Checklist completion status must be a boolean/
      );

      // Response parser handles checklistItem object, data item object, confirmation-only, and 204 empty
      const itemOnlyParsed = parseUpdateChecklistStatusResponse(
        {
          success: true,
          message: 'Checklist item updated.',
          data: { _id: 'chk_101', title: 'Renamed on server', isCompleted: true },
        },
        'task_1',
        'chk_101',
        true
      );
      assert.equal(itemOnlyParsed.checklistStatus.isCompleted, true);
      assert.equal(itemOnlyParsed.checklistStatus.taskCompleted, undefined);
      assert.deepEqual(itemOnlyParsed.checklistStatus.checklistItem, {
        id: 'chk_101',
        title: 'Renamed on server',
        isCompleted: true,
      });

      assert.deepEqual(
        parseUpdateChecklistStatusResponse(
          {
            success: true,
            checklistItem: { id: 'chk_2', title: 'Direct item', isCompleted: false },
          },
          'task_1',
          'chk_2',
          false
        ),
        {
          checklistStatus: {
            taskId: 'task_1',
            checklistId: 'chk_2',
            isCompleted: false,
            checklistItem: { id: 'chk_2', title: 'Direct item', isCompleted: false },
          },
        }
      );

      assert.deepEqual(
        parseUpdateChecklistStatusResponse(
          { success: true, message: 'Checklist status updated.' },
          'task_1',
          'chk_3',
          true
        ),
        {
          checklistStatus: {
            taskId: 'task_1',
            checklistId: 'chk_3',
            isCompleted: true,
          },
          message: 'Checklist status updated.',
        }
      );

      assert.deepEqual(
        parseUpdateChecklistStatusResponse('', 'task_1', 'chk_4', false),
        {
          checklistStatus: {
            taskId: 'task_1',
            checklistId: 'chk_4',
            isCompleted: false,
          },
        }
      );

      assert.throws(
        () => parseUpdateChecklistStatusResponse({ unexpected: true }, 't_1', 'c_1', true),
        /Invalid task response/
      );
      assert.throws(
        () => parseUpdateChecklistStatusResponse('<!doctype html><html></html>', 't_1', 'c_1', true),
        /Invalid task response/
      );
      assert.throws(
        () =>
          parseUpdateChecklistStatusResponse(
            { success: false, message: 'Checklist item not found.' },
            't_1',
            'c_1',
            true
          ),
        /Checklist item not found\./
      );

      // Pure state helpers leave sibling checklist items and parent task completion completely untouched
      const siblingItem = { _id: 'chk_102', title: 'Sibling stays false', isCompleted: false };
      const doneSibling = { _id: 'chk_103', title: 'Sibling stays true', isCompleted: true };
      const baseTask = {
        id: '6753abc123def45678901234',
        title: 'Ship checklist updates',
        description: 'Task description',
        checklist: [
          { _id: 'chk_101', title: 'Toggle target item', isCompleted: false },
          siblingItem,
          doneSibling,
        ],
        completed: false,
        priority: 'high',
      };

      assert.equal(getChecklistItemIdentifier(baseTask.checklist[0]), 'chk_101');
      assert.equal(getChecklistItemIdentifier('Plain string item'), undefined);
      assert.equal(isChecklistItemCompleted(baseTask.checklist[0]), false);
      assert.equal(isChecklistItemCompleted(doneSibling), true);
      assert.notEqual(
        getChecklistItemUpdateKey('a:b', 'c'),
        getChecklistItemUpdateKey('a', 'b:c')
      );

      const optimistic = setChecklistItemCompleted(baseTask, 'chk_101', true);
      assert.equal(optimistic.completed, false);
      assert.equal(optimistic.checklist[0].isCompleted, true);
      assert.strictEqual(optimistic.checklist[1], siblingItem);
      assert.strictEqual(optimistic.checklist[2], doneSibling);

      const reconciledItemOnly = applyChecklistStatusUpdate(
        optimistic,
        itemOnlyParsed.checklistStatus,
        'chk_101'
      );
      assert.equal(reconciledItemOnly.completed, false);
      assert.equal(reconciledItemOnly.checklist[0].title, 'Renamed on server');
      assert.equal(reconciledItemOnly.checklist[0].isCompleted, true);
      assert.strictEqual(reconciledItemOnly.checklist[1], siblingItem);
      assert.strictEqual(reconciledItemOnly.checklist[2], doneSibling);

      const reverted = setChecklistItemCompleted(optimistic, 'chk_101', false);
      assert.equal(reverted.checklist[0].isCompleted, false);
      assert.strictEqual(reverted.checklist[1], siblingItem);
      assert.strictEqual(reverted.checklist[2], doneSibling);

      // Error handling (400 / 401 / 403 / 404 without global hijacking / 500 / network / 200 false / abort)
      const resolverMessages = {
        serverError: 'Server error',
        networkError: 'Network error',
        notFoundError: 'Checklist item or task not found. It may have been deleted.',
        fallbackError: 'Unable to update checklist item status. Please try again.',
      };

      for (const [status, data, expected] of [
        [
          400,
          {
            success: false,
            message: 'Validation failed.',
            errors: [{ field: 'isCompleted', message: 'isCompleted must be a boolean.' }],
          },
          'isCompleted must be a boolean.',
        ],
        [401, { success: false, message: 'Authentication required.' }, 'Authentication required.'],
        [403, { success: false, message: 'Permission denied.' }, 'Permission denied.'],
        [404, { success: false, message: 'Checklist item not found.' }, 'Checklist item not found.'],
        [404, '', 'Checklist item or task not found. It may have been deleted.'],
        [500, { success: false, message: 'MongoServerError: stack trace' }, 'Server error'],
      ]) {
        apiClient.defaults.adapter = async (config) => {
          throw new AxiosError(
            `Request failed with status code ${status}`,
            'ERR_BAD_REQUEST',
            config,
            {},
            {
              status,
              statusText: 'Error',
              headers: {},
              config,
              data,
            }
          );
        };

        await assert.rejects(
          () =>
            updateChecklistItemStatus('6753abc123def45678901234', 'chk_101', {
              isCompleted: true,
            }),
          (err) => {
            assert.equal(parseBackendError(err).statusCode, status);
            assert.equal(resolveTaskErrorMessage(err, resolverMessages), expected);
            return true;
          }
        );
      }
      assert.equal(
        notFoundCalls,
        0,
        'PUT /api/task/:id/checklist-status/:checklistID 404 must not trigger full-page NotFoundView'
      );

      apiClient.defaults.adapter = async (config) => {
        throw new AxiosError('Network Error', 'ERR_NETWORK', config);
      };
      await assert.rejects(
        () =>
          updateChecklistItemStatus('6753abc123def45678901234', 'chk_101', {
            isCompleted: true,
          }),
        (err) => {
          assert.equal(resolveTaskErrorMessage(err, resolverMessages), 'Network error');
          return true;
        }
      );

      apiClient.defaults.adapter = async (config) => {
        if (config.signal?.aborted) {
          const canceled = new Error('canceled');
          canceled.name = 'CanceledError';
          throw canceled;
        }
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
      };
      const controller = new AbortController();
      controller.abort();
      await assert.rejects(
        () =>
          updateChecklistItemStatus(
            '6753abc123def45678901234',
            'chk_101',
            { isCompleted: true },
            controller.signal
          ),
        (err) => err.name === 'CanceledError' || err.name === 'AbortError'
      );
    } finally {
      registerNotFoundHandler(null);
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('completes real HTTP PUT /api/task/:id/checklist-status/:checklistID over TCP with auth cookies and isolates sibling items and users', async () => {
    const { apiClient } = apiClientModule;
    const { getTasks, resolveTaskErrorMessage, updateChecklistItemStatus } =
      taskServiceModule;
    const originalBaseUrl = apiClient.defaults.baseURL;

    const tasksByUser = new Map([
      [
        'usr_alice',
        [
          {
            _id: 'alice_t1',
            title: 'Alice task with checklist',
            description: 'Verify checklist-status endpoint',
            checklist: [
              { _id: 'chk_a1', title: 'Checklist 1', isCompleted: false },
              { _id: 'chk_a2', title: 'Checklist 2', isCompleted: true },
            ],
            isCompleted: false,
          },
          {
            _id: 'alice_t2',
            title: 'Alice second task',
            description: 'Must remain untouched',
            checklist: [{ _id: 'chk_a3', title: 'Other task item', isCompleted: false }],
            isCompleted: false,
          },
        ],
      ],
      [
        'usr_bob',
        [
          {
            _id: 'bob_t1',
            title: 'Bob isolated task',
            description: 'Belongs to Bob',
            checklist: [{ _id: 'chk_b1', title: 'Bob item', isCompleted: false }],
            isCompleted: false,
          },
        ],
      ],
    ]);

    const observedChecklistRequests = [];

    const server = http.createServer((req, res) => {
      const chunks = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => {
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const body = rawBody ? JSON.parse(rawBody) : null;
        const cookieHeader = req.headers.cookie ?? '';
        const sessionMatch = /(?:^|;\s*)df_session=([^;]+)/.exec(cookieHeader);
        const token = sessionMatch?.[1];
        const resolvedSession =
          token === 'sess_alice'
            ? 'usr_alice'
            : token === 'sess_bob'
              ? 'usr_bob'
              : undefined;

        const checklistMatch = /^\/api\/task\/([^/]+)\/checklist-status\/([^/]+)$/.exec(
          req.url ?? ''
        );
        if (req.method === 'PUT' && checklistMatch) {
          const taskId = decodeURIComponent(checklistMatch[1]);
          const checklistId = decodeURIComponent(checklistMatch[2]);
          observedChecklistRequests.push({
            method: req.method,
            url: req.url,
            cookie: cookieHeader,
            taskId,
            checklistId,
            body,
          });

          if (!resolvedSession) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message: 'Authentication required. Please log in to continue.',
              })
            );
            return;
          }

          const userTasks = tasksByUser.get(resolvedSession) ?? [];
          const targetTask = userTasks.find((item) => item._id === taskId);
          if (!targetTask) {
            const belongsToOther = Array.from(tasksByUser.entries()).some(
              ([otherKey, list]) =>
                otherKey !== resolvedSession && list.some((item) => item._id === taskId)
            );
            res.writeHead(belongsToOther ? 403 : 404, {
              'Content-Type': 'application/json',
            });
            res.end(
              JSON.stringify({
                success: false,
                message: belongsToOther
                  ? 'You do not have permission to update this task.'
                  : 'Task not found.',
              })
            );
            return;
          }

          if (typeof body?.isCompleted !== 'boolean' || Object.keys(body).length !== 1) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message: 'Only boolean isCompleted is allowed.',
              })
            );
            return;
          }

          const targetItem = targetTask.checklist.find(
            (entry) => entry._id === checklistId
          );
          if (!targetItem) {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message: 'Checklist item not found.',
              })
            );
            return;
          }

          targetItem.isCompleted = body.isCompleted;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              message: 'Checklist item status updated.',
              data: targetTask,
            })
          );
          return;
        }

        if (req.method === 'GET' && req.url === '/api/task') {
          if (!resolvedSession) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message: 'Authentication required. Please log in to continue.',
              })
            );
            return;
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              data: tasksByUser.get(resolvedSession) ?? [],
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

    let activeSessionCookie = '';
    const reqInterceptorId = apiClient.interceptors.request.use((config) => {
      if (config.withCredentials && activeSessionCookie) {
        config.headers.Cookie = activeSessionCookie;
      }
      return config;
    });

    const resolverMessages = {
      serverError: 'Server error',
      networkError: 'Network error',
      notFoundError: 'Checklist item or task not found.',
      fallbackError: 'Unable to update checklist item status.',
    };

    try {
      apiClient.defaults.baseURL = `http://127.0.0.1:${address.port}/api`;

      // Unauthenticated request returns 401 and leaves server state untouched
      await assert.rejects(
        () => updateChecklistItemStatus('alice_t1', 'chk_a1', { isCompleted: true }),
        (err) => {
          assert.equal(
            resolveTaskErrorMessage(err, resolverMessages),
            'Authentication required. Please log in to continue.'
          );
          return true;
        }
      );

      // Alice cannot toggle Bob's checklist item (403)
      activeSessionCookie = 'df_session=sess_alice';
      await assert.rejects(
        () => updateChecklistItemStatus('bob_t1', 'chk_b1', { isCompleted: true }),
        (err) => {
          assert.equal(
            resolveTaskErrorMessage(err, resolverMessages),
            'You do not have permission to update this task.'
          );
          return true;
        }
      );

      // Missing checklist item returns 404 without altering existing items
      await assert.rejects(
        () => updateChecklistItemStatus('alice_t1', 'chk_missing', { isCompleted: true }),
        (err) => {
          assert.equal(
            resolveTaskErrorMessage(err, resolverMessages),
            'Checklist item not found.'
          );
          return true;
        }
      );

      // Alice marks chk_a1 completed -> persisted across GET /api/task; chk_a2 and alice_t2 stay untouched
      const checkedResult = await updateChecklistItemStatus('alice_t1', 'chk_a1', {
        isCompleted: true,
      });
      assert.equal(checkedResult.checklistStatus.isCompleted, true);
      assert.equal(checkedResult.message, 'Checklist item status updated.');

      let aliceTasks = await getTasks();
      assert.deepEqual(aliceTasks[0].checklist, [
        { _id: 'chk_a1', title: 'Checklist 1', isCompleted: true },
        { _id: 'chk_a2', title: 'Checklist 2', isCompleted: true },
      ]);
      assert.equal(aliceTasks[0].completed, false);
      assert.deepEqual(aliceTasks[1].checklist, [
        { _id: 'chk_a3', title: 'Other task item', isCompleted: false },
      ]);

      // Alice unchecks chk_a2 -> persisted across GET /api/task; chk_a1 remains true
      const uncheckedResult = await updateChecklistItemStatus('alice_t1', 'chk_a2', {
        isCompleted: false,
      });
      assert.equal(uncheckedResult.checklistStatus.isCompleted, false);

      aliceTasks = await getTasks();
      assert.deepEqual(aliceTasks[0].checklist, [
        { _id: 'chk_a1', title: 'Checklist 1', isCompleted: true },
        { _id: 'chk_a2', title: 'Checklist 2', isCompleted: false },
      ]);

      // Bob's task and checklist item remain completely unaffected
      activeSessionCookie = 'df_session=sess_bob';
      const bobTasks = await getTasks();
      assert.deepEqual(bobTasks, [
        {
          id: 'bob_t1',
          title: 'Bob isolated task',
          description: 'Belongs to Bob',
          checklist: [{ _id: 'chk_b1', title: 'Bob item', isCompleted: false }],
          completed: false,
        },
      ]);

      assert.equal(observedChecklistRequests.length, 5);
      assert.equal(observedChecklistRequests[3].method, 'PUT');
      assert.equal(
        observedChecklistRequests[3].url,
        '/api/task/alice_t1/checklist-status/chk_a1'
      );
      assert.equal(observedChecklistRequests[3].cookie, 'df_session=sess_alice');
      assert.deepEqual(observedChecklistRequests[3].body, { isCompleted: true });
      assert.equal(
        observedChecklistRequests[4].url,
        '/api/task/alice_t1/checklist-status/chk_a2'
      );
      assert.deepEqual(observedChecklistRequests[4].body, { isCompleted: false });
    } finally {
      apiClient.interceptors.request.eject(reqInterceptorId);
      apiClient.defaults.baseURL = originalBaseUrl;
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('keeps taskService.ts decoupled from UI components, storage, and client-side business logic', async () => {
    const source = await fs.readFile(
      path.join(frontendRoot, 'src/services/taskService.ts'),
      'utf8'
    );

    assert.match(source, /from '\.\/apiClient'/);
    assert.equal(/from ['"]react['"]|react-router-dom|components\/|pages\/|context\/|i18n\//i.test(source), false);
    assert.equal(/document\.cookie|localStorage|sessionStorage/i.test(source), false);
    assert.equal(/\b(userId|user_id|creator|owner)\b/i.test(source), false);
  });
});
