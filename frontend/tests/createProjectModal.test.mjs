import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const frontendRoot = path.resolve(import.meta.dirname, '..');

let viteServer;
let createProjectModalModule;
let categorySelectModule;
let memberMultiSelectModule;
let mockDataModule;
let translationsModule;
let preferencesContextModule;

describe('DevFlow Create Project initial UI structure', () => {
  before(async () => {
    viteServer = await createServer({
      root: frontendRoot,
      logLevel: 'silent',
      server: { middlewareMode: true },
      appType: 'custom',
    });

    createProjectModalModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/CreateProjectModal.tsx'
    );
    categorySelectModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/CategorySelect.tsx'
    );
    memberMultiSelectModule = await viteServer.ssrLoadModule(
      '/src/components/dashboard/MemberMultiSelect.tsx'
    );
    mockDataModule = await viteServer.ssrLoadModule('/src/data/projectMockData.ts');
    translationsModule = await viteServer.ssrLoadModule('/src/i18n/translations.ts');
    preferencesContextModule = await viteServer.ssrLoadModule(
      '/src/context/preferencesContext.ts'
    );
  });

  after(async () => {
    await viteServer?.close();
  });

  it('renders CreateProjectModal closed and open with required/optional fields, read-only creator, and no system-managed fields', () => {
    const { CreateProjectModal } = createProjectModalModule;

    const closedHtml = renderToStaticMarkup(
      React.createElement(CreateProjectModal, {
        isOpen: false,
        onClose: () => {},
      })
    );
    assert.equal(closedHtml, '');

    const openHtml = renderToStaticMarkup(
      React.createElement(CreateProjectModal, {
        isOpen: true,
        onClose: () => {},
        creator: {
          id: 'usr_99',
          name: 'Alex Morgan',
          username: 'alexm',
          email: 'alex@devflow.io',
        },
      })
    );

    assert.match(openHtml, /role="dialog"/);
    assert.match(openHtml, /aria-modal="true"/);
    assert.match(openHtml, /df-modal cr-surface-elevated df-modal--project/);

    // 1. Project Title (required text input)
    assert.match(openHtml, />Project Title/);
    assert.match(openHtml, /<input[^>]*name="title"/);
    assert.match(openHtml, /<input[^>]*required=""/);
    assert.match(openHtml, /<input[^>]*aria-required="true"/);

    // 2. Description (optional textarea)
    assert.match(openHtml, />Description</);
    assert.match(openHtml, /<textarea[^>]*name="description"/);
    assert.match(openHtml, />Optional</);

    // 3. Category (required dropdown)
    assert.match(openHtml, />Category/);
    assert.match(openHtml, /aria-haspopup="listbox"/);
    assert.match(openHtml, /aria-required="true"/);
    assert.match(openHtml, /Select a category/);

    // 4. Project Members (optional multi-select)
    assert.match(openHtml, />Project Members</);
    assert.match(openHtml, /Select project members/);

    // 5. Creator (read-only authenticated user)
    assert.match(openHtml, />Creator</);
    assert.match(openHtml, /df-creator-readonly cr-surface-recessed/);
    assert.match(openHtml, />Read-only</);
    assert.match(openHtml, /Alex Morgan/);
    assert.match(openHtml, /@alexm/);
    // Ensure creator ID is not shown as a Project ID field
    assert.equal(/usr_99/.test(openHtml), false);

    // Actions
    assert.match(openHtml, /df-modal-cancel cr-control[^>]*>Cancel</);
    assert.match(openHtml, /df-modal-submit cr-btn-primary[^>]*disabled=""[^>]*><span>Create Project<\/span>/);

    // System-managed fields must NOT appear in the creation form
    for (const forbidden of [
      /Project ID/i,
      /Project Code/i,
      /Creation Date/i,
      /Last Updated Date/i,
      /Project Status/i,
      /Project Files/i,
    ]) {
      assert.equal(
        forbidden.test(openHtml),
        false,
        `CreateProjectModal must not display system-managed field matching ${forbidden}`
      );
    }
  });

  it('uses fallback creator copy when no user profile is passed and supports Persian RTL localization', () => {
    const { CreateProjectModal } = createProjectModalModule;
    const { PreferencesContext } = preferencesContextModule;
    const { TRANSLATIONS } = translationsModule;

    const fallbackHtml = renderToStaticMarkup(
      React.createElement(CreateProjectModal, {
        isOpen: true,
        onClose: () => {},
      })
    );
    assert.match(fallbackHtml, /Authenticated user/);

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
        React.createElement(CreateProjectModal, {
          isOpen: true,
          onClose: () => {},
          creator: { name: 'Sara Karimi', username: 'sarak' },
        })
      )
    );
    assert.match(faHtml, />ایجاد پروژه</);
    assert.match(faHtml, />عنوان پروژه/);
    assert.match(faHtml, />توضیحات</);
    assert.match(faHtml, />دسته‌بندی/);
    assert.match(faHtml, />اعضای پروژه</);
    assert.match(faHtml, />سازنده</);
    assert.match(faHtml, />فقط خواندنی</);
    assert.match(faHtml, />انصراف</);
  });

  it('renders CategorySelect and MemberMultiSelect with mock data and selected member chips', () => {
    const { CategorySelect } = categorySelectModule;
    const { MemberMultiSelect } = memberMultiSelectModule;
    const { MOCK_PROJECT_CATEGORIES, MOCK_PROJECT_MEMBERS } = mockDataModule;

    assert.ok(MOCK_PROJECT_CATEGORIES.length >= 3);
    assert.ok(MOCK_PROJECT_MEMBERS.length >= 3);

    const catHtml = renderToStaticMarkup(
      React.createElement(CategorySelect, {
        id: 'cat-btn',
        labelId: 'cat-lbl',
        options: MOCK_PROJECT_CATEGORIES,
        value: MOCK_PROJECT_CATEGORIES[0].id,
        onChange: () => {},
        placeholder: 'Select a category',
        emptyLabel: 'No categories',
        required: true,
      })
    );
    assert.match(catHtml, new RegExp(MOCK_PROJECT_CATEGORIES[0].title));

    const membersHtml = renderToStaticMarkup(
      React.createElement(MemberMultiSelect, {
        id: 'mem-btn',
        labelId: 'mem-lbl',
        options: MOCK_PROJECT_MEMBERS,
        selectedIds: [MOCK_PROJECT_MEMBERS[0].id, MOCK_PROJECT_MEMBERS[1].id],
        onChange: () => {},
        placeholder: 'Select project members',
        selectedListLabel: 'Selected project members',
        removePrefix: 'Remove',
        emptyLabel: 'No members',
      })
    );
    assert.match(membersHtml, /df-member-chips/);
    assert.match(membersHtml, new RegExp(MOCK_PROJECT_MEMBERS[0].name));
    assert.match(membersHtml, new RegExp(MOCK_PROJECT_MEMBERS[1].name));
    assert.match(membersHtml, new RegExp(`aria-label="Remove ${MOCK_PROJECT_MEMBERS[0].name}"`));
  });

  it('keeps CreateProjectModal strictly UI-only without backend, API, or storage logic and wires DashboardPage', async () => {
    const modalSource = await fs.readFile(
      path.join(frontendRoot, 'src/components/dashboard/CreateProjectModal.tsx'),
      'utf8'
    );
    assert.equal(
      /apiClient|axios|\bfetch\(|localStorage|sessionStorage|document\.cookie/i.test(modalSource),
      false,
      'CreateProjectModal must not contain API, backend, or storage logic'
    );

    const dashboardPageSource = await fs.readFile(
      path.join(frontendRoot, 'src/pages/dashboard/DashboardPage.tsx'),
      'utf8'
    );
    assert.match(dashboardPageSource, /CreateProjectModal/);
    assert.match(dashboardPageSource, /handleOpenCreateProject/);
    assert.match(dashboardPageSource, /onNewProject=\{handleOpenCreateProject\}/);
  });
});
