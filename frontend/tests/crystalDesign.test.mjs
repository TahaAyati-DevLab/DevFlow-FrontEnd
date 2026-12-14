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
let loginPageModule;
let registerPageModule;
let verifyEmailPageModule;
let notFoundPageModule;
let mainLayoutModule;
let welcomeCardModule;
let statCardsModule;
let categoriesSectionModule;
let projectCardModule;
let taskThroughputModule;
let upcomingTasksModule;
let recentActivityModule;
let settingsSectionModule;
let createCategoryModalModule;
let editCategoryModalModule;
let deleteCategoryModalModule;
let createTaskModalModule;
let editTaskModalModule;
let deleteTaskModalModule;
let createMenuModule;

describe('DevFlow Minimal Crystal Design System', () => {
  before(async () => {
    viteServer = await createServer({
      root: frontendRoot,
      logLevel: 'silent',
      server: { middlewareMode: true },
      appType: 'custom',
    });

    loginPageModule = await viteServer.ssrLoadModule('/src/pages/auth/LoginPage.tsx');
    registerPageModule = await viteServer.ssrLoadModule('/src/pages/auth/RegisterPage.tsx');
    verifyEmailPageModule = await viteServer.ssrLoadModule('/src/pages/auth/VerifyEmailPage.tsx');
    notFoundPageModule = await viteServer.ssrLoadModule('/src/pages/error/NotFoundPage.tsx');
    mainLayoutModule = await viteServer.ssrLoadModule('/src/layouts/MainLayout.tsx');
    welcomeCardModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/WelcomeOverviewCard.tsx'
    );
    statCardsModule = await viteServer.ssrLoadModule('/src/components/dashboard/StatCards.tsx');
    categoriesSectionModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/CategoriesSection.tsx'
    );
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
    settingsSectionModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/SettingsSection.tsx'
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
    createTaskModalModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/CreateTaskModal.tsx'
    );
    editTaskModalModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/EditTaskModal.tsx'
    );
    deleteTaskModalModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/DeleteTaskModal.tsx'
    );
    createMenuModule = await viteServer.ssrLoadModule('/src/components/layout/CreateMenu.tsx');
  });

  after(async () => {
    await viteServer?.close();
  });

  it('enforces the Minimal Crystal palette and strictly prohibits glassmorphism, backdrop-filter, and neon glows', async () => {
    const mainTsx = await fs.readFile(path.join(frontendRoot, 'src/main.tsx'), 'utf8');
    const indexCss = await fs.readFile(path.join(frontendRoot, 'src/index.css'), 'utf8');
    const crystalCss = await fs.readFile(
      path.join(frontendRoot, 'src/styles/crystal.css'),
      'utf8'
    );
    const layoutCss = await fs.readFile(path.join(frontendRoot, 'src/styles/layout.css'), 'utf8');
    const dashboardCss = await fs.readFile(
      path.join(frontendRoot, 'src/styles/dashboard.css'),
      'utf8'
    );
    const authCss = await fs.readFile(path.join(frontendRoot, 'src/styles/auth.css'), 'utf8');
    const logoCss = await fs.readFile(path.join(frontendRoot, 'src/styles/logo.css'), 'utf8');
    const notFoundCss = await fs.readFile(
      path.join(frontendRoot, 'src/styles/notFound.css'),
      'utf8'
    );

    assert.match(mainTsx, /import\s+'\.\/index\.css';[\s\S]*import\s+'\.\/styles\/crystal\.css';/);

    // Required Minimal Crystal Deep Black & Bold Blue palette tokens
    assert.match(indexCss, /--df-black:\s*#050505/);
    assert.match(indexCss, /--df-bg:\s*#080a10/i);
    assert.match(indexCss, /--df-surface:\s*#10131c/i);
    assert.match(indexCss, /--df-surface-secondary:\s*#171b27/i);
    assert.match(indexCss, /--df-blue:\s*#075bff/i);
    assert.match(indexCss, /--df-blue-electric:\s*#176bff/i);
    assert.match(indexCss, /--df-blue-light:\s*#5795ff/i);
    assert.match(indexCss, /--df-text:\s*#ffffff/i);
    assert.match(indexCss, /--df-text-secondary:\s*#a1a1aa/i);
    assert.match(indexCss, /--df-text-muted:\s*#71717a/i);

    const allStylesheets = [
      ['index.css', indexCss],
      ['crystal.css', crystalCss],
      ['layout.css', layoutCss],
      ['dashboard.css', dashboardCss],
      ['auth.css', authCss],
      ['logo.css', logoCss],
      ['notFound.css', notFoundCss],
    ];

    // Zero backdrop-filter, glassmorphism, liquid glass, neon, cyan, or purple anywhere
    const forbiddenPalettePattern =
      /(#06b6d4|#22d3ee|#67e8f9|#08829a|#0891b2|#5e5ce6|6,\s*182,\s*212|34,\s*211,\s*238|8,\s*130,\s*154|94,\s*92,\s*230)/i;

    for (const [name, css] of allStylesheets) {
      assert.equal(
        /backdrop-filter\s*:/i.test(css),
        false,
        `${name} must NOT use backdrop-filter`
      );
      assert.equal(
        /--lg-|\.lg-/.test(css),
        false,
        `${name} must NOT contain legacy Liquid Glass tokens or classes`
      );
      assert.equal(
        forbiddenPalettePattern.test(css),
        false,
        `${name} must not contain turquoise, cyan, purple, or indigo colors`
      );
    }

    assert.match(indexCss, /prefers-contrast:\s*more/);

    // Centralized Minimal Crystal primitives
    for (const selector of [
      '.cr-surface',
      '.cr-surface-interactive',
      '.cr-surface-recessed',
      '.cr-surface-elevated',
      '.cr-surface-focal',
      '.cr-facet-badge',
      '.cr-control',
      '.cr-btn-primary',
      '.cr-input',
      '.cr-segment-track',
      '.cr-top-rule',
    ]) {
      assert.ok(crystalCss.includes(selector), `Missing ${selector} in crystal.css`);
    }
    assert.match(crystalCss, /prefers-reduced-motion:\s*reduce/);
    assert.match(notFoundCss, /prefers-reduced-motion:\s*reduce/);
  });

  it('applies Minimal Crystal solid geometric surfaces across shell, dashboard, modals, auth, and 404', () => {
    const loginHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/login'] },
        React.createElement(loginPageModule.LoginPage)
      )
    );
    assert.match(loginHtml, /df-crystal-bg/);
    assert.match(loginHtml, /df-crystal-facets/);
    assert.equal(/df-ambient-orb/.test(loginHtml), false);
    assert.match(loginHtml, /auth-card cr-surface-focal/);
    assert.match(loginHtml, /auth-input cr-input/);
    assert.match(loginHtml, /auth-submit-btn cr-btn-primary/);

    const registerHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/register'] },
        React.createElement(registerPageModule.RegisterPage)
      )
    );
    assert.match(registerHtml, /auth-card cr-surface-focal/);
    assert.match(registerHtml, /auth-submit-btn cr-btn-primary/);

    const verifyHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/verify-email?email=alex%40devflow.io'] },
        React.createElement(verifyEmailPageModule.VerifyEmailPage)
      )
    );
    assert.match(verifyHtml, /auth-card cr-surface-focal/);
    assert.match(verifyHtml, /auth-email-badge cr-surface-recessed/);
    assert.match(verifyHtml, /auth-otp-input cr-input/);
    assert.match(verifyHtml, /auth-submit-btn cr-btn-primary/);

    const notFoundHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/missing'] },
        React.createElement(notFoundPageModule.NotFoundPage)
      )
    );
    assert.match(notFoundHtml, /df-crystal-bg/);
    assert.match(notFoundHtml, /df-notfound-card cr-surface-focal/);
    assert.match(notFoundHtml, /df-notfound-path cr-surface-recessed/);
    assert.match(notFoundHtml, /df-notfound-btn--secondary cr-control/);
    assert.match(notFoundHtml, /df-notfound-btn--primary cr-btn-primary/);

    const shellHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/dashboard'] },
        React.createElement(
          mainLayoutModule.MainLayout,
          {
            user: { id: 'u1', name: 'Alex Morgan', username: 'alexm' },
            searchQuery: '',
            onSearchChange: () => {},
          },
          React.createElement(welcomeCardModule.WelcomeOverviewCard, {
            user: { name: 'Alex Morgan', username: 'alexm' },
            projects: [],
            tasks: [],
            activities: [],
            statusFilter: 'all',
            onStatusFilterChange: () => {},
          }),
          React.createElement(statCardsModule.StatCards, {
            totalProjects: 3,
            completedTasks: 12,
            inProgressCount: 4,
            completionRate: 75,
            teamVelocity: '24 pts',
          }),
          React.createElement(categoriesSectionModule.CategoriesSection, {
            categories: [{ id: 'cat_1', title: 'Platform' }],
            onRequestEdit: () => {},
            onRequestDelete: () => {},
          }),
          React.createElement(projectCardModule.ProjectCard, {
            project: {
              id: 'p1',
              name: 'Core',
              description: 'Desc',
              category: 'Platform',
              status: 'on-track',
              completedTasks: 4,
              totalTasks: 5,
              members: ['AM'],
              updatedAt: '1h ago',
              branch: 'main',
            },
          }),
          React.createElement(taskThroughputModule.TaskThroughputCard, {
            data: [{ day: 'Mon', completed: 3, planned: 4 }],
          }),
          React.createElement(upcomingTasksModule.UpcomingTasksCard, {
            tasks: [{ id: 't1', title: 'Ship UI', completed: false }],
          }),
          React.createElement(recentActivityModule.RecentActivityCard, {
            activities: [
              {
                id: 'a1',
                actor: 'Alex',
                actorInitials: 'AM',
                action: 'merged',
                target: '#1',
                project: 'Core',
                timestamp: '2m',
                type: 'merge',
              },
            ],
          }),
          React.createElement(settingsSectionModule.SettingsSection, {
            user: { id: 'u1', name: 'Alex', username: 'alexm', email: 'alex@devflow.io' },
          })
        )
      )
    );

    assert.match(shellHtml, /df-sidebar/);
    assert.match(shellHtml, /df-navbar/);
    assert.match(shellHtml, /df-create-trigger cr-control/);
    assert.match(shellHtml, /df-navbar-search-input cr-input/);
    assert.match(shellHtml, /df-welcome-card cr-surface-focal/);
    assert.match(shellHtml, /df-welcome-context-meta/);
    assert.match(shellHtml, /df-welcome-widget cr-surface-recessed/);
    assert.match(shellHtml, /df-filter-pills cr-segment-track/);
    assert.match(shellHtml, /df-stat-card cr-surface cr-surface-interactive/);
    assert.match(shellHtml, /df-category-card cr-surface cr-surface-interactive/);
    assert.match(shellHtml, /df-project-card cr-surface cr-surface-interactive/);
    assert.match(shellHtml, /df-card cr-surface/);
    assert.match(shellHtml, /df-task-row cr-surface-recessed/);
    assert.match(shellHtml, /df-pref-btn cr-control/);
    assert.equal(/lg-/.test(shellHtml), false);

    const createCatHtml = renderToStaticMarkup(
      React.createElement(createCategoryModalModule.CreateCategoryModal, {
        isOpen: true,
        onClose: () => {},
        onSubmit: async () => {},
      })
    );
    assert.match(createCatHtml, /df-modal cr-surface-elevated/);
    assert.match(createCatHtml, /df-modal-input cr-input/);
    assert.match(createCatHtml, /df-modal-cancel cr-control/);
    assert.match(createCatHtml, /df-modal-submit cr-btn-primary/);

    const editCatHtml = renderToStaticMarkup(
      React.createElement(editCategoryModalModule.EditCategoryModal, {
        category: { id: 'c1', title: 'Platform' },
        onClose: () => {},
        onSubmit: async () => {},
      })
    );
    assert.match(editCatHtml, /df-modal cr-surface-elevated/);

    const deleteCatHtml = renderToStaticMarkup(
      React.createElement(deleteCategoryModalModule.DeleteCategoryModal, {
        category: { id: 'c1', title: 'Platform' },
        onClose: () => {},
        onConfirm: async () => {},
      })
    );
    assert.match(deleteCatHtml, /df-modal cr-surface-elevated df-modal--danger/);
    assert.match(deleteCatHtml, /df-modal-submit cr-btn-primary df-modal-submit--danger/);

    const createTaskHtml = renderToStaticMarkup(
      React.createElement(createTaskModalModule.CreateTaskModal, {
        isOpen: true,
        onClose: () => {},
        onSubmit: async () => {},
      })
    );
    assert.match(createTaskHtml, /df-modal cr-surface-elevated df-modal--task/);
    assert.match(createTaskHtml, /df-modal-input cr-input df-modal-textarea/);

    const editTaskHtml = renderToStaticMarkup(
      React.createElement(editTaskModalModule.EditTaskModal, {
        task: { id: 't1', title: 'Ship UI', description: 'Details' },
        onClose: () => {},
        onSubmit: async () => {},
      })
    );
    assert.match(editTaskHtml, /df-modal cr-surface-elevated df-modal--task/);
    assert.match(editTaskHtml, /df-modal-input cr-input df-modal-textarea/);

    const deleteTaskHtml = renderToStaticMarkup(
      React.createElement(deleteTaskModalModule.DeleteTaskModal, {
        task: { id: 't1', title: 'Ship UI' },
        onClose: () => {},
        onConfirm: async () => {},
      })
    );
    assert.match(deleteTaskHtml, /df-modal cr-surface-elevated df-modal--danger/);
    assert.match(deleteTaskHtml, /df-modal-submit cr-btn-primary df-modal-submit--danger/);

    assert.ok(createMenuModule.CreateMenu);
  });
});
