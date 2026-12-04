/**
 * Shared helpers for the Claim module tests
 * Tester / Student: Tran Loi Phat (MSSV: 23130233) - Group 09
 * Application: OrangeHRM OS 5.9 (https://opensource-demo.orangehrmlive.com)
 *
 * Used by the 3 test files of this folder:
 *   Events/23130233_TranLoiPhat_events.spec.ts
 *   ExpenseTypes/23130233_TranLoiPhat_expense_types.spec.ts
 *   SubmitClaim/23130233_TranLoiPhat_submit_claim.spec.ts
 *
 * Contents:
 *   1. Configuration (URL, account)
 *   2. Small helpers: unique(), group(), login(), withLoggedInPage(), saveEvidence(), cleanup()
 *   3. Page Objects: OxdPage (common), ConfigListPage (Events + Expense Types), SubmitClaimPage
 */
import fs from 'fs';
import path from 'path';
import { expect, type Page, type Locator, type Browser, type TestInfo } from '@playwright/test';

// ============================== 1. CONFIGURATION ==============================
// Same environment variables as the rest of the group project (see README.md).
const SITE = process.env.ORANGEHRM_BASE_URL ?? 'https://opensource-demo.orangehrmlive.com';
const USERNAME = process.env.ORANGEHRM_USERNAME ?? 'Admin';
const PASSWORD = process.env.ORANGEHRM_PASSWORD ?? 'admin123';
export const BASE = `${SITE}/web/index.php/`;

// ============================== 2. SMALL HELPERS ==============================

/** A name that never repeats between runs, e.g. unique('G09 Travel') -> 'G09 Travel 4823917'. */
export const unique = (prefix: string) => `${prefix} ${Date.now() % 10_000_000}`;

/**
 * XPath of the form field group whose label is `label`.
 * OrangeHRM has no stable id on its inputs, so every field is found by its visible label
 * (the required '*' mark is ignored).
 */
export const group = (label: string) =>
  `xpath=//div[contains(@class,'oxd-input-group')][.//label[normalize-space(translate(., '*', ''))='${label}']]`;

/** Names of the events / expense types created by the scripts. They are deleted in afterAll. */
export const created = { events: [] as string[], types: [] as string[] };

/** Log in with the demo account, then make sure the UI language is English. */
export async function login(page: Page) {
  await page.goto(BASE + 'auth/login');
  await page.getByPlaceholder('Username').fill(USERNAME);
  await page.getByPlaceholder('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Login' }).click();
  await page.waitForURL(/dashboard/, { timeout: 30_000 });
  await ensureEnglish(page);
}

/**
 * The public demo is shared: any visitor can change the system language
 * (Admin > Configuration > Localization). Our checks use English texts ('Required', 'Already exists'...),
 * so if the language is not English we set it back to English (en_US) through the app's own API.
 */
async function ensureEnglish(page: Page) {
  const result = await page.evaluate(async () => {
    const api = '/web/index.php/api/v2/admin/localization';
    const { data } = await (await fetch(api)).json();
    if (data?.language === 'en_US') return '';
    await fetch(api, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: 'en_US', dateFormat: data?.dateFormat }),
    });
    return `language changed ${data?.language} -> en_US`;
  });
  if (result) console.log('Localization:', result);
}

/** Open a new logged-in browser page (for beforeAll / afterAll), run `fn`, then close it. */
export async function withLoggedInPage(browser: Browser, fn: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await login(page);
  await fn(page);
  await context.close();
}

/**
 * Evidence: save a full-page screenshot named by the Test Case ID, e.g.
 * screenshots/23130233_TranLoiPhat/Events/Claim-Events-1.png, and attach it to the HTML report.
 */
export async function saveEvidence(page: Page, testInfo: TestInfo, functionFolder: string) {
  if (page.isClosed()) return;
  const id = testInfo.title.match(/\[([^\]]+)\]/)?.[1] ?? testInfo.title;
  const dir = path.resolve('screenshots', '23130233_TranLoiPhat', functionFolder);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${id}.png`);
  await page.screenshot({ path: file, fullPage: true }).catch(() => {});
  if (fs.existsSync(file)) await testInfo.attach(id, { path: file, contentType: 'image/png' });
}

/** Delete the events / expense types created by this run, using the app's own REST API. */
export async function cleanup(page: Page): Promise<string> {
  return page.evaluate(async (data: { events: string[]; types: string[] }) => {
    const out: string[] = [];
    for (const [api, names] of [['claim/events', data.events], ['claim/expenses/types', data.types]] as const) {
      const res = await fetch(`/web/index.php/api/v2/${api}?limit=200&offset=0`).then(r => r.json());
      const ids = (res.data ?? []).filter((e: any) => names.includes(e.name)).map((e: any) => e.id);
      if (ids.length) {
        await fetch(`/web/index.php/api/v2/${api}`, {
          method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }),
        });
      }
      out.push(`${api}: deleted ${ids.length}`);
    }
    return out.join(', ');
  }, created);
}

// ============================== 3. PAGE OBJECTS ==============================

/** Common actions on OrangeHRM screens (OXD = the UI component library of OrangeHRM). */
export class OxdPage {
  readonly page: Page;
  constructor(page: Page) {
    this.page = page;
  }

  /** The input / textarea of a field, found by its label. */
  field(label: string): Locator {
    return this.page.locator(group(label)).locator('input, textarea').first();
  }
  /** The red error message under a field ('Required', 'Already exists'...). */
  error(label: string): Locator {
    return this.page.locator(group(label)).locator('.oxd-input-field-error-message');
  }
  /** The pop-up message at the bottom left ('Successfully Saved'...). */
  toast(): Locator {
    return this.page.locator('.oxd-toast').first();
  }
  /** The text '(n) Records Found' above a list. */
  records(): Locator {
    return this.page.locator('span', { hasText: /Records? Found/ }).first();
  }
  /** The table row that contains a cell with exactly this text. */
  row(name: string): Locator {
    return this.page.locator(`xpath=//div[contains(@class,'oxd-table-card')][.//div[normalize-space()='${name}']]`);
  }
  /** The text shown in a dropdown (e.g. '-- Select --'). */
  selectedText(label: string): Locator {
    return this.page.locator(group(label)).locator('.oxd-select-text-input');
  }

  /** Wait until the page has finished loading data (no spinner left). */
  async waitReady() {
    await this.page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
    await expect(this.page.locator('.oxd-loading-spinner, .oxd-form-loader')).toHaveCount(0, { timeout: 15_000 });
  }
  async goto(urlPath: string) {
    await this.page.goto(BASE + urlPath);
    await this.waitReady();
  }

  /** Choose an option in a dropdown. */
  async selectOption(label: string, option: string) {
    await this.page.locator(group(label)).locator('.oxd-select-text').click();
    await this.page.getByRole('option', { name: option, exact: true }).click();
  }
  /** Open a dropdown, read all its options, then close it. */
  async options(label: string): Promise<string[]> {
    const select = this.page.locator(group(label)).locator('.oxd-select-text');
    await select.click();
    const opts = this.page.getByRole('option');
    await expect(opts.first()).toBeVisible();
    const texts = (await opts.allInnerTexts()).map(t => t.trim());
    await select.click();                        // click again to close the dropdown
    return texts;
  }

  /** Type into an autocomplete field and return the hints shown ('No Records Found' is not a hint). */
  async hints(label: string, text: string): Promise<string[]> {
    const input = this.field(label);
    await input.fill('');
    await input.pressSequentially(text, { delay: 50 });
    const options = this.page.locator('.oxd-autocomplete-option');
    await expect(options.first()).toBeVisible();
    await expect(options.first()).not.toHaveText(/Searching/);
    return (await options.allInnerTexts()).map(t => t.trim()).filter(t => t && t !== 'No Records Found');
  }

  /** All rows of the list as text, e.g. 'G09 Travel 123 | Business trip | Active'. */
  async rows(): Promise<string[]> {
    await this.waitReady();
    const texts = await this.page.locator('.oxd-table-card').allInnerTexts();
    return texts.map(t => t.split('\n').map(s => s.trim()).filter(Boolean).join(' | '));
  }
  /** Only the first column (the name) of every row. */
  async names(): Promise<string[]> {
    return (await this.rows()).map(r => r.split(' | ')[0]);
  }

  /** Click the trash icon of a row and answer the 'Are you Sure?' dialog. Returns the dialog text. */
  async removeRow(row: Locator, confirm: boolean): Promise<string> {
    await row.locator('i.bi-trash').click();
    const dialog = this.page.locator('.oxd-dialog-sheet');
    await expect(dialog).toBeVisible();
    const text = (await dialog.innerText()).replace(/\s+/g, ' ');
    await dialog.getByRole('button', { name: confirm ? 'Yes, Delete' : 'No, Cancel' }).click();
    return text;
  }
}

/**
 * Events and Expense Types screens look the same; only the URLs and the name label differ.
 * So one class serves both: new ConfigListPage(page, 'events') or new ConfigListPage(page, 'types').
 */
export class ConfigListPage extends OxdPage {
  readonly listPath: string;
  readonly addPath: string;
  readonly nameLabel: string;
  readonly registry: string[];

  constructor(page: Page, kind: 'events' | 'types') {
    super(page);
    this.listPath = kind === 'events' ? 'claim/viewEvents' : 'claim/viewExpense';
    this.addPath = kind === 'events' ? 'claim/saveEvents' : 'claim/saveExpense';
    this.nameLabel = kind === 'events' ? 'Event Name' : 'Name';
    this.registry = kind === 'events' ? created.events : created.types;
  }

  async openList() { await this.goto(this.listPath); }
  async openAdd() { await this.goto(this.addPath); }

  /** Fill only the fields that are given, e.g. fill({ name: 'G09 Travel' }) or fill({ active: false }). */
  async fill({ name, description, active }: { name?: string; description?: string; active?: boolean }) {
    if (name !== undefined) await this.field(this.nameLabel).fill(name);
    if (description !== undefined) await this.field('Description').fill(description);
    if (active !== undefined) {
      const checked = await this.page.locator("form input[type='checkbox']").isChecked();
      if (checked !== active) await this.page.locator('form .oxd-switch-input').click();
    }
  }
  async save() { await this.page.getByRole('button', { name: 'Save' }).click(); }

  /**
   * Click Save and wait until the app goes back to the list.
   * (The 'Successfully Saved' toast disappears with the redirect, so the tests check the list instead.)
   */
  async saveAndBackToList() {
    await this.page.waitForTimeout(2000);     // let the duplicate-name check of the form finish
    await this.save();
    await this.page.waitForURL(new RegExp(this.listPath), { timeout: 45_000 });
    await this.waitReady();
  }

  /** Add a record through the UI, wait for the list page, and remember it for cleanup. */
  async create(name: string, description = '', active = true) {
    await this.openAdd();
    await this.fill({ name, description, active });
    await this.saveAndBackToList();
    this.registry.push(name);
  }

  /** Search the list by name (chosen from the hints) and/or status. */
  async search(name?: string, status?: string) {
    if (name) {
      await this.hints(this.nameLabel, name);
      await this.page.locator('.oxd-autocomplete-option', { hasText: name }).first().click();
    }
    if (status) await this.selectOption('Status', status);
    // wait for the list to be reloaded from the server (the spinner may appear only after the click)
    const listLoaded = this.page.waitForResponse(r => r.url().includes('/api/v2/claim/') && r.request().method() === 'GET');
    await this.page.getByRole('button', { name: 'Search' }).click();
    await listLoaded;
    await this.waitReady();
  }

  /** Sort a column with the sort icon in the table header. */
  async sort(column: string, direction: 'Ascending' | 'Descending') {
    const header = this.page.locator(
      `xpath=//div[contains(@class,'oxd-table-header-cell')][contains(normalize-space(),'${column}')]`);
    await header.locator('.oxd-table-header-sort-icon').click();
    await header.getByText(direction, { exact: true }).click();
    await this.waitReady();
  }

  /** Click the pencil icon of a row and wait for the edit form. */
  async edit(name: string) {
    await this.row(name).locator('i.bi-pencil-fill').click();
    await this.page.waitForURL(new RegExp(this.addPath + '/\\d+'));
    await this.waitReady();
  }
  async remove(name: string, confirm: boolean) {
    return this.removeRow(this.row(name), confirm);
  }
}

/** Claim > Submit Claim: create a claim, add expenses / attachments, submit. */
export class SubmitClaimPage extends OxdPage {
  dialog(): Locator {
    return this.page.locator('.oxd-dialog-sheet');
  }
  total(): Locator {
    return this.page.getByText(/Total Amount/);
  }
  expenseTable(): Locator {
    return this.page.locator('.oxd-table').nth(0);
  }
  attachmentTable(): Locator {
    return this.page.locator('.oxd-table').nth(1);
  }
  expenseRow(text: string): Locator {
    return this.expenseTable().locator('.oxd-table-card', { hasText: text });
  }

  async openForm() { await this.goto('claim/submitClaim'); }

  /** Create a claim request and return the URL of its detail page. */
  async create(event: string, currency: string, remarks = ''): Promise<string> {
    await this.openForm();
    await this.selectOption('Event', event);
    await this.selectOption('Currency', currency);
    if (remarks) await this.field('Remarks').fill(remarks);
    await this.page.getByRole('button', { name: 'Create' }).click();
    await this.page.waitForURL(/submitClaim\/id\/\d+/, { timeout: 20_000 });
    await this.waitReady();
    return this.page.url();
  }

  async openAddExpense() {
    await this.page.getByRole('button', { name: 'Add' }).nth(0).click();
    await expect(this.dialog()).toBeVisible();
  }
  async openAddAttachment() {
    await this.page.getByRole('button', { name: 'Add' }).nth(1).click();
    await expect(this.dialog()).toBeVisible();
  }

  /** Fill only the fields that are given, e.g. fillExpense({ amount: '0' }). blur() = leave the field, which triggers validation. */
  async fillExpense({ type, date, amount, note }: { type?: string; date?: string; amount?: string; note?: string }) {
    if (type) await this.selectOption('Expense Type', type);
    if (date !== undefined) { await this.field('Date').fill(date); await this.field('Date').blur(); }
    if (amount !== undefined) { await this.field('Amount').fill(amount); await this.field('Amount').blur(); }
    if (note !== undefined) { await this.field('Note').fill(note); await this.field('Note').blur(); }
  }
  async saveDialog() {
    await this.dialog().getByRole('button', { name: 'Save' }).click();
  }

  /** Add an expense, check the success message and wait until the dialog is closed. */
  async addExpense(type: string, date: string, amount: string, note = '') {
    await this.openAddExpense();
    await this.fillExpense({ type, date, amount, note });
    await this.saveDialog();
    await expect(this.toast()).toContainText('Successfully Saved');
    await expect(this.dialog()).toBeHidden();
    await this.waitReady();
  }
}
