/**
 * Automation Test Suite for OrangeHRM - Module: Claim (Submit Claim)
 * Based on: Group09_23130233_TranLoiPhat.xlsx - Sheet "Submit Claim"
 * Tester / Student: Tran Loi Phat (MSSV: 23130233) - Group 09
 * Application: OrangeHRM (https://opensource-demo.orangehrmlive.com)
 *
 * Test cases included: [Claim-SubmitClaim-1] to [Claim-SubmitClaim-26] (26 test cases)
 * Known website defects: [Claim-SubmitClaim-14] (DEF-02) and [Claim-SubmitClaim-25] (DEF-03) use test.fail().
 *
 * Tests 8 -> 24 work on the SAME claim, step by step (create -> expenses -> attachment -> submit),
 * so this file runs in 'serial' mode: if one test fails, the next tests are skipped
 * instead of failing for a wrong reason.
 */
import { test, expect } from '@playwright/test';
import { ConfigListPage, SubmitClaimPage, login, saveEvidence, unique, withLoggedInPage, cleanup } from '../claim.helper';

// Run the tests one by one; stop (skip the rest) if one fails.
test.describe.configure({ mode: 'serial' });

/** Shared data: own event + expense types, and one claim in Initiated status. */
const d = {
  event: unique('G09 Business Trip'),
  inactive: unique('G09 Ev Inactive'),
  taxi: unique('G09 Taxi'),
  meals: unique('G09 Meals'),
  claimUrl: '',
  ref: '',
  emptyClaimUrl: '',
};

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  await withLoggedInPage(browser, async page => {
    const events = new ConfigListPage(page, 'events');
    const types = new ConfigListPage(page, 'types');
    await events.create(d.event, 'Business trip - Group09 test');
    await events.create(d.inactive, '', false);
    await types.create(d.taxi, 'Taxi fare - Group09 test');
    await types.create(d.meals, 'Meals - Group09 test');
    const claim = new SubmitClaimPage(page);
    d.claimUrl = await claim.create(d.event, 'Vietnamese Dong', 'Cong tac Ha Noi 20-22/10/2026 - Group09');
    d.ref = await claim.field('Reference Id').inputValue();
  });
});

test.afterAll(async ({ browser }) => {
  test.setTimeout(120_000);
  await withLoggedInPage(browser, async page => console.log('Cleanup Submit Claim:', await cleanup(page)));
});

// Before every test: log in (this also switches the shared demo back to English, see claim.helper.ts)
test.beforeEach(async ({ page }) => {
  await login(page);
});

// After every test: save a screenshot named by the Test Case ID as evidence
test.afterEach(async ({ page }, testInfo) => {
  await saveEvidence(page, testInfo, 'SubmitClaim');
});

/** Open the shared claim detail page. */
async function openClaim(p: SubmitClaimPage) {
  await p.page.goto(d.claimUrl);
  await p.waitReady();
}

// ---------- Create Claim Request form ----------
test('[Claim-SubmitClaim-1] Check UI of Create Claim Request form', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await p.openForm();
  await expect(page.getByText('Create Claim Request')).toBeVisible();
  await expect(p.selectedText('Event')).toHaveText('-- Select --');
  await expect(p.selectedText('Currency')).toHaveText('-- Select --');
  await expect(p.field('Remarks')).toBeVisible();
  for (const b of ['Cancel', 'Create']) await expect(page.getByRole('button', { name: b })).toBeVisible();
});

test('[Claim-SubmitClaim-2] Event list contains active events only', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await p.openForm();
  const opts = await p.options('Event');
  expect(opts).toContain(d.event);
  expect(opts).not.toContain(d.inactive);
});

test('[Claim-SubmitClaim-3] Currency list', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await p.openForm();
  const opts = await p.options('Currency');
  expect(opts).toContain('Vietnamese Dong');
  expect(opts).toContain('United States Dollar');
});

test('[Claim-SubmitClaim-4] Create with all fields empty', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await p.openForm();
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(p.error('Event')).toHaveText('Required');
  await expect(p.error('Currency')).toHaveText('Required');
  await expect(page).toHaveURL(/claim\/submitClaim$/);
});

test('[Claim-SubmitClaim-5] Create without Currency or without Event', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await p.openForm();
  await p.selectOption('Event', d.event);
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(p.error('Currency')).toHaveText('Required');
  await expect(p.error('Event')).toHaveCount(0);
  await p.openForm();
  await p.selectOption('Currency', 'United States Dollar');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(p.error('Event')).toHaveText('Required');
  await expect(p.error('Currency')).toHaveCount(0);
});

test('[Claim-SubmitClaim-6] Remarks over 1000 characters', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await p.openForm();
  await p.field('Remarks').fill('R'.repeat(1001));
  await expect(p.error('Remarks')).toHaveText('Should not exceed 1000 characters');
  await p.field('Remarks').fill('R'.repeat(1000));
  await expect(p.error('Remarks')).toHaveCount(0);
});

test('[Claim-SubmitClaim-7] Cancel button on create form', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await p.openForm();
  await p.selectOption('Event', 'Travel Allowance');
  await p.field('Remarks').fill('G09 cancel create test');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.waitForURL(/claim\/viewClaim/);
});

test('[Claim-SubmitClaim-8] Create a valid claim request', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  expect(d.ref).toMatch(/^\d+$/);
  await expect(p.field('Status')).toHaveValue('Initiated');
  await expect(p.field('Event')).toHaveValue(d.event);
  await expect(p.field('Currency')).toHaveValue('Vietnamese Dong');
  for (const b of ['Back', 'Cancel', 'Submit']) await expect(page.getByRole('button', { name: b, exact: true })).toBeVisible();
});

// ---------- Expenses ----------
test('[Claim-SubmitClaim-9] Add Expense with empty fields', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await p.openAddExpense();
  await p.saveDialog();
  for (const label of ['Expense Type', 'Date', 'Amount']) await expect(p.error(label)).toHaveText('Required');
});

test('[Claim-SubmitClaim-10] Expense Type list in Add Expense dialog', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await p.openAddExpense();
  // the list is loaded after the dialog opens ('No Records Found' at first) -> poll until it is ready
  await expect.poll(() => p.options('Expense Type'), { timeout: 20_000 })
    .toEqual(expect.arrayContaining([d.taxi, d.meals]));
});

test('[Claim-SubmitClaim-11] Date in wrong format', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await p.openAddExpense();
  for (const value of ['23/10/2026', 'abc', '2026-32-10']) {
    await p.fillExpense({ date: value });
    await expect(p.error('Date')).toHaveText('Should be a valid date in yyyy-dd-mm format');
  }
});

test('[Claim-SubmitClaim-12] Invalid Amount', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await p.openAddExpense();
  for (const value of ['abc', '-100', '100.555']) {
    await p.fillExpense({ amount: value });
    await expect(p.error('Amount')).toHaveText('Should be a valid number (xxx.xx)');
  }
});

test('[Claim-SubmitClaim-13] Amount maximum boundary', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await p.openAddExpense();
  await p.fillExpense({ amount: '9999999999.99' });
  await expect(p.error('Amount')).toHaveCount(0);
  await p.fillExpense({ amount: '10000000000' });
  await expect(p.error('Amount')).toHaveText('Should be less than 10,000,000,000');
});

test('[Claim-SubmitClaim-14] Amount = 0 (known defect DEF-02)', async ({ page }) => {
  test.fail(true, 'Known website defect DEF-02: no validation message for Amount = 0');
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await p.openAddExpense();
  await p.fillExpense({ amount: '0' });
  await expect(p.error('Amount')).toBeVisible({ timeout: 5_000 });
});

test('[Claim-SubmitClaim-15] Note over 1000 characters', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await p.openAddExpense();
  await p.fillExpense({ note: 'N'.repeat(1001) });
  await expect(p.error('Note')).toHaveText('Should not exceed 1000 characters');
  await p.fillExpense({ note: 'N'.repeat(1000) });
  await expect(p.error('Note')).toHaveCount(0);
});

test('[Claim-SubmitClaim-16] Add a valid expense', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await p.addExpense(d.taxi, '2026-21-10', '250000', 'Taxi Noi Bai - khach san');
  await expect(p.expenseRow(d.taxi)).toContainText('250000.00');
  await expect(p.expenseRow(d.taxi)).toContainText('Taxi Noi Bai - khach san');
  await expect(p.total()).toContainText('250,000.00');
});

test('[Claim-SubmitClaim-17] Total amount is correct with a decimal expense', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await p.addExpense(d.meals, '2026-22-10', '180000.50', 'An trua tiep khach');
  await expect(p.expenseTable().locator('.oxd-table-card')).toHaveCount(2);
  await expect(p.total()).toContainText('430,000.50');
});

test('[Claim-SubmitClaim-18] Edit an expense', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await p.expenseRow(d.meals).locator('i.bi-pencil-fill').click();
  await expect(p.dialog()).toBeVisible();
  await expect(p.field('Amount')).toHaveValue('180000.50');
  await p.fillExpense({ amount: '200000' });
  await p.saveDialog();
  await expect(p.toast()).toContainText('Successfully Updated');
  await expect(p.total()).toContainText('450,000.00');
});

test('[Claim-SubmitClaim-19] Delete an expense', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  const text = await p.removeRow(p.expenseRow(d.meals), true);
  expect(text).toContain('Are you Sure?');
  await expect(p.toast()).toContainText('Successfully Deleted');
  await expect(p.total()).toContainText('250,000.00');
  await expect(p.expenseRow(d.meals)).toHaveCount(0);
});

// ---------- Attachments ----------
test('[Claim-SubmitClaim-20] Add Attachment without selecting a file', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await p.openAddAttachment();
  await expect(p.dialog()).toContainText('Accepts up to 1MB');
  await p.saveDialog();
  await expect(p.error('Select File')).toHaveText('Required');
});

test('[Claim-SubmitClaim-21] Attach a file larger than 1MB', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await p.openAddAttachment();
  await p.dialog().locator("input[type='file']").setInputFiles({
    name: 'g09_big.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(1100 * 1024, 48),
  });
  await expect(p.error('Select File')).toHaveText('Attachment Size Exceeded');
});

test('[Claim-SubmitClaim-22] Attach a valid file', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await p.openAddAttachment();
  await p.dialog().locator("input[type='file']").setInputFiles({
    name: 'g09_taxi_receipt.txt', mimeType: 'text/plain',
    buffer: Buffer.from('Group09 - taxi receipt 250000 VND - 21/10/2026'),
  });
  await p.field('Comment').fill('Hoa don taxi');
  await p.saveDialog();
  await expect(p.toast()).toContainText('Successfully Saved');
  const row = p.attachmentTable().locator('.oxd-table-card', { hasText: 'g09_taxi_receipt.txt' });
  await expect(row).toContainText('Hoa don taxi');
  await expect(row).toContainText('text/plain');
});

// ---------- Claim status ----------
test('[Claim-SubmitClaim-23] Submit claim', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await openClaim(p);
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(p.toast()).toContainText('Successfully Saved');
  await expect(p.field('Status')).toHaveValue('Submitted', { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Submit', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add' })).toHaveCount(0);
});

test('[Claim-SubmitClaim-24] Submitted claim is displayed in My Claims', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await p.goto('claim/viewClaim');
  const row = page.locator('.oxd-table-card', { hasText: d.ref });
  await expect(row).toContainText('Submitted');
  await expect(row).toContainText('250,000.00');
  await expect(row).toContainText(d.event);
});

test('[Claim-SubmitClaim-25] Submit a claim without any expense (known defect DEF-03)', async ({ page }) => {
  test.fail(true, 'Known website defect DEF-03: a claim with no expense (total 0.00) can be submitted');
  const p = new SubmitClaimPage(page);
  d.emptyClaimUrl = await p.create(d.event, 'Euro', 'G09 claim test 3 - submit khong co expense');
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(p.toast()).toBeVisible({ timeout: 15_000 });       // wait for the server answer
  await page.reload();
  await p.waitReady();
  await expect(p.field('Status')).toHaveValue('Initiated', { timeout: 5_000 });   // expected: submit blocked
});

test('[Claim-SubmitClaim-26] Cancel a submitted claim', async ({ page }) => {
  const p = new SubmitClaimPage(page);
  await page.goto(d.emptyClaimUrl);                        // the claim submitted in test 25
  await p.waitReady();
  await expect(p.field('Status')).toHaveValue('Submitted', { timeout: 15_000 });
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(p.toast()).toContainText('Successfully Saved');
  await expect(p.field('Status')).toHaveValue('Cancelled', { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toHaveCount(0);
});
