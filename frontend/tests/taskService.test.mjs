import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createServer } from 'vite';

const frontendRoot = path.resolve(import.meta.dirname, '..');

let viteServer;
let apiClientModule;
let taskServiceModule;

describe('DevFlow task creation service', () => {
  before(async () => {
    viteServer = await createServer({
      root: frontendRoot,
      logLevel: 'silent',
      server: { middlewareMode: true },
      appType: 'custom',
    });

    apiClientModule = await viteServer.ssrLoadModule('/src/services/apiClient.ts');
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

  it('keeps taskService.ts decoupled from UI components, storage, and client-side business logic', async () => {
    const source = await fs.readFile(
      path.join(frontendRoot, 'src/services/taskService.ts'),
      'utf8'
    );

    assert.match(source, /from '\.\/apiClient'/);
    assert.equal(/from ['"]react['"]|react-router-dom|components\/|pages\/|context\/|i18n\//i.test(source), false);
    assert.equal(/document\.cookie|localStorage|sessionStorage/i.test(source), false);
  });
});
