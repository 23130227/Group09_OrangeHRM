/**
 * Automation Test Suite for OrangeHRM - Module: Claim (Expense Types)
 * Based on: Group09_23130233_TranLoiPhat.xlsx - Sheet "Expense Types"
 * Tester / Student: Tran Loi Phat (MSSV: 23130233) - Group 09
 * Application: OrangeHRM (https://opensource-demo.orangehrmlive.com)
 *
 * Test cases included: [Claim-ExpenseTypes-1] to [Claim-ExpenseTypes-21] (21 test cases)
 * Known website defect: [Claim-ExpenseTypes-9] uses test.fail() -> see DEF-01 in Group09_Defects.
 *
 * Flow: beforeAll creates test data -> beforeEach logs in -> test -> afterEach screenshot
 *       -> afterAll deletes the test data.
 */
import { test, expect } from '@playwright/test';
import { ConfigListPage, SubmitClaimPage, login, saveEvidence, unique, withLoggedInPage, cleanup } from '../claim.helper';

/** Shared data for this file, created once before the tests. */
const ty = {
  taxi: unique('G09 Taxi'),
  vn: unique('G09 Chi phí ăn uống'),
  inactive: unique('G09 Hotel Inactive'),
};

// Run the tests of this file in order, in one worker (they share the data created in beforeAll).
test.describe.configure({ mode: 'default' });

test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  await withLoggedInPage(browser, async page => {
    const p = new ConfigListPage(page, 'types');
    await p.create(ty.taxi, 'Taxi fare - Group09 test');
    await p.create(ty.vn);
    await p.create(ty.inactive, '', false);
  });
});

test.afterAll(async ({ browser }) => {
  test.setTimeout(120_000);
  await withLoggedInPage(browser, async page => console.log('Cleanup Expense Types:', await cleanup(page)));
});

// Before every test: log in (this also switches the shared demo back to English, see claim.helper.ts)
test.beforeEach(async ({ page }) => {
  await login(page);
});

// After every test: save a screenshot named by the Test Case ID as evidence
test.afterEach(async ({ page }, testInfo) => {
  await saveEvidence(page, testInfo, 'ExpenseTypes');
});

test('[Claim-ExpenseTypes-1] Check UI of Expense Types screen', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openList();
  await expect(p.records()).toContainText('Records Found');
  await expect(p.field('Name')).toHaveAttribute('placeholder', 'Type for hints...');
  await expect(p.selectedText('Status')).toHaveText('-- Select --');
  for (const b of ['Reset', 'Search', 'Add']) await expect(page.getByRole('button', { name: b })).toBeVisible();
  const names = await p.names();
  for (const n of ['Accommodation', 'Fuel Allowance', 'Planned Surgery', 'Transport']) expect(names).toContain(n);
});

test('[Claim-ExpenseTypes-2] Add a valid expense type', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openList();
  expect((await p.rows()).some(r => r.startsWith(ty.taxi) && r.endsWith('Active'))).toBeTruthy();
});

test('[Claim-ExpenseTypes-3] Name is empty', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openAdd();
  await p.save();
  await expect(p.error('Name')).toHaveText('Required');
  await expect(page).toHaveURL(/claim\/saveExpense$/);
});

test('[Claim-ExpenseTypes-4] Name contains only spaces', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openAdd();
  await p.fill({ name: '   ' });
  await p.save();
  await expect(p.error('Name')).toHaveText('Required');
});

test('[Claim-ExpenseTypes-5] Name with 100 characters (upper boundary)', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openAdd();
  await p.fill({ name: unique('G09').padEnd(100, 'G') });
  await page.waitForTimeout(2500);                     // wait for the async duplicate check
  await expect(p.error('Name')).toHaveCount(0);
});

test('[Claim-ExpenseTypes-6] Name with 101 characters (over boundary)', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openAdd();
  await p.fill({ name: 'G'.repeat(101) });
  await expect(p.error('Name')).toHaveText('Should not exceed 100 characters');
});

test('[Claim-ExpenseTypes-7] Name duplicates an existing expense type', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openAdd();
  await p.fill({ name: 'Transport' });
  await expect(p.error('Name')).toHaveText('Already exists');
});

test('[Claim-ExpenseTypes-8] Name duplicates in UPPER CASE', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openAdd();
  await p.fill({ name: 'TRANSPORT' });
  await expect(p.error('Name')).toHaveText('Already exists');
});

test('[Claim-ExpenseTypes-9] Name duplicates with leading/trailing spaces (known defect DEF-01)', async ({ page }) => {
  test.fail(true, "Known website defect DEF-01: no 'Already exists' message; Save shows 'Invalid Parameter' and the form hangs");
  const p = new ConfigListPage(page, 'types');
  await p.openAdd();
  await p.fill({ name: '  Transport  ' });
  await expect(p.error('Name')).toHaveText('Already exists', { timeout: 5_000 });
});

test('[Claim-ExpenseTypes-10] Description over 1000 characters', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openAdd();
  await p.fill({ name: 'G09 Desc', description: 'D'.repeat(1000) });
  await page.waitForTimeout(1000);
  await expect(p.error('Description')).toHaveCount(0);
  await p.fill({ description: 'D'.repeat(1001) });
  await expect(p.error('Description')).toHaveText('Should not exceed 1000 characters');
});

test('[Claim-ExpenseTypes-11] Name with Vietnamese characters', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openList();
  expect(await p.names()).toContain(ty.vn);
});

test('[Claim-ExpenseTypes-12] Add an inactive expense type', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openList();
  expect((await p.rows()).some(r => r.startsWith(ty.inactive) && r.endsWith('Inactive'))).toBeTruthy();
});

test('[Claim-ExpenseTypes-13] Search hints by partial name in lower case', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openList();
  expect(await p.hints('Name', 'g09 taxi')).toContain(ty.taxi);
});

test('[Claim-ExpenseTypes-14] Filter by Name + Status that do not match', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openList();
  await p.search(ty.taxi, 'Inactive');
  await expect(p.records()).toHaveText('No Records Found');
  expect(await p.rows()).toEqual([]);
});

test('[Claim-ExpenseTypes-15] Filter by Name + Status that match', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openList();
  await p.search(ty.taxi, 'Active');
  await expect(p.records()).toHaveText(/^\(1\) Records? Found$/);   // the site writes '(1) Record Found'
  expect(await p.names()).toEqual([ty.taxi]);
});

test('[Claim-ExpenseTypes-16] Sort by Name ascending and Status descending', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openList();
  await p.sort('Name', 'Ascending');
  const names = await p.names();
  expect(names).toEqual([...names].sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0)));
  await p.sort('Status', 'Descending');
  const statuses = (await p.rows()).map(r => r.split(' | ').pop());
  expect(statuses).toEqual([...statuses].sort());          // all 'Active' first, then 'Inactive'
});

test('[Claim-ExpenseTypes-17] Edit expense type to a duplicate name', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openList();
  await p.edit(ty.vn);
  await expect(p.field('Name')).toHaveValue(ty.vn);
  await p.fill({ name: 'Fuel Allowance' });
  await expect(p.error('Name')).toHaveText('Already exists');
});

test('[Claim-ExpenseTypes-18] Edit expense type name and description', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  const newName = unique('G09 Meals');
  await p.openList();
  await p.edit(ty.vn);
  await p.fill({ name: newName, description: 'Meals during business trip' });
  await p.saveAndBackToList();
  p.registry.push(newName);
  const old = ty.vn;
  ty.vn = newName;
  const names = await p.names();
  expect(names).toContain(newName);
  expect(names).not.toContain(old);
});

test('[Claim-ExpenseTypes-19] Cancel button on Edit screen', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openList();
  await p.edit(ty.inactive);
  await p.fill({ name: 'G09 Should Not Save' });
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.waitForURL(/claim\/viewExpense/);
  const names = await p.names();
  expect(names).toContain(ty.inactive);
  expect(names).not.toContain('G09 Should Not Save');
});

test('[Claim-ExpenseTypes-20] Delete expense type (No, Cancel then Yes, Delete)', async ({ page }) => {
  const p = new ConfigListPage(page, 'types');
  await p.openList();
  const text = await p.remove(ty.inactive, false);
  expect(text).toContain('Are you Sure?');
  expect(await p.names()).toContain(ty.inactive);
  await p.remove(ty.inactive, true);
  await expect(p.toast()).toContainText('Successfully Deleted');
  await expect(p.row(ty.inactive)).toHaveCount(0);
});

test('[Claim-ExpenseTypes-21] Delete an expense type used in a claim', async ({ page }) => {
  const events = new ConfigListPage(page, 'events');
  const types = new ConfigListPage(page, 'types');
  const claim = new SubmitClaimPage(page);
  const event = unique('G09 Ev Used');
  const type = unique('G09 Type Used');
  await events.create(event);
  await types.create(type);
  const url = await claim.create(event, 'Vietnamese Dong', 'G09 used expense type test');
  await claim.addExpense(type, '2026-21-10', '250000', 'Taxi Noi Bai - khach san');
  await types.openList();
  await types.remove(type, true);
  await expect(types.toast()).toContainText('Successfully Deleted');
  await expect(types.row(type)).toHaveCount(0);
  await page.goto(url);
  await claim.waitReady();
  await expect(claim.expenseRow(type)).toContainText('250000.00');   // old claim keeps the expense
});
