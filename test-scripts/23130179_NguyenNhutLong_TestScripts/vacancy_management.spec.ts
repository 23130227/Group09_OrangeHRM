import { test as base, expect, type BrowserContext, type Locator, type Page, type TestInfo } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = 'https://opensource-demo.orangehrmlive.com';
const USERNAME = 'Admin';
const PASSWORD = 'admin123';

type EvidenceEntry = {
  type: 'request' | 'response' | 'failed';
  method: string;
  url: string;
  status?: number;
  body?: string;
};

type EvidenceRecord = {
  id: string;
  startedAt: string;
  console: string[];
  network: EvidenceEntry[];
  pending: Promise<void>[];
};

function startEvidence(page: Page, testInfo: TestInfo): EvidenceRecord {
  const id = testInfo.title.split('|')[0].trim() || testInfo.title;
  const record: EvidenceRecord = {
    id,
    startedAt: new Date().toISOString(),
    console: [],
    network: [],
    pending: [],
  };

  page.on('console', (msg) => record.console.push(`[${msg.type()}] ${msg.text()}`));
  page.on('pageerror', (error) => record.console.push(`[pageerror] ${error.message}`));
  page.on('requestfailed', (request) => {
    record.network.push({
      type: 'failed',
      method: request.method(),
      url: request.url(),
      body: request.failure()?.errorText ?? '',
    });
  });
  page.on('request', (request) => {
    if (request.url().includes('/api/')) {
      record.network.push({
        type: 'request',
        method: request.method(),
        url: request.url(),
        body: (request.postData() ?? '').slice(0, 2000),
      });
    }
  });
  page.on('response', (response) => {
    if (!response.url().includes('/api/')) {
      return;
    }
    const entry: EvidenceEntry = {
      type: 'response',
      method: response.request().method(),
      url: response.url(),
      status: response.status(),
    };
    record.network.push(entry);
    if ((response.headers()['content-type'] ?? '').includes('json')) {
      record.pending.push(
        response.text()
          .then((body) => {
            entry.body = body.slice(0, 2000);
          })
          .catch(() => {}),
      );
    }
  });

  return record;
}

async function finishEvidence(
  page: Page,
  testInfo: TestInfo,
  suite: string,
  record: EvidenceRecord,
): Promise<void> {
  const folder = record.id.replace(/[^a-zA-Z0-9._-]+/g, '-');
  const retrySuffix = testInfo.retry > 0 ? `-retry-${testInfo.retry}` : '';
  const dir = join('screenshots', '23130179_NguyenNhutLong', suite, `${folder}${retrySuffix}`);
  mkdirSync(dir, { recursive: true });
  await Promise.all(record.pending).catch(() => {});

  if (!page.isClosed()) {
    await page.screenshot({
      path: join(dir, 'screenshot.png'),
      fullPage: true,
      timeout: 15_000,
    }).catch(() => {});
  }

  const result = {
    id: record.id,
    title: testInfo.title,
    suite,
    status: testInfo.status,
    expectedStatus: testInfo.expectedStatus,
    durationMs: testInfo.duration,
    startedAt: record.startedAt,
    workerIndex: testInfo.workerIndex,
    retry: testInfo.retry,
    project: testInfo.project.name,
    errors: testInfo.errors.map((error) => ({
      message: error.message,
      stack: error.stack,
    })),
    consoleLines: record.console.length,
    networkEntries: record.network.length,
  };

  writeFileSync(join(dir, 'console.log'), record.console.join('\n'));
  writeFileSync(join(dir, 'network.json'), JSON.stringify(record.network, null, 2));
  writeFileSync(join(dir, 'result.json'), JSON.stringify(result, null, 2));

  for (const [name, contentType] of [
    ['screenshot.png', 'image/png'],
    ['console.log', 'text/plain'],
    ['network.json', 'application/json'],
    ['result.json', 'application/json'],
  ] as const) {
    await testInfo.attach(name, {
      path: join(dir, name),
      contentType,
    }).catch(() => {});
  }
}

const url = (path: string): string => `${BASE}${path}`;

let sharedContext: BrowserContext | undefined;

const test = base.extend<{ context: BrowserContext }>({
  context: async ({}, use) => {
    if (!sharedContext) {
      throw new Error('Shared context not initialized');
    }
    await use(sharedContext);
  },
});

const evidence = new WeakMap<TestInfo, EvidenceRecord>();

test.beforeEach(async ({ page }, testInfo) => {
  evidence.set(testInfo, startEvidence(page, testInfo));
});

test.afterEach(async ({ page }, testInfo) => {
  const record = evidence.get(testInfo);
  try {
    if (record) {
      await finishEvidence(page, testInfo, 'vacancy-management', record);
    }
  } finally {
    if (!page.isClosed()) {
      await page.close();
    }
  }
});

async function login(page: Page): Promise<void> {
  await page.goto(url('/web/index.php/auth/login'));
  const username = page.getByPlaceholder('Username');
  try {
    await expect(username).toBeVisible({ timeout: 15_000 });
  } catch {
    const placeholders = await page
      .locator('input')
      .evaluateAll((elements) => elements.map((element) => element.getAttribute('placeholder')).filter(Boolean));
    throw new Error(`Login page is not in English or did not load. Placeholders: ${placeholders.join(', ')}`);
  }
  await username.fill(USERNAME);
  await page.getByPlaceholder('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Login' }).click();
  await expect(page).toHaveURL(/dashboard/);
  try {
    const response = await page.request.get(url('/web/index.php/api/v2/recruitment/vacancies?limit=1&offset=0'));
    if (response.status() === 403) {
      throw new Error('Recruitment API returned 403. Enable the Recruitment module in Admin > Configuration > Modules, then rerun.');
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('403')) {
      throw error;
    }
  }
}

type VacancyRecord = {
  name: string;
  jobTitle: string;
  hiringManager: string;
  positions: string;
  active: boolean;
};

const state: {
  primary?: VacancyRecord;
  closed?: VacancyRecord;
  publish?: VacancyRecord;
  primaryDeleted?: boolean;
} = {};

function uniqueName(prefix: string, testInfo: TestInfo): string {
  const stamp = Date.now().toString(36).toUpperCase();
  return `${prefix}-${stamp}-${testInfo.workerIndex}-${testInfo.retry}`;
}

const group = (page: Page, label: string): Locator =>
  page.locator('.oxd-input-group').filter({ hasText: label }).first();

const rows = (page: Page): Locator => page.locator('.oxd-table-card');

const row = (page: Page, name: string): Locator =>
  rows(page).filter({ hasText: name }).first();

const rowsFor = (page: Page, name: string): Locator =>
  rows(page).filter({ hasText: name });

const cell = (page: Page, name: string, index: number): Locator =>
  row(page, name).locator('[role=cell]').nth(index);

async function gotoAdd(page: Page): Promise<void> {
  await page.goto(url('/web/index.php/recruitment/addJobVacancy'));
  await expect(page.getByText('Vacancy Name')).toBeVisible();
}

async function gotoList(page: Page): Promise<void> {
  await page.goto(url('/web/index.php/recruitment/viewJobVacancy'));
  await waitForResults(page);
}

async function waitForResults(page: Page): Promise<void> {
  await expect(rows(page).first().or(page.getByText('No Records Found')).first()).toBeVisible();
  await page.waitForLoadState('networkidle');
}

async function fillName(page: Page, name: string): Promise<void> {
  await group(page, 'Vacancy Name').locator('input').fill(name);
}

async function selectJobTitle(page: Page, preferred?: string, exclude?: string): Promise<string> {
  const field = group(page, 'Job Title');
  const selected = field.locator('.oxd-select-text-input');
  const options = page.getByRole('option').filter({ hasNotText: '-- Select --' });

  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (!(await options.first().isVisible().catch(() => false))) {
      await field.locator('.oxd-select-text').click();
    }
    await expect(options.first()).toBeVisible();

    const titles = (await options.allTextContents()).map((value) => value.replace(/\s+/g, ' ').trim());
    const title = preferred && titles.includes(preferred) && preferred !== exclude
      ? preferred
      : titles.find((value) => value !== exclude) ?? titles[0];
    if (!title) {
      throw new Error('No job titles available in the demo.');
    }

    await page.getByRole('option', { name: title, exact: true }).click();
    try {
      await expect(selected).toHaveText(title, { timeout: 3_000 });
      return title;
    } catch {
      // The shared demo occasionally swallows the option click; reopen and retry once.
    }
  }

  throw new Error('Could not select a Job Title.');
}

async function availableEmployeeHints(page: Page): Promise<string[]> {
  try {
    const response = await page.request.get(url('/web/index.php/api/v2/recruitment/interviewers?nameOrId=a'));
    if (!response.ok()) {
      return [];
    }
    const payload = (await response.json()) as { data?: Array<{ firstName?: string; lastName?: string }> };
    return [...new Set(
      (payload.data ?? [])
        .map((employee) => `${employee.firstName ?? ''} ${employee.lastName ?? ''}`.replace(/\s+/g, ' ').trim())
        .filter(Boolean),
    )];
  } catch {
    return [];
  }
}

async function pickHiringManager(page: Page, hint = 'Chris'): Promise<string> {
  const input = group(page, 'Hiring Manager').locator('input');
  const options = page.locator('.oxd-autocomplete-option').filter({ hasNotText: /Searching|No Records Found/ });
  const candidates = [...new Set([hint, ...(await availableEmployeeHints(page)), 'Amelia', 'Chris', 'a'])];

  for (const candidate of candidates) {
    if (!candidate) {
      continue;
    }
    await input.fill(candidate);
    try {
      await expect(options.first()).toBeVisible({ timeout: 5_000 });
    } catch {
      continue;
    }

    const selected = (await options.first().innerText()).replace(/\s+/g, ' ').trim();
    await options.first().click();
    await expect(input).toHaveValue(new RegExp(selected.split(/\s+/)[0]));
    return selected;
  }

  throw new Error('No hiring manager found in the demo. Check that the demo has employees.');
}

async function fillPositions(page: Page, value: string | number): Promise<void> {
  await group(page, 'Number of Positions').locator('input').fill(String(value));
}

async function fillDescription(page: Page, text: string): Promise<void> {
  await page.locator('textarea').fill(text);
}

async function setToggle(page: Page, label: string, on: boolean): Promise<void> {
  const wrapper = page.locator('.orangerhrm-switch-wrapper').filter({ hasText: label }).first();
  const checkbox = wrapper.locator('input[type=checkbox]');

  if ((await checkbox.isChecked()) !== on) {
    await wrapper.locator('.oxd-switch-input').click();
  }
  await expect(checkbox).toBeChecked({ checked: on });
}

async function isToggleOn(page: Page, label: string): Promise<boolean> {
  return page.locator('.orangerhrm-switch-wrapper').filter({ hasText: label }).first()
    .locator('input[type=checkbox]').isChecked();
}

async function saveAndExpectCreated(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/addJobVacancy\/\d+/);
}

async function saveAndExpectUpdated(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.oxd-toast--success')).toContainText(/Successfully Saved|Successfully Updated/);
}

async function saveAndExpectError(page: Page, fieldLabel: string, message?: string | RegExp): Promise<void> {
  await page.getByRole('button', { name: 'Save' }).click();

  const error = group(page, fieldLabel).locator('.oxd-input-field-error-message').first();
  await expect(error).toBeVisible();
  if (message) {
    await expect(error).toHaveText(message);
  }
  await expect(page).toHaveURL(/addJobVacancy$/);
}

async function cancelForm(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(/viewJobVacancy/);
}

async function valueOf(page: Page, label: string): Promise<string> {
  return group(page, label).locator('input').inputValue();
}

async function getHeaders(page: Page): Promise<string[]> {
  return (await page.getByRole('columnheader').allInnerTexts()).map((text) => text.trim());
}

async function vacancyNameOf(page: Page, name: string): Promise<string> {
  return (await cell(page, name, 1).innerText()).trim();
}

async function jobTitleOf(page: Page, name: string): Promise<string> {
  return (await cell(page, name, 2).innerText()).trim();
}

async function hiringManagerOf(page: Page, name: string): Promise<string> {
  return (await cell(page, name, 3).innerText()).replace(/\s+/g, ' ').trim();
}

async function statusOf(page: Page, name: string): Promise<string> {
  return (await cell(page, name, 4).innerText()).trim();
}

async function columnValues(page: Page, index: number): Promise<string[]> {
  return rows(page).evaluateAll(
    (tableRows, columnIndex) =>
      tableRows.map((tableRow) => tableRow.querySelectorAll('[role=cell]')[columnIndex]?.textContent?.replace(/\s+/g, ' ').trim() ?? ''),
    index,
  );
}

async function selectFilter(page: Page, label: string, option: string): Promise<void> {
  await group(page, label).locator('.oxd-select-text').click();

  const options = page.getByRole('option');
  await expect(options.first()).toBeVisible();

  const exact = page.getByRole('option', { name: option, exact: true });
  if (await exact.count()) {
    await exact.first().click();
    return;
  }

  await options.filter({ hasText: option }).first().click();
}

function waitForVacancyResponse(page: Page): Promise<unknown> {
  return page.waitForResponse(
    (response) =>
      response.url().includes('/api/v2/recruitment/vacancies') &&
      response.request().method() === 'GET' &&
      response.status() === 200,
  );
}

async function submitSearch(page: Page): Promise<void> {
  const response = waitForVacancyResponse(page);
  await page.getByRole('button', { name: 'Search' }).click();
  await response;
  await waitForResults(page);
}

async function searchByVacancy(page: Page, name: string): Promise<void> {
  await selectFilter(page, 'Vacancy', name);
  await submitSearch(page);
}

async function searchByJobTitle(page: Page, title: string): Promise<void> {
  await selectFilter(page, 'Job Title', title);
  await submitSearch(page);
}

async function searchByHiringManager(page: Page, name: string): Promise<void> {
  await selectFilter(page, 'Hiring Manager', name);
  await submitSearch(page);
}

async function searchByStatus(page: Page, status: 'Active' | 'Closed'): Promise<void> {
  await selectFilter(page, 'Status', status);
  await submitSearch(page);
}

async function resetFilters(page: Page): Promise<void> {
  const response = waitForVacancyResponse(page);
  await page.getByRole('button', { name: 'Reset' }).click();
  await response;
  await waitForResults(page);
}

async function filterText(page: Page, label: string): Promise<string> {
  return (await group(page, label).locator('.oxd-select-text-input').innerText()).trim();
}

async function editVacancy(page: Page, name: string): Promise<void> {
  await row(page, name)
    .locator('button')
    .filter({ has: page.locator('i.bi-pencil-fill') })
    .click();

  await expect(page).toHaveURL(/addJobVacancy\/\d+/);
  const nameInput = group(page, 'Vacancy Name').locator('input');
  await expect(nameInput).not.toHaveValue('');
  await page.waitForLoadState('networkidle');
}

async function deleteVacancy(page: Page, name: string): Promise<void> {
  await row(page, name)
    .locator('button')
    .filter({ has: page.locator('i.bi-trash') })
    .click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Yes, Delete' }).click();

  await expect(page.locator('.oxd-toast--success')).toContainText('Successfully Deleted');
  await expect(rowsFor(page, name)).toHaveCount(0);
}

async function deleteIfExists(page: Page, name: string): Promise<void> {
  try {
    await gotoList(page);
    if (await rowsFor(page, name).count()) {
      await deleteVacancy(page, name);
    }
  } catch {
    // Best-effort cleanup on a shared demo.
  }
}

test.describe.configure({ mode: 'serial' });

test.describe('Recruitment — Vacancy Management', () => {
  test.beforeAll(async ({ browser }) => {
    if (sharedContext) {
      await sharedContext.close().catch(() => {});
      sharedContext = undefined;
    }

    sharedContext = await browser.newContext({ baseURL: BASE });
    const page = await sharedContext.newPage();
    await login(page);
    await page.close();
  });

  test.afterAll(async () => {
    if (!sharedContext) {
      return;
    }

    const leftovers = [state.primary, state.closed, state.publish]
      .filter((vacancy): vacancy is VacancyRecord => Boolean(vacancy))
      .filter((vacancy) => !(vacancy === state.primary && state.primaryDeleted))
      .map((vacancy) => vacancy.name);

    const page = await sharedContext.newPage();
    try {
      for (const name of leftovers) {
        await deleteIfExists(page, name);
      }
    } finally {
      await page.close();
      await sharedContext.close();
      sharedContext = undefined;
    }
  });

  test('recruitment-vacancy-1 | Tạo vacancy với đầy đủ thông tin hợp lệ', async ({ page }, testInfo) => {
    const name = uniqueName('E2E-VAC-A', testInfo);

    await gotoAdd(page);
    await fillName(page, name);
    const jobTitle = await selectJobTitle(page, 'Software Engineer');
    await pickHiringManager(page);
    await fillPositions(page, 5);
    await fillDescription(page, 'Vacancy created by Playwright');
    await saveAndExpectCreated(page);

    await gotoList(page);
    await searchByVacancy(page, name);
    await expect(row(page, name)).toBeVisible();

    expect(await vacancyNameOf(page, name)).toBe(name);
    expect(await jobTitleOf(page, name)).toBe(jobTitle);
    expect(await hiringManagerOf(page, name)).not.toBe('');
    expect(await statusOf(page, name)).toBe('Active');

    state.primary = {
      name,
      jobTitle: await jobTitleOf(page, name),
      hiringManager: await hiringManagerOf(page, name),
      positions: '5',
      active: true,
    };
  });

  test('recruitment-vacancy-2 | Tạo vacancy khi để trống Vacancy Name', async ({ page }) => {
    await gotoAdd(page);
    await selectJobTitle(page, 'Software Engineer');
    await pickHiringManager(page);
    await fillPositions(page, 2);
    await saveAndExpectError(page, 'Vacancy Name', 'Required');
  });

  test('recruitment-vacancy-3 | Tạo vacancy khi để trống Job Title', async ({ page }, testInfo) => {
    await gotoAdd(page);
    await fillName(page, uniqueName('E2E-VAC-NOJOB', testInfo));
    await pickHiringManager(page);
    await fillPositions(page, 2);
    await saveAndExpectError(page, 'Job Title', 'Required');
  });

  test('recruitment-vacancy-4 | Tạo vacancy khi để trống Hiring Manager', async ({ page }, testInfo) => {
    await gotoAdd(page);
    await fillName(page, uniqueName('E2E-VAC-NOHM', testInfo));
    await selectJobTitle(page, 'Software Engineer');
    await fillPositions(page, 2);
    await saveAndExpectError(page, 'Hiring Manager', 'Required');
  });

  test('recruitment-vacancy-5 | Tạo vacancy với Number of Positions = 0', async ({ page }, testInfo) => {
    await gotoAdd(page);
    await fillName(page, uniqueName('E2E-VAC-POS0', testInfo));
    await selectJobTitle(page, 'Software Engineer');
    await pickHiringManager(page);
    await fillPositions(page, 0);
    await saveAndExpectError(page, 'Number of Positions', 'Should be a number between 1-99');
  });

  test('recruitment-vacancy-6 | Tạo vacancy với Number of Positions là số âm', async ({ page }, testInfo) => {
    await gotoAdd(page);
    await fillName(page, uniqueName('E2E-VAC-POSNEG', testInfo));
    await selectJobTitle(page, 'Software Engineer');
    await pickHiringManager(page);
    await fillPositions(page, -1);
    await saveAndExpectError(page, 'Number of Positions', 'Should be a numeric value');
  });

  test('recruitment-vacancy-7 | Tạo vacancy với Number of Positions là ký tự', async ({ page }, testInfo) => {
    await gotoAdd(page);
    await fillName(page, uniqueName('E2E-VAC-POSABC', testInfo));
    await selectJobTitle(page, 'Software Engineer');
    await pickHiringManager(page);
    await fillPositions(page, 'abc');
    await saveAndExpectError(page, 'Number of Positions', 'Should be a numeric value');
  });

  test('recruitment-vacancy-8 | Kiểm tra trạng thái Active mặc định khi mở form Add', async ({ page }) => {
    await gotoAdd(page);
    expect(await isToggleOn(page, 'Active')).toBe(true);
    expect(await isToggleOn(page, 'Publish in RSS')).toBe(true);
  });

  test('recruitment-vacancy-9 | Tạo vacancy với Active = OFF', async ({ page }, testInfo) => {
    const name = uniqueName('E2E-VAC-CLOSED', testInfo);

    await gotoAdd(page);
    await fillName(page, name);
    await selectJobTitle(page, 'Software Engineer');
    await pickHiringManager(page);
    await fillPositions(page, 2);
    await setToggle(page, 'Active', false);
    await saveAndExpectCreated(page);

    await gotoList(page);
    await searchByVacancy(page, name);
    await expect(row(page, name)).toBeVisible();
    expect(await statusOf(page, name)).toBe('Closed');

    state.closed = {
      name,
      jobTitle: await jobTitleOf(page, name),
      hiringManager: await hiringManagerOf(page, name),
      positions: '2',
      active: false,
    };
  });

  test('recruitment-vacancy-10 | Vacancy mới hiển thị trong danh sách và kiểm tra các cột', async ({ page }) => {
    test.skip(!state.primary, 'Requires recruitment-vacancy-1 to run first');
    const primary = state.primary!;
    await gotoList(page);

    const headers = await getHeaders(page);
    expect(headers.slice(1)).toEqual(['Vacancy', 'Job Title', 'Hiring Manager', 'Status', 'Actions']);

    await searchByVacancy(page, primary.name);
    await expect(row(page, primary.name)).toBeVisible();
    expect(await vacancyNameOf(page, primary.name)).toBe(primary.name);
    expect(await jobTitleOf(page, primary.name)).toBe(primary.jobTitle);
    expect(await hiringManagerOf(page, primary.name)).toBe(primary.hiringManager);
    expect(await statusOf(page, primary.name)).toBe('Active');
  });

  test('recruitment-vacancy-11 | Tìm kiếm theo Vacancy', async ({ page }) => {
    test.skip(!state.primary, 'Requires recruitment-vacancy-1 to run first');
    const primary = state.primary!;
    await gotoList(page);
    await searchByVacancy(page, primary.name);

    await expect(row(page, primary.name)).toBeVisible();
    const names = await columnValues(page, 1);
    expect(names.length).toBeGreaterThan(0);
    expect(names.every((value) => value === primary.name)).toBe(true);
  });

  test('recruitment-vacancy-12 | Tìm kiếm theo Job Title', async ({ page }) => {
    test.skip(!state.primary, 'Requires recruitment-vacancy-1 to run first');
    const primary = state.primary!;
    await gotoList(page);
    await searchByJobTitle(page, primary.jobTitle);

    await expect(row(page, primary.name)).toBeVisible();
    const jobTitles = await columnValues(page, 2);
    expect(jobTitles.length).toBeGreaterThan(0);
    expect(jobTitles.every((value) => value === primary.jobTitle)).toBe(true);
  });

  test('recruitment-vacancy-13 | Tìm kiếm theo Hiring Manager', async ({ page }) => {
    test.skip(!state.primary, 'Requires recruitment-vacancy-1 to run first');
    const primary = state.primary!;
    await gotoList(page);
    await searchByHiringManager(page, primary.hiringManager);

    await expect(row(page, primary.name)).toBeVisible();
    const managers = await columnValues(page, 3);
    expect(managers.length).toBeGreaterThan(0);
    expect(managers.every((value) => value === primary.hiringManager)).toBe(true);
  });

  test('recruitment-vacancy-14 | Lọc theo Status (Active/Closed)', async ({ page }) => {
    test.skip(!state.primary, 'Requires recruitment-vacancy-1 to run first');
    test.skip(!state.closed, 'Requires recruitment-vacancy-9 to run first');
    const primary = state.primary!;
    const closed = state.closed!;

    await gotoList(page);
    await searchByStatus(page, 'Closed');

    await expect(row(page, closed.name)).toBeVisible();
    const statuses = await columnValues(page, 4);
    expect(statuses.length).toBeGreaterThan(0);
    expect(statuses.every((value) => value === 'Closed')).toBe(true);
    await expect(rowsFor(page, primary.name)).toHaveCount(0);
  });

  test('recruitment-vacancy-15 | Reset bộ lọc', async ({ page }) => {
    test.skip(!state.primary, 'Requires recruitment-vacancy-1 to run first');
    const primary = state.primary!;

    await gotoList(page);
    await searchByJobTitle(page, primary.jobTitle);
    await resetFilters(page);

    expect(await filterText(page, 'Job Title')).toBe('-- Select --');
    expect(await rows(page).count()).toBeGreaterThan(0);
  });

  test('recruitment-vacancy-16 | Chỉnh sửa Vacancy Name và lưu', async ({ page }, testInfo) => {
    test.skip(!state.primary, 'Requires recruitment-vacancy-1 to run first');
    const primary = state.primary!;
    const renamed = uniqueName('E2E-VAC-RENAMED', testInfo);

    await gotoList(page);
    await searchByVacancy(page, primary.name);
    await editVacancy(page, primary.name);
    await fillName(page, renamed);
    await saveAndExpectUpdated(page);

    await gotoList(page);
    await searchByVacancy(page, renamed);
    await expect(row(page, renamed)).toBeVisible();
    expect(await vacancyNameOf(page, renamed)).toBe(renamed);

    primary.name = renamed;
  });

  test('recruitment-vacancy-17 | Chỉnh sửa Job Title và lưu', async ({ page }) => {
    test.skip(!state.primary, 'Requires recruitment-vacancy-1 to run first');
    const primary = state.primary!;

    await gotoList(page);
    await searchByVacancy(page, primary.name);
    await editVacancy(page, primary.name);
    const newTitle = await selectJobTitle(page, undefined, primary.jobTitle);
    await saveAndExpectUpdated(page);

    await gotoList(page);
    await searchByVacancy(page, primary.name);
    expect(await jobTitleOf(page, primary.name)).toBe(newTitle);
    primary.jobTitle = newTitle;
  });

  test('recruitment-vacancy-18 | Chỉnh sửa Number of Positions và lưu', async ({ page }) => {
    test.skip(!state.primary, 'Requires recruitment-vacancy-1 to run first');
    const primary = state.primary!;

    await gotoList(page);
    await searchByVacancy(page, primary.name);
    await editVacancy(page, primary.name);
    await fillPositions(page, 7);
    await saveAndExpectUpdated(page);

    await gotoList(page);
    await searchByVacancy(page, primary.name);
    await editVacancy(page, primary.name);
    expect(await valueOf(page, 'Number of Positions')).toBe('7');
    await cancelForm(page);

    primary.positions = '7';
  });

  test('recruitment-vacancy-19 | Tắt Active khi chỉnh sửa', async ({ page }) => {
    test.skip(!state.primary, 'Requires recruitment-vacancy-1 to run first');
    const primary = state.primary!;

    await gotoList(page);
    await searchByVacancy(page, primary.name);
    await editVacancy(page, primary.name);
    await setToggle(page, 'Active', false);
    await saveAndExpectUpdated(page);

    await gotoList(page);
    await searchByVacancy(page, primary.name);
    expect(await statusOf(page, primary.name)).toBe('Closed');
    primary.active = false;
  });

  test('recruitment-vacancy-20 | Hủy chỉnh sửa (Cancel) không lưu', async ({ page }, testInfo) => {
    test.skip(!state.primary, 'Requires recruitment-vacancy-1 to run first');
    const primary = state.primary!;
    const cancelled = uniqueName('E2E-VAC-CANCELLED', testInfo);

    await gotoList(page);
    await searchByVacancy(page, primary.name);
    await editVacancy(page, primary.name);
    await fillName(page, cancelled);
    await cancelForm(page);

    await gotoList(page);
    await expect(rowsFor(page, cancelled)).toHaveCount(0);
    await searchByVacancy(page, primary.name);
    await expect(row(page, primary.name)).toBeVisible();
  });

  test('recruitment-vacancy-21 | Xóa vacancy và xác nhận', async ({ page }) => {
    test.skip(!state.primary, 'Requires recruitment-vacancy-1 to run first');
    const primary = state.primary!;

    await gotoList(page);
    await searchByVacancy(page, primary.name);
    await deleteVacancy(page, primary.name);
    state.primaryDeleted = true;
  });

  test('recruitment-vacancy-22 | Hủy tạo vacancy (Cancel) không lưu', async ({ page }, testInfo) => {
    const cancelled = uniqueName('E2E-VAC-ADD-CANCEL', testInfo);

    await gotoAdd(page);
    await fillName(page, cancelled);
    await selectJobTitle(page, 'Software Engineer');
    await pickHiringManager(page);
    await fillPositions(page, 2);
    await cancelForm(page);

    await gotoList(page);
    await expect(rowsFor(page, cancelled)).toHaveCount(0);
  });

  test('recruitment-vacancy-23 | Tạo vacancy với Number of Positions lớn hơn 99', async ({ page }, testInfo) => {
    await gotoAdd(page);
    await fillName(page, uniqueName('E2E-VAC-POS100', testInfo));
    await selectJobTitle(page, 'Software Engineer');
    await pickHiringManager(page);
    await fillPositions(page, 100);
    await saveAndExpectError(page, 'Number of Positions', 'Should be a number between 1-99');
  });

  test('recruitment-vacancy-24 | Tạo vacancy với Vacancy Name trùng', async ({ page }) => {
    test.skip(!state.closed, 'Requires recruitment-vacancy-9 to run first');
    const closed = state.closed!;

    await gotoAdd(page);
    await fillName(page, closed.name);
    await selectJobTitle(page, 'Software Engineer');
    await pickHiringManager(page);
    await fillPositions(page, 2);
    await saveAndExpectError(page, 'Vacancy Name', 'Already exists');
  });

  test('recruitment-vacancy-25 | Bật/tắt Publish in RSS Feed and Web Page khi tạo vacancy', async ({ page }, testInfo) => {
    const name = uniqueName('E2E-VAC-PUBLISH', testInfo);

    await gotoAdd(page);
    await fillName(page, name);
    await selectJobTitle(page, 'Software Engineer');
    await pickHiringManager(page);
    await fillPositions(page, 2);
    await setToggle(page, 'Publish in RSS', false);
    await saveAndExpectCreated(page);

    await gotoList(page);
    await searchByVacancy(page, name);
    await editVacancy(page, name);
    expect(await isToggleOn(page, 'Publish in RSS')).toBe(false);
    expect(await isToggleOn(page, 'Active')).toBe(true);
    await cancelForm(page);

    state.publish = {
      name,
      jobTitle: 'Software Engineer',
      hiringManager: '',
      positions: '2',
      active: true,
    };
  });
});
