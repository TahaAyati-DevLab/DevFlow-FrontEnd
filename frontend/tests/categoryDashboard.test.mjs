import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

const frontendRoot = path.resolve(import.meta.dirname, '..');

let viteServer;
let apiClientModule;
let dashboardServiceModule;
let categoryServiceModule;
let mainLayoutModule;
let navbarModule;
let sidebarModule;
let createMenuModule;
let welcomeCardModule;
let settingsSectionModule;
let categoriesSectionModule;
let createCategoryModalModule;
let editCategoryModalModule;
let deleteCategoryModalModule;
let dashboardPageModule;
let transientAuthNoticeModule;
let translationsModule;
let locationServiceModule;
let formatLocaleModule;

describe('DevFlow dashboard, category management, UX & performance refinements', () => {
  before(async () => {
    viteServer = await createServer({
      root: frontendRoot,
      logLevel: 'silent',
      server: { middlewareMode: true },
      appType: 'custom',
    });

    apiClientModule = await viteServer.ssrLoadModule('/src/services/apiClient.ts');
    dashboardServiceModule = await viteServer.ssrLoadModule('/src/services/dashboardService.ts');
    categoryServiceModule = await viteServer.ssrLoadModule('/src/services/categoryService.ts');
    mainLayoutModule = await viteServer.ssrLoadModule('/src/layouts/MainLayout.tsx');
    navbarModule = await viteServer.ssrLoadModule('/src/components/layout/Navbar.tsx');
    sidebarModule = await viteServer.ssrLoadModule('/src/components/layout/Sidebar.tsx');
    createMenuModule = await viteServer.ssrLoadModule('/src/components/layout/CreateMenu.tsx');
    welcomeCardModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/WelcomeOverviewCard.tsx'
    );
    settingsSectionModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/SettingsSection.tsx'
    );
    categoriesSectionModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/CategoriesSection.tsx'
    );
    createCategoryModalModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/CreateCategoryModal.tsx'
    );
    editCategoryModalModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/EditCategoryModal.tsx'
    );
    deleteCategoryModalModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/DeleteCategoryModal.tsx'
    );
    dashboardPageModule = await viteServer.ssrLoadModule('/src/pages/dashboard/DashboardPage.tsx');
    transientAuthNoticeModule = await viteServer.ssrLoadModule('/src/utils/transientAuthNotice.ts');
    translationsModule = await viteServer.ssrLoadModule('/src/i18n/translations.ts');
    locationServiceModule = await viteServer.ssrLoadModule('/src/services/locationService.ts');
    formatLocaleModule = await viteServer.ssrLoadModule('/src/utils/formatLocale.ts');
  });

  after(async () => {
    await viteServer?.close();
  });

  it('parses backend categories in parseDashboardResponse and defaults missing categories to []', () => {
    const { parseDashboardResponse } = dashboardServiceModule;

    const withCategories = parseDashboardResponse({
      user: { name: 'Alex Morgan' },
      categories: [
        { id: 'cat_1', title: 'Platform Engineering' },
        { id: 'cat_2', title: 'Design Systems' },
      ],
    });
    assert.deepEqual(withCategories.categories, [
      { id: 'cat_1', title: 'Platform Engineering' },
      { id: 'cat_2', title: 'Design Systems' },
    ]);

    const withoutCategories = parseDashboardResponse({
      user: { name: 'Alex Morgan' },
    });
    assert.deepEqual(withoutCategories.categories, []);
  });

  it('sends GET /api/category with withCredentials: true, parses backend payloads, handles 404/errors safely, and supports AbortSignal', async () => {
    const { apiClient, registerNotFoundHandler } = apiClientModule;
    const { getCategories, parseCategoriesResponse, resolveCategoryErrorMessage } =
      categoryServiceModule;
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
          data: [
            { _id: 'cat_10', title: 'Platform Engineering', creator: 'usr_1' },
            { id: 'cat_11', name: 'Design Systems' },
          ],
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    try {
      const categories = await getCategories();
      assert.equal(capturedRequests.length, 1);
      assert.equal(capturedRequests[0].method, 'get');
      assert.equal(capturedRequests[0].baseURL, '/api');
      assert.equal(capturedRequests[0].url, '/category');
      assert.equal(capturedRequests[0].withCredentials, true);
      assert.equal(capturedRequests[0].skipNotFoundInterceptor, true);
      assert.deepEqual(categories, [
        { id: 'cat_10', title: 'Platform Engineering' },
        { id: 'cat_11', title: 'Design Systems' },
      ]);

      assert.deepEqual(
        parseCategoriesResponse([
          { _id: '1', title: 'Backend' },
          { id: 2, title: 'Frontend' },
        ]),
        [
          { id: '1', title: 'Backend' },
          { id: '2', title: 'Frontend' },
        ]
      );
      assert.deepEqual(
        parseCategoriesResponse({ categories: [{ id: '3', title: 'Infra' }] }),
        [{ id: '3', title: 'Infra' }]
      );
      assert.deepEqual(
        parseCategoriesResponse({ data: { categories: [{ id: '4', title: 'QA' }] } }),
        [{ id: '4', title: 'QA' }]
      );
      assert.deepEqual(parseCategoriesResponse([]), []);
      assert.deepEqual(parseCategoriesResponse({ success: true, data: [] }), []);

      assert.throws(
        () => parseCategoriesResponse('<!doctype html><html></html>'),
        /Invalid categories response/
      );
      assert.throws(
        () => parseCategoriesResponse({ success: false, message: 'Forbidden resource' }),
        /Forbidden resource/
      );

      apiClient.defaults.adapter = async (config) => {
        throw new AxiosError(
          'Request failed with status code 404',
          'ERR_BAD_REQUEST',
          config,
          {},
          {
            status: 404,
            statusText: 'Not Found',
            headers: {},
            config,
            data: { success: false, message: 'No category endpoint found.' },
          }
        );
      };

      await assert.rejects(
        () => getCategories(),
        (err) => {
          const message = resolveCategoryErrorMessage(err, {
            serverError: 'Server error',
            networkError: 'Network error',
            fallbackError: 'Fallback error',
          });
          assert.equal(message, 'No category endpoint found.');
          return true;
        }
      );
      assert.equal(notFoundCalls, 0, 'GET /api/category 404 must not hijack full-page NotFoundView');

      const controller = new AbortController();
      controller.abort();
      await assert.rejects(() => getCategories(controller.signal));
    } finally {
      registerNotFoundHandler(null);
      apiClient.defaults.adapter = originalAdapter;
    }

    // Real HTTP integration check over TCP
    const originalBaseUrl = apiClient.defaults.baseURL;
    const receivedRequests = [];
    const server = http.createServer((req, res) => {
      receivedRequests.push({
        method: req.method,
        url: req.url,
        cookie: req.headers.cookie ?? '',
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: true,
          data: [{ _id: 'srv_1', title: 'Cloud Ops' }],
        })
      );
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');

    try {
      apiClient.defaults.baseURL = `http://127.0.0.1:${address.port}/api`;
      const serverCategories = await getCategories();
      assert.equal(receivedRequests.length, 1);
      assert.equal(receivedRequests[0].method, 'GET');
      assert.equal(receivedRequests[0].url, '/api/category');
      assert.deepEqual(serverCategories, [{ id: 'srv_1', title: 'Cloud Ops' }]);
    } finally {
      apiClient.defaults.baseURL = originalBaseUrl;
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('sends POST /api/category/ with withCredentials: true, parses 201 payload, and supports AbortSignal', async () => {
    const { apiClient } = apiClientModule;
    const { createCategory, parseCreateCategoryResponse } = categoryServiceModule;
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
          message: 'Category created successfully.',
          data: {
            _id: '6753abc123',
            title: 'Backend API',
            creator: 'usr_1',
          },
        },
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
      };
    };

    try {
      const result = await createCategory({ title: '  Backend API  ' });
      assert.equal(capturedRequests.length, 1);
      assert.equal(capturedRequests[0].method, 'post');
      assert.equal(capturedRequests[0].baseURL, '/api');
      assert.equal(capturedRequests[0].url, '/category/');
      assert.equal(capturedRequests[0].withCredentials, true);
      assert.deepEqual(JSON.parse(capturedRequests[0].data), { title: 'Backend API' });
      assert.equal(result.message, 'Category created successfully.');
      assert.deepEqual(result.category, {
        id: '6753abc123',
        title: 'Backend API',
      });

      const directPayload = parseCreateCategoryResponse({
        id: 'cat_42',
        title: 'Design Systems',
        message: 'Created',
      });
      assert.equal(directPayload.message, 'Created');
      assert.deepEqual(directPayload.category, {
        id: 'cat_42',
        title: 'Design Systems',
      });

      const controller = new AbortController();
      controller.abort();
      await assert.rejects(() => createCategory({ title: 'Aborted' }, controller.signal));
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }
  });

  it('sends DELETE /api/category/remove/:id with actual ID, withCredentials: true, skips global 404 hijacking, and handles success/error payloads', async () => {
    const { apiClient, registerNotFoundHandler } = apiClientModule;
    const {
      getCategoryIdentifier,
      parseRemoveCategoryResponse,
      removeCategory,
      resolveCategoryErrorMessage,
    } = categoryServiceModule;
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
          message: 'Category removed successfully.',
          data: { _id: '6753abc123', title: 'Platform Engineering' },
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    try {
      const actualId = getCategoryIdentifier({ _id: '6753abc123', id: '', title: 'Platform Engineering' });
      assert.equal(actualId, '6753abc123');

      const result = await removeCategory('6753abc123');
      assert.equal(capturedRequests.length, 1);
      assert.equal(capturedRequests[0].method, 'delete');
      assert.equal(capturedRequests[0].baseURL, '/api');
      assert.equal(capturedRequests[0].url, '/category/remove/6753abc123');
      assert.equal(capturedRequests[0].withCredentials, true);
      assert.equal(capturedRequests[0].skipNotFoundInterceptor, true);
      assert.equal(result.message, 'Category removed successfully.');
      assert.equal(result.deletedId, '6753abc123');
      assert.equal(result.categories, undefined);

      // URL-encodes special characters and never sends empty IDs
      await removeCategory('cat/special?1');
      assert.equal(capturedRequests[1].url, '/category/remove/cat%2Fspecial%3F1');
      await assert.rejects(() => removeCategory('   '), /Category identifier is required/);

      // Parses 204/empty body and server-returned category lists safely
      assert.deepEqual(parseRemoveCategoryResponse(undefined), {});
      assert.deepEqual(parseRemoveCategoryResponse(''), {});
      assert.deepEqual(
        parseRemoveCategoryResponse({
          success: true,
          message: 'Removed',
          categories: [{ _id: 'cat_2', title: 'Remaining' }],
        }),
        {
          message: 'Removed',
          categories: [{ id: 'cat_2', title: 'Remaining' }],
        }
      );
      assert.deepEqual(
        parseRemoveCategoryResponse({
          success: true,
          message: 'Removed',
          data: [],
        }),
        {
          message: 'Removed',
        }
      );
      assert.throws(
        () => parseRemoveCategoryResponse({ success: false, message: 'Not owner of category.' }),
        /Not owner of category\./
      );
      assert.throws(
        () => parseRemoveCategoryResponse('<!doctype html><html></html>'),
        /Invalid category response/
      );

      // Failed deletion (403 / 404 / 500) preserves safe messages and never triggers full-page 404
      for (const [status, serverMsg, expected] of [
        [404, 'Category not found.', 'Category not found.'],
        [403, 'You do not have permission to remove this category.', 'You do not have permission to remove this category.'],
        [400, 'Invalid category ID.', 'Invalid category ID.'],
        [500, 'MongoServerError: internal stack trace', 'Server error'],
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
              data: { success: false, message: serverMsg },
            }
          );
        };

        await assert.rejects(
          () => removeCategory('6753abc123'),
          (err) => {
            const resolved = resolveCategoryErrorMessage(err, {
              serverError: 'Server error',
              networkError: 'Network error',
              fallbackError: 'Fallback error',
            });
            assert.equal(resolved, expected);
            return true;
          }
        );
      }
      assert.equal(notFoundCalls, 0, 'DELETE /api/category/remove/:id 404 must not hijack full-page NotFoundView');

      const controller = new AbortController();
      controller.abort();
      await assert.rejects(() => removeCategory('6753abc123', controller.signal));
    } finally {
      registerNotFoundHandler(null);
      apiClient.defaults.adapter = originalAdapter;
    }

    // Real HTTP integration check over TCP
    const originalBaseUrl = apiClient.defaults.baseURL;
    const receivedRequests = [];
    const server = http.createServer((req, res) => {
      receivedRequests.push({
        method: req.method,
        url: req.url,
      });
      if (req.url === '/api/category/remove/real_id_99') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            success: true,
            message: 'Category deleted from server.',
            categories: [{ _id: 'real_id_100', title: 'Remaining Category' }],
          })
        );
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: 'Category does not exist.' }));
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');

    try {
      apiClient.defaults.baseURL = `http://127.0.0.1:${address.port}/api`;
      const removed = await removeCategory('real_id_99');
      assert.equal(receivedRequests.length, 1);
      assert.equal(receivedRequests[0].method, 'DELETE');
      assert.equal(receivedRequests[0].url, '/api/category/remove/real_id_99');
      assert.equal(removed.message, 'Category deleted from server.');
      assert.deepEqual(removed.categories, [{ id: 'real_id_100', title: 'Remaining Category' }]);

      await assert.rejects(() => removeCategory('missing_id'), (err) => {
        const msg = resolveCategoryErrorMessage(err, {
          serverError: 'Server error',
          networkError: 'Network error',
          fallbackError: 'Fallback error',
        });
        assert.equal(msg, 'Category does not exist.');
        return true;
      });
    } finally {
      apiClient.defaults.baseURL = originalBaseUrl;
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('sends PUT /api/category/update/:id with exact ID, updated title, withCredentials: true, skips global 404 hijacking, and handles 200/404/409/400/500 responses', async () => {
    const { apiClient, registerNotFoundHandler } = apiClientModule;
    const {
      getCategoryIdentifier,
      parseUpdateCategoryResponse,
      resolveCategoryErrorMessage,
      updateCategory,
    } = categoryServiceModule;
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
          message: 'Category updated successfully.',
          data: {
            _id: '6753abc123',
            title: 'Platform Core',
            creator: 'usr_1',
          },
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    try {
      const actualId = getCategoryIdentifier({ _id: '6753abc123', id: '', title: 'Platform Engineering' });
      assert.equal(actualId, '6753abc123');

      const result = await updateCategory(actualId, { title: '  Platform Core  ' });
      assert.equal(capturedRequests.length, 1);
      assert.equal(capturedRequests[0].method, 'put');
      assert.equal(capturedRequests[0].baseURL, '/api');
      assert.equal(capturedRequests[0].url, '/category/update/6753abc123');
      assert.equal(capturedRequests[0].withCredentials, true);
      assert.equal(capturedRequests[0].skipNotFoundInterceptor, true);
      assert.deepEqual(JSON.parse(capturedRequests[0].data), { title: 'Platform Core' });
      assert.equal(result.message, 'Category updated successfully.');
      assert.deepEqual(result.category, {
        id: '6753abc123',
        title: 'Platform Core',
      });

      await updateCategory('cat/special?1', { title: 'Special Ops' });
      assert.equal(capturedRequests[1].url, '/category/update/cat%2Fspecial%3F1');
      await assert.rejects(
        () => updateCategory('   ', { title: 'Missing Id' }),
        /Category identifier is required/
      );

      assert.deepEqual(
        parseUpdateCategoryResponse({
          id: 'cat_42',
          title: 'Design Systems',
          message: 'Updated',
        }),
        {
          category: { id: 'cat_42', title: 'Design Systems' },
          message: 'Updated',
        }
      );
      assert.deepEqual(
        parseUpdateCategoryResponse(
          {
            success: true,
            message: 'Category updated successfully.',
          },
          'cat_99',
          'Minimal Update'
        ),
        {
          category: { id: 'cat_99', title: 'Minimal Update' },
          message: 'Category updated successfully.',
        }
      );
      assert.throws(
        () => parseUpdateCategoryResponse({ success: false, message: 'Duplicate title' }),
        /Duplicate title/
      );
      assert.throws(
        () => parseUpdateCategoryResponse('<!doctype html><html></html>'),
        /Invalid category response/
      );

      const errorMessages = {
        serverError: 'Server error',
        networkError: 'Network error',
        fallbackError: 'Fallback error',
        notFoundError: 'Fallback not found',
        conflictError: 'Fallback conflict',
      };

      for (const [status, data, expected] of [
        [404, { success: false, message: 'Category not found.' }, 'Category not found.'],
        [404, '', 'Fallback not found'],
        [409, { success: false, message: 'A category with this title already exists.' }, 'A category with this title already exists.'],
        [409, '', 'Fallback conflict'],
        [
          400,
          {
            success: false,
            message: 'Validation failed.',
            errors: [{ field: 'title', message: 'Category title must be at least 3 characters.' }],
          },
          'Category title must be at least 3 characters.',
        ],
        [401, { success: false, message: 'Authentication required. Please log in to continue.' }, 'Authentication required. Please log in to continue.'],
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
          () => updateCategory('6753abc123', { title: 'Updated' }),
          (err) => {
            assert.equal(resolveCategoryErrorMessage(err, errorMessages), expected);
            return true;
          }
        );
      }
      assert.equal(notFoundCalls, 0, 'PUT /api/category/update/:id 404 must not hijack full-page NotFoundView');

      const controller = new AbortController();
      controller.abort();
      await assert.rejects(() => updateCategory('6753abc123', { title: 'Aborted' }, controller.signal));
    } finally {
      registerNotFoundHandler(null);
      apiClient.defaults.adapter = originalAdapter;
    }

    // Real HTTP integration check over TCP
    const originalBaseUrl = apiClient.defaults.baseURL;
    const receivedRequests = [];
    const server = http.createServer((req, res) => {
      const chunks = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => {
        const rawBody = Buffer.concat(chunks).toString('utf8');
        receivedRequests.push({
          method: req.method,
          url: req.url,
          body: rawBody ? JSON.parse(rawBody) : null,
        });

        if (req.url === '/api/category/update/real_id_42' && req.method === 'PUT') {
          if (receivedRequests[receivedRequests.length - 1].body?.title === 'Duplicate Title') {
            res.writeHead(409, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, message: 'A category with this title already exists.' }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              success: true,
              message: 'Category updated successfully.',
              data: {
                _id: 'real_id_42',
                title: receivedRequests[receivedRequests.length - 1].body.title,
              },
            })
          );
          return;
        }

        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Category not found.' }));
      });
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');

    try {
      apiClient.defaults.baseURL = `http://127.0.0.1:${address.port}/api`;
      const updated = await updateCategory('real_id_42', { title: 'Cloud Platform' });
      assert.equal(receivedRequests.length, 1);
      assert.equal(receivedRequests[0].method, 'PUT');
      assert.equal(receivedRequests[0].url, '/api/category/update/real_id_42');
      assert.deepEqual(receivedRequests[0].body, { title: 'Cloud Platform' });
      assert.equal(updated.message, 'Category updated successfully.');
      assert.deepEqual(updated.category, { id: 'real_id_42', title: 'Cloud Platform' });

      await assert.rejects(() => updateCategory('missing_id', { title: 'Cloud Platform' }), (err) => {
        assert.equal(
          resolveCategoryErrorMessage(err, {
            serverError: 'Server error',
            networkError: 'Network error',
            fallbackError: 'Fallback error',
          }),
          'Category not found.'
        );
        return true;
      });

      await assert.rejects(() => updateCategory('real_id_42', { title: 'Duplicate Title' }), (err) => {
        assert.equal(
          resolveCategoryErrorMessage(err, {
            serverError: 'Server error',
            networkError: 'Network error',
            fallbackError: 'Fallback error',
          }),
          'A category with this title already exists.'
        );
        return true;
      });
    } finally {
      apiClient.defaults.baseURL = originalBaseUrl;
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('resolves 409, 400, 401, 500, and network category errors without leaking technical details', async () => {
    const { resolveCategoryErrorMessage } = categoryServiceModule;
    const { AxiosError } = await viteServer.ssrLoadModule('axios');
    const messages = {
      serverError: 'An unexpected server error occurred. Please try again.',
      networkError: 'Unable to connect to the server. Please check your connection and try again.',
      fallbackError: 'Unable to create category. Please try again.',
    };

    const makeAxiosError = (status, data, code = 'ERR_BAD_REQUEST', msg = `Request failed with status code ${status}`) =>
      new AxiosError(
        msg,
        code,
        {},
        {},
        status !== undefined
          ? {
              status,
              statusText: 'Error',
              headers: {},
              config: {},
              data,
            }
          : undefined
      );

    // 409 Conflict
    assert.equal(
      resolveCategoryErrorMessage(
        makeAxiosError(409, {
          success: false,
          message: 'A category with this title already exists.',
        }),
        messages
      ),
      'A category with this title already exists.'
    );

    // 400 Validation Error (field array)
    assert.equal(
      resolveCategoryErrorMessage(
        makeAxiosError(400, {
          success: false,
          message: 'Validation failed.',
          errors: [
            { field: 'title', message: 'Category title must be at least 3 characters.' },
          ],
        }),
        messages
      ),
      'Category title must be at least 3 characters.'
    );

    // 400 Validation Error (message only)
    assert.equal(
      resolveCategoryErrorMessage(
        makeAxiosError(400, {
          success: false,
          message: 'Title cannot exceed 50 characters.',
        }),
        messages
      ),
      'Title cannot exceed 50 characters.'
    );

    // 401 Unauthorized
    assert.equal(
      resolveCategoryErrorMessage(
        makeAxiosError(401, {
          success: false,
          message: 'Authentication required. Please log in to continue.',
        }),
        messages
      ),
      'Authentication required. Please log in to continue.'
    );

    // 500 Internal Server Error (must NOT leak technical message or status code)
    assert.equal(
      resolveCategoryErrorMessage(
        makeAxiosError(500, {
          success: false,
          message: 'MongoServerError: E11000 duplicate key stack trace',
        }),
        messages
      ),
      messages.serverError
    );
    assert.equal(
      resolveCategoryErrorMessage(makeAxiosError(500, '<html>500</html>'), messages),
      messages.serverError
    );

    // Network Error (no response)
    assert.equal(
      resolveCategoryErrorMessage(
        makeAxiosError(undefined, undefined, 'ERR_NETWORK', 'Network Error'),
        messages
      ),
      messages.networkError
    );
  });

  it('renders an icon-only Plus (+) button, removes header avatar, and upgrades search & sidebar toggle', () => {
    const { CreateMenu } = createMenuModule;
    const { Navbar } = navbarModule;
    const { MainLayout } = mainLayoutModule;

    const menuHtml = renderToStaticMarkup(React.createElement(CreateMenu));
    const triggerMatch = menuHtml.match(
      /<button[^>]*class="[^"]*df-create-trigger[^"]*"[^>]*>([\s\S]*?)<\/button>/
    );
    assert.ok(triggerMatch, 'Expected CreateMenu trigger button to render');
    assert.match(menuHtml, /aria-label="Create"/);
    assert.match(menuHtml, /title="Create"/);
    assert.match(menuHtml, /aria-haspopup="menu"/);

    const innerWithoutTags = triggerMatch[1].replace(/<[^>]*>/g, '').trim();
    assert.equal(innerWithoutTags, '', 'Plus button must not contain any visible text');

    const navbarHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/dashboard'] },
        React.createElement(Navbar, {
          searchQuery: '',
          onSearchChange: () => {},
          sidebarCollapsed: false,
          onToggleSidebar: () => {},
        })
      )
    );
    assert.match(navbarHtml, /df-navbar-sidebar-toggle/);
    assert.match(navbarHtml, /df-navbar-sidebar-toggle-icon/);
    assert.match(navbarHtml, /placeholder="Search\.\.\."/);
    assert.match(navbarHtml, /aria-label="Search projects, tasks, and categories"/);
    assert.equal(/df-navbar-search--has-value/.test(navbarHtml), false);
    assert.equal(/df-navbar-avatar/.test(navbarHtml), false, 'Header user-initial circle must be removed');
    assert.equal(
      /df-navbar-search-toggle/.test(navbarHtml),
      false,
      'Magnifying glass search toggle button must be removed'
    );
    assert.equal(
      /df-mobile-search-bar/.test(navbarHtml),
      false,
      'Toggleable mobile search bar wrapper must be removed'
    );
    assert.equal(/df-navbar-wrap/.test(navbarHtml), false, 'Unused df-navbar-wrap must be removed');
    assert.equal('toggleSearch' in translationsModule.TRANSLATIONS.en.navbar, false);
    assert.equal('toggleSearch' in translationsModule.TRANSLATIONS.fa.navbar, false);
    assert.equal(translationsModule.TRANSLATIONS.en.navbar.searchPlaceholder, 'Search...');
    assert.equal(translationsModule.TRANSLATIONS.fa.navbar.searchPlaceholder, 'جستجو...');

    const activeSearchNavbarHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/dashboard'] },
        React.createElement(Navbar, {
          searchQuery: 'DevFlow',
          onSearchChange: () => {},
          sidebarCollapsed: true,
          onToggleSidebar: () => {},
        })
      )
    );
    assert.match(activeSearchNavbarHtml, /df-navbar-search--has-value/);
    assert.match(activeSearchNavbarHtml, /df-navbar-sidebar-toggle-icon--collapsed/);

    const expandedSidebarHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/dashboard'] },
        React.createElement(sidebarModule.Sidebar, {
          collapsed: false,
          mobileOpen: false,
          activeSection: 'overview',
          onSelectSection: () => {},
          onCloseMobile: () => {},
          user: { name: 'Alex Morgan', username: 'alexm' },
        })
      )
    );
    const collapsedSidebarHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/dashboard'] },
        React.createElement(sidebarModule.Sidebar, {
          collapsed: true,
          mobileOpen: false,
          activeSection: 'overview',
          onSelectSection: () => {},
          onCloseMobile: () => {},
          user: { name: 'Alex Morgan', username: 'alexm' },
        })
      )
    );
    for (const html of [expandedSidebarHtml, collapsedSidebarHtml]) {
      assert.match(html, /df-sidebar-backdrop/);
      assert.match(html, /df-logo-text/);
      assert.match(html, /df-sidebar-group-label/);
      assert.match(html, /df-sidebar-link-label/);
      assert.match(html, /df-sidebar-user-info/);
      assert.match(html, /df-sidebar-signout-label/);
    }
    assert.match(collapsedSidebarHtml, /df-sidebar--collapsed/);

    const shellHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/dashboard'] },
        React.createElement(MainLayout, { user: { name: 'Alex Morgan' } })
      )
    );
    assert.match(shellHtml, /df-create-trigger/);
    assert.match(shellHtml, /df-shell-inner/);
    assert.equal(/df-navbar-primary-btn/.test(shellHtml), false);
    assert.equal(/df-navbar-avatar/.test(shellHtml), false);
    assert.equal(/df-navbar-search-toggle/.test(shellHtml), false);
  });

  it('renders redesigned WelcomeOverviewCard without Engineering workspace eyebrow', () => {
    const { WelcomeOverviewCard } = welcomeCardModule;

    const html = renderToStaticMarkup(
      React.createElement(WelcomeOverviewCard, {
        user: { name: 'Alex Morgan', username: 'alexm' },
        projects: [
          {
            id: 'p1',
            name: 'DevFlow Core',
            description: 'Core engine',
            category: 'Platform',
            status: 'on-track',
            completedTasks: 8,
            totalTasks: 10,
            members: ['AM'],
            updatedAt: '2h ago',
            branch: 'main',
          },
        ],
        tasks: [
          {
            id: 't1',
            title: 'Finalize UI audit',
            project: 'DevFlow Core',
            priority: 'high',
            dueLabel: 'Today',
            completed: false,
          },
        ],
        activities: [
          {
            id: 'a1',
            actor: 'Alex Morgan',
            actorInitials: 'AM',
            action: 'merged',
            target: '#42',
            project: 'DevFlow Core',
            timestamp: '5m ago',
            type: 'merge',
          },
        ],
        statusFilter: 'all',
        onStatusFilterChange: () => {},
      })
    );

    assert.match(html, /Alex Morgan/);
    assert.match(html, /@alexm/);
    assert.match(html, /data-testid="location-widget"/);
    assert.match(html, /Location/);
    assert.match(html, /Detecting location\.\.\./);
    assert.match(html, /Today&#x27;s Tasks|Today's Tasks/);
    assert.match(html, /Upcoming Deadline/);
    assert.match(html, /Project Progress/);
    assert.match(html, /Latest Activity/);
    assert.match(html, /8\/10 tasks/);
    assert.equal(/Engineering workspace/i.test(html), false);

    const withLocationHtml = renderToStaticMarkup(
      React.createElement(WelcomeOverviewCard, {
        user: { name: 'Alex Morgan', username: 'alexm' },
        location: 'Tehran, Iran',
        projects: [],
        tasks: [],
        activities: [],
        statusFilter: 'all',
        onStatusFilterChange: () => {},
      })
    );
    assert.match(withLocationHtml, /data-testid="location-widget"/);
    assert.match(withLocationHtml, /Tehran, Iran/);
  });

  it('renders SettingsSection with Light/Dark theme and English/Persian language options', () => {
    const { SettingsSection } = settingsSectionModule;
    const { TRANSLATIONS } = translationsModule;

    const html = renderToStaticMarkup(
      React.createElement(SettingsSection, {
        user: { id: 'u1', name: 'Alex Morgan', username: 'alexm', email: 'alex@devflow.io' },
      })
    );

    assert.match(html, /Dark Mode/);
    assert.match(html, /Light Mode/);
    assert.match(html, /English/);
    assert.match(html, /فارسی/);
    assert.match(html, /alex@devflow\.io/);

    assert.ok(TRANSLATIONS.en.navbar.newTask);
    assert.ok(TRANSLATIONS.fa.navbar.newTask);
    assert.ok(TRANSLATIONS.fa.settings.persian);
  });

  it('manages the Welcome back notice as an in-memory 5-second one-time login state', () => {
    const {
      LOGIN_WELCOME_DURATION_MS,
      clearActivatedTransientLoginMessage,
      clearTransientLoginMessage,
      readTransientLoginMessage,
      setTransientLoginMessage,
      startTransientLoginCountdown,
    } = transientAuthNoticeModule;

    assert.equal(LOGIN_WELCOME_DURATION_MS, 5000);
    clearTransientLoginMessage();
    assert.equal(readTransientLoginMessage(), null);

    setTransientLoginMessage('Welcome back, Alex');
    const pending = readTransientLoginMessage();
    assert.ok(pending);
    assert.equal(pending.message, 'Welcome back, Alex');

    clearActivatedTransientLoginMessage();
    assert.ok(readTransientLoginMessage());

    const remaining1 = startTransientLoginCountdown(pending.id);
    const remaining2 = startTransientLoginCountdown(pending.id);
    assert.ok(remaining1 > 4900 && remaining1 <= 5000);
    assert.ok(remaining2 > 4900 && remaining2 <= 5000);

    clearActivatedTransientLoginMessage();
    assert.equal(readTransientLoginMessage(), null);
  });

  it('renders CreateCategoryModal with exactly one Title input field and no extra fields', () => {
    const { CreateCategoryModal } = createCategoryModalModule;

    const closedHtml = renderToStaticMarkup(
      React.createElement(CreateCategoryModal, {
        isOpen: false,
        onClose: () => {},
        onSubmit: async () => {},
      })
    );
    assert.equal(closedHtml, '');

    const openHtml = renderToStaticMarkup(
      React.createElement(CreateCategoryModal, {
        isOpen: true,
        onClose: () => {},
        onSubmit: async () => {},
      })
    );

    assert.match(openHtml, /role="dialog"/);
    assert.match(openHtml, /aria-modal="true"/);
    assert.match(openHtml, />Create Category</);
    assert.match(openHtml, />Title</);
    assert.match(openHtml, />Cancel</);

    const inputMatches = openHtml.match(/<input\b/g) ?? [];
    assert.equal(inputMatches.length, 1, 'Category modal must contain exactly one input field');
    assert.equal(/<textarea\b/i.test(openHtml), false);
    assert.equal(/<select\b/i.test(openHtml), false);
    assert.equal(/type="color"/i.test(openHtml), false);
    assert.equal(/\b(minLength|maxLength|pattern)=/i.test(openHtml), false);
  });

  it('renders CategoriesSection loading, error, empty, and populated states with project-association structure', () => {
    const { CategoriesSection } = categoriesSectionModule;

    const loadingHtml = renderToStaticMarkup(
      React.createElement(CategoriesSection, {
        categories: [],
        isLoading: true,
      })
    );
    assert.match(loadingHtml, /Loading categories/);
    assert.match(loadingHtml, /Retrieving categories from the server/);
    assert.match(loadingHtml, /aria-busy="true"/);
    assert.equal(/df-section-count-pill/.test(loadingHtml), false);

    const errorHtml = renderToStaticMarkup(
      React.createElement(CategoriesSection, {
        categories: [],
        errorMessage: 'Authentication required.',
        onRetry: () => {},
      })
    );
    assert.match(errorHtml, /Unable to load categories/);
    assert.match(errorHtml, /Authentication required\./);
    assert.match(errorHtml, /role="alert"/);
    assert.match(errorHtml, />Retry</);
    assert.equal(/df-section-count-pill/.test(errorHtml), false);

    const emptyHtml = renderToStaticMarkup(
      React.createElement(CategoriesSection, { categories: [] })
    );
    assert.match(emptyHtml, /Categories/);
    assert.match(emptyHtml, /No categories yet/);
    assert.match(emptyHtml, /df-empty-state--categories/);
    assert.match(emptyHtml, /df-section-count-pill/);

    const populatedHtml = renderToStaticMarkup(
      React.createElement(CategoriesSection, {
        categories: [
          { id: 'cat_1', title: 'Core Infrastructure' },
          { id: 'cat_2', title: 'Developer Experience' },
        ],
      })
    );
    assert.match(populatedHtml, /Core Infrastructure/);
    assert.match(populatedHtml, /Developer Experience/);
    assert.match(populatedHtml, /df-category-card/);
    assert.match(populatedHtml, /data-project-association-slot="ready"/);

    const deletableHtml = renderToStaticMarkup(
      React.createElement(CategoriesSection, {
        categories: [
          { id: 'cat_1', title: 'Core Infrastructure' },
          { id: '', title: 'Missing Id Category' },
        ],
        onRequestEdit: () => {},
        onRequestDelete: () => {},
        deletingCategoryId: 'cat_1',
      })
    );
    assert.match(deletableHtml, /aria-label="Edit category: Core Infrastructure"/);
    assert.match(deletableHtml, /aria-label="Delete category: Core Infrastructure"/);
    assert.match(deletableHtml, /aria-busy="true"/);
    assert.match(deletableHtml, /disabled=""/);
    assert.match(deletableHtml, /df-category-edit-btn/);
    assert.match(deletableHtml, /df-category-delete-btn/);

    const editingHtml = renderToStaticMarkup(
      React.createElement(CategoriesSection, {
        categories: [
          { id: 'cat_1', title: 'Core Infrastructure' },
          { id: 'cat_2', title: 'Design Systems' },
        ],
        onRequestEdit: () => {},
        onRequestDelete: () => {},
        editingCategoryId: 'cat_1',
      })
    );
    assert.match(editingHtml, /aria-label="Edit category: Core Infrastructure"[^>]*aria-busy="true"/);
    assert.match(editingHtml, /aria-label="Edit category: Design Systems"[^>]*aria-busy="false"/);
  });

  it('renders EditCategoryModal prepopulated with current title, single Title field, Cancel option, and EN/FA translations', () => {
    const { EditCategoryModal } = editCategoryModalModule;
    const { TRANSLATIONS } = translationsModule;

    const closedHtml = renderToStaticMarkup(
      React.createElement(EditCategoryModal, {
        category: null,
        onClose: () => {},
        onSubmit: async () => {},
      })
    );
    assert.equal(closedHtml, '');

    const openHtml = renderToStaticMarkup(
      React.createElement(EditCategoryModal, {
        category: { id: 'cat_42', title: 'Platform Engineering' },
        onClose: () => {},
        onSubmit: async () => {},
      })
    );
    assert.match(openHtml, /role="dialog"/);
    assert.match(openHtml, /aria-modal="true"/);
    assert.match(openHtml, />Edit Category</);
    assert.match(openHtml, />Title</);
    assert.match(openHtml, /value="Platform Engineering"/);
    assert.match(openHtml, />Cancel</);
    assert.match(openHtml, />Save Changes</);

    const inputMatches = openHtml.match(/<input\b/g) ?? [];
    assert.equal(inputMatches.length, 1, 'Edit category modal must contain exactly one input field');
    assert.equal(/<textarea\b/i.test(openHtml), false);
    assert.equal(/<select\b/i.test(openHtml), false);
    assert.equal(/type="color"/i.test(openHtml), false);
    assert.equal(/\b(minLength|maxLength|pattern)=/i.test(openHtml), false);

    assert.ok(TRANSLATIONS.en.categories.editAction);
    assert.ok(TRANSLATIONS.fa.categories.editAction);
    assert.ok(TRANSLATIONS.en.editCategoryModal.submit);
    assert.ok(TRANSLATIONS.fa.editCategoryModal.submit);
    assert.ok(TRANSLATIONS.en.editCategoryModal.notFoundError);
    assert.ok(TRANSLATIONS.fa.editCategoryModal.notFoundError);
    assert.ok(TRANSLATIONS.en.editCategoryModal.conflictError);
    assert.ok(TRANSLATIONS.fa.editCategoryModal.conflictError);
    assert.ok(TRANSLATIONS.en.states.categoryUpdatedPrefix);
    assert.ok(TRANSLATIONS.fa.states.categoryUpdatedPrefix);
  });

  it('renders DeleteCategoryModal confirmation dialog safely with no input fields', () => {
    const { DeleteCategoryModal } = deleteCategoryModalModule;
    const { TRANSLATIONS } = translationsModule;

    const closedHtml = renderToStaticMarkup(
      React.createElement(DeleteCategoryModal, {
        category: null,
        onClose: () => {},
        onConfirm: async () => {},
      })
    );
    assert.equal(closedHtml, '');

    const openHtml = renderToStaticMarkup(
      React.createElement(DeleteCategoryModal, {
        category: { id: 'cat_42', title: 'Platform Engineering' },
        onClose: () => {},
        onConfirm: async () => {},
      })
    );
    assert.match(openHtml, /role="dialog"/);
    assert.match(openHtml, /aria-modal="true"/);
    assert.match(openHtml, />Delete Category</);
    assert.match(openHtml, /Platform Engineering/);
    assert.match(openHtml, />Cancel</);
    assert.equal(/<input\b/i.test(openHtml), false);

    assert.ok(TRANSLATIONS.en.categories.deleteAction);
    assert.ok(TRANSLATIONS.fa.categories.deleteAction);
    assert.ok(TRANSLATIONS.en.deleteCategoryModal.confirm);
    assert.ok(TRANSLATIONS.fa.deleteCategoryModal.confirm);
    assert.ok(TRANSLATIONS.en.states.categoryDeletedPrefix);
    assert.ok(TRANSLATIONS.fa.states.categoryDeletedPrefix);
  });

  it('enforces fixed sidebar scroll, Light/Dark Liquid Glass, RTL, New Task menu, and performance optimizations', async () => {
    const createMenuSource = await fs.readFile(
      path.join(frontendRoot, 'src/components/layout/CreateMenu.tsx'),
      'utf8'
    );
    assert.match(createMenuSource, /newProject/);
    assert.match(createMenuSource, /newCategory/);
    assert.match(createMenuSource, /newTask/);
    assert.match(createMenuSource, /Escape/);

    const sidebarSource = await fs.readFile(
      path.join(frontendRoot, 'src/components/layout/Sidebar.tsx'),
      'utf8'
    );
    assert.ok(sidebarSource.length > 0);
    assert.ok(sidebarModule.Sidebar);

    const dashboardPageSource = await fs.readFile(
      path.join(frontendRoot, 'src/pages/dashboard/DashboardPage.tsx'),
      'utf8'
    );
    assert.match(dashboardPageSource, /WelcomeOverviewCard/);
    assert.match(dashboardPageSource, /SettingsSection/);
    assert.match(dashboardPageSource, /CategoriesSection/);
    assert.match(dashboardPageSource, /CreateCategoryModal/);
    assert.match(dashboardPageSource, /EditCategoryModal/);
    assert.match(dashboardPageSource, /DeleteCategoryModal/);
    assert.match(dashboardPageSource, /getCategories/);
    assert.match(dashboardPageSource, /updateCategory/);
    assert.match(dashboardPageSource, /removeCategory/);
    assert.match(dashboardPageSource, /isUpdatingCategoryRef/);
    assert.match(dashboardPageSource, /isDeletingCategoryRef/);
    assert.match(dashboardPageSource, /handleRetryCategories/);
    assert.match(dashboardPageSource, /LOGIN_WELCOME_DURATION_MS/);
    assert.equal(/createdCategories/.test(dashboardPageSource), false);
    assert.equal(/dashboardData\?\.categories/.test(dashboardPageSource), false);
    assert.equal(/Engineering workspace/i.test(dashboardPageSource), false);
    assert.equal(typeof dashboardPageModule.DashboardPage, 'function');

    const indexHtml = await fs.readFile(path.join(frontendRoot, 'index.html'), 'utf8');
    const indexCss = await fs.readFile(path.join(frontendRoot, 'src/index.css'), 'utf8');
    const logoCss = await fs.readFile(path.join(frontendRoot, 'src/styles/logo.css'), 'utf8');
    const layoutCss = await fs.readFile(path.join(frontendRoot, 'src/styles/layout.css'), 'utf8');
    const dashboardCss = await fs.readFile(
      path.join(frontendRoot, 'src/styles/dashboard.css'),
      'utf8'
    );
    const authCss = await fs.readFile(path.join(frontendRoot, 'src/styles/auth.css'), 'utf8');

    assert.match(indexHtml, /family=Inter:.*family=Vazirmatn:/);
    assert.match(indexCss, /:root\[data-theme='light'\]/);
    assert.match(indexCss, /--df-bg:\s*#e6e6e2/);
    assert.match(indexCss, /--lg-surface:\s*rgba\(244,\s*244,\s*240/);
    assert.equal(/#edf2f8/i.test(indexCss), false, 'Harsh icy background #edf2f8 must be replaced');
    assert.equal(
      /--lg-fallback-(surface|elevated):\s*#ffffff/i.test(indexCss),
      false,
      'Light fallback surfaces must not use pure #ffffff'
    );
    assert.match(indexCss, /:root\[dir='rtl'\][\s\S]*font-family:\s*'Vazirmatn'/);
    assert.match(indexCss, /:root\[dir='rtl'\]\s+\*:not\(\.df-logo-text\)/);
    assert.match(indexCss, /letter-spacing:\s*0/);
    assert.match(logoCss, /direction:\s*ltr/);
    assert.match(logoCss, /unicode-bidi:\s*isolate/);
    assert.equal(/filter:\s*blur\(120px\)/.test(indexCss), false, 'Avoid GPU-heavy CSS blur(120px)');

    assert.match(layoutCss, /height:\s*100dvh/);
    assert.match(layoutCss, /overflow-y:\s*auto/);
    assert.match(layoutCss, /\[dir='rtl'\]/);
    assert.match(layoutCss, /prefers-reduced-motion:\s*reduce/);
    assert.equal(
      /\.df-sidebar\s*\{[^}]*transition:\s*[^;]*width/i.test(layoutCss),
      false,
      'Desktop sidebar must not animate width via CSS transition (causes layout thrashing)'
    );
    assert.match(layoutCss, /@media \(min-width:\s*1024px\)[\s\S]*\.df-sidebar--collapsed/);
    assert.match(layoutCss, /contain:\s*layout style/);
    assert.match(layoutCss, /contain:\s*layout paint/);
    assert.match(layoutCss, /text-overflow:\s*ellipsis/);
    assert.match(layoutCss, /-webkit-search-cancel-button/);
    assert.match(indexCss, /contain:\s*strict/);
    assert.equal(
      /\.df-navbar-search-toggle|\.df-mobile-search-bar|\.df-navbar-wrap/.test(layoutCss),
      false,
      'Unused search toggle and navbar wrapper styles must be removed'
    );

    const mainLayoutSource = await fs.readFile(
      path.join(frontendRoot, 'src/layouts/MainLayout.tsx'),
      'utf8'
    );
    assert.match(mainLayoutSource, /removeEventListener\('keydown'/);
    assert.match(mainLayoutSource, /removeEventListener\('change'/);
    assert.match(dashboardCss, /prefers-reduced-motion:\s*reduce/);
    assert.match(authCss, /\[dir='rtl'\]/);

    for (const [name, css] of [
      ['index.css', indexCss],
      ['layout.css', layoutCss],
      ['dashboard.css', dashboardCss],
      ['auth.css', authCss],
    ]) {
      assert.equal(
        /(#10b981|#30d158|#6ee7b7|#a7f3d0|16,\s*185,\s*129|48,\s*209,\s*88)/i.test(css),
        false,
        `${name} must not contain unwanted green tones`
      );
    }
  });

  it('resolves IP-based approximate location cleanly without GPS permissions or fabricated values', async () => {
    const {
      formatApproxLocation,
      getApproximateLocation,
      resetCachedApproximateLocation,
    } = locationServiceModule;
    const { TRANSLATIONS } = translationsModule;
    const originalFetch = globalThis.fetch;

    try {
      resetCachedApproximateLocation();
      let callCount = 0;
      globalThis.fetch = async () => {
        callCount += 1;
        return new Response(
          JSON.stringify({
            city: 'Tehran',
            country: 'Iran',
            country_code: 'IR',
            ip: '203.0.113.10',
            latitude: '35.7',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      };

      const readyResult = await getApproximateLocation();
      assert.equal(readyResult.status, 'ready');
      assert.deepEqual(readyResult.location, {
        city: 'Tehran',
        country: 'Iran',
        countryCode: 'IR',
      });
      assert.equal('ip' in readyResult.location, false);
      assert.equal('latitude' in readyResult.location, false);
      assert.equal(formatApproxLocation(readyResult.location, 'en'), 'Tehran, Iran');

      const faLocation = formatApproxLocation(readyResult.location, 'fa');
      assert.ok(faLocation?.includes('Tehran'));
      assert.ok(faLocation?.includes('، '));
      assert.ok(faLocation?.includes('ایران'));

      const cachedResult = await getApproximateLocation();
      assert.equal(cachedResult.status, 'ready');
      assert.equal(callCount, 1);

      resetCachedApproximateLocation();
      let providerIndex = 0;
      globalThis.fetch = async () => {
        providerIndex += 1;
        if (providerIndex === 1) {
          throw new Error('Primary down');
        }
        return new Response(JSON.stringify({ success: false }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      };
      const unavailableResult = await getApproximateLocation();
      assert.deepEqual(unavailableResult, { status: 'unavailable' });

      resetCachedApproximateLocation();
      globalThis.fetch = async () => {
        throw new Error('Network error');
      };
      const errorResult = await getApproximateLocation();
      assert.deepEqual(errorResult, { status: 'error' });

      resetCachedApproximateLocation();
      const controller = new AbortController();
      controller.abort();
      await assert.rejects(() => getApproximateLocation(controller.signal), {
        name: 'AbortError',
      });
    } finally {
      globalThis.fetch = originalFetch;
      resetCachedApproximateLocation();
    }

    const locationSource = await fs.readFile(
      path.join(frontendRoot, 'src/services/locationService.ts'),
      'utf8'
    );
    assert.equal(/navigator\.geolocation/i.test(locationSource), false);
    assert.equal(/\baxios\b|apiClient/i.test(locationSource), false);

    assert.ok(TRANSLATIONS.en.welcome.locationLoading);
    assert.ok(TRANSLATIONS.en.welcome.locationUnavailable);
    assert.ok(TRANSLATIONS.en.welcome.locationError);
    assert.ok(TRANSLATIONS.fa.welcome.locationLoading);
    assert.ok(TRANSLATIONS.fa.welcome.locationUnavailable);
    assert.ok(TRANSLATIONS.fa.welcome.locationError);
  });

  it('formats Persian digits, percentages, ratios, dates, and times consistently via formatLocale', () => {
    const {
      toLocalizedDigits,
      formatNumber,
      formatPercent,
      formatRatio,
      formatLocalTime,
      formatLocalDate,
    } = formatLocaleModule;

    assert.equal(toLocalizedDigits('PR #42 - v2.1', 'fa'), 'PR #۴۲ - v۲.۱');
    assert.equal(toLocalizedDigits('PR #42 - v2.1', 'en'), 'PR #42 - v2.1');

    const faNum = formatNumber(1234, 'fa');
    assert.match(faNum, /[۱۲۳۴]/);
    assert.equal(/[0-9]/.test(faNum), false);

    assert.equal(formatPercent(84, 'fa'), '۸۴٪');
    assert.equal(formatPercent(84, 'en'), '84%');

    assert.equal(formatRatio(8, 10, 'fa'), '۸ از ۱۰');
    assert.equal(formatRatio(8, 10, 'en'), '8/10');

    const sampleDate = new Date('2026-12-04T15:09:00Z');
    const faTime = formatLocalTime(sampleDate, 'fa');
    assert.equal(/[0-9]/.test(faTime), false);
    assert.match(faTime, /:/);

    const faDate = formatLocalDate(sampleDate, 'fa');
    assert.equal(/,/.test(faDate), false, 'Persian date must not use ASCII comma');
    assert.match(faDate, /،\s+[۰-۹]{1,2}\s+\S+\s+[۰-۹]{4}$/);
  });
});
