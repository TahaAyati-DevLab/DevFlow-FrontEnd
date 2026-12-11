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
