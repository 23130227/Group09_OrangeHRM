/**
 * Automation Test Suite for OrangeHRM - Module: Claim (Events)
 * Based on: Group09_23130233_TranLoiPhat.xlsx - Sheet "Events"
 * Tester / Student: Tran Loi Phat (MSSV: 23130233) - Group 09
 * Application: OrangeHRM (https://opensource-demo.orangehrmlive.com)
 *
 * Test cases included: [Claim-Events-1] to [Claim-Events-23] (23 test cases)
 * Known website defect: [Claim-Events-9] uses test.fail() -> see DEF-01 in Group09_Defects.
 *
 * Flow: beforeAll creates test data -> beforeEach logs in -> test -> afterEach screenshot
 *       -> afterAll deletes the test data.
 */
import { test, expect } from '@playwright/test';
import { ConfigListPage, login, saveEvidence, unique, withLoggedInPage, cleanup } from '../claim.helper';

/** Shared data for this file: 1 active + 1 inactive event, created once before the tests. */
const ev = { active: unique('G09 Travel'), inactive: unique('G09 Inactive') };

// Run the tests of this file in order, in one worker (they share the data created in beforeAll).
test.describe.configure({ mode: 'default' });

test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  await withLoggedInPage(browser, async page => {
    const p = new ConfigListPage(page, 'events');
    await p.create(ev.active, 'Business trip expenses - Group09 test');
    await p.create(ev.inactive, 'Inactive event - Group09 test', false);
  });
});

test.afterAll(async ({ browser }) => {
  test.setTimeout(120_000);
  await withLoggedInPage(browser, async page => console.log('Cleanup Events:', await cleanup(page)));
});

// Before every test: log in (this also switches the shared demo back to English, see claim.helper.ts)
test.beforeEach(async ({ page }) => {
  await login(page);
});

// After every test: save a screenshot named by the Test Case ID as evidence
test.afterEach(async ({ page }, testInfo) => {
  await saveEvidence(page, testInfo, 'Events');
});

test('[Claim-Events-1] Check UI of Events list screen', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openList();
  await expect(p.records()).toContainText('Records Found');
  await expect(p.field('Event Name')).toHaveAttribute('placeholder', 'Type for hints...');
  await expect(p.selectedText('Status')).toHaveText('-- Select --');
  for (const b of ['Reset', 'Search', 'Add']) await expect(page.getByRole('button', { name: b })).toBeVisible();
  const names = await p.names();
  for (const n of ['Accommodation', 'Medical Reimbursement', 'Travel Allowance']) expect(names).toContain(n);
});

test('[Claim-Events-2] Add a valid event', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  const name = unique('G09 Add');
  await p.create(name, 'Business trip expenses - Group09 test');
  expect((await p.rows()).some(r => r.startsWith(name) && r.endsWith('Active'))).toBeTruthy();
});

test('[Claim-Events-3] Event Name is empty', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openAdd();
  await p.save();
  await expect(p.error('Event Name')).toHaveText('Required');
  await expect(page).toHaveURL(/claim\/saveEvents$/);
});

test('[Claim-Events-4] Event Name contains only spaces', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openAdd();
  await p.fill({ name: '   ' });
  await p.save();
  await expect(p.error('Event Name')).toHaveText('Required');
});

test('[Claim-Events-5] Event Name with 100 characters (upper boundary)', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  const name = unique('G09').padEnd(100, 'L');
  expect(name.length).toBe(100);
  await p.create(name);
  expect(await p.names()).toContain(name);
});

test('[Claim-Events-6] Event Name with 101 characters (over boundary)', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openAdd();
  await p.fill({ name: 'G'.repeat(101) });
  await expect(p.error('Event Name')).toHaveText('Should not exceed 100 characters');
});

test('[Claim-Events-7] Event Name duplicates an existing event', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openAdd();
  await p.fill({ name: 'Accommodation' });
  await expect(p.error('Event Name')).toHaveText('Already exists');
});

test('[Claim-Events-8] Event Name duplicates with different letter case', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openAdd();
  await p.fill({ name: 'accommodation' });
  await expect(p.error('Event Name')).toHaveText('Already exists');
});

test('[Claim-Events-9] Event Name duplicates with leading/trailing spaces (known defect DEF-01)', async ({ page }) => {
  test.fail(true, "Known website defect DEF-01: no 'Already exists' message for a duplicate name with spaces");
  const p = new ConfigListPage(page, 'events');
  await p.openAdd();
  await p.fill({ name: `  ${ev.active}  ` });
  await expect(p.error('Event Name')).toHaveText('Already exists', { timeout: 5_000 });
});

test('[Claim-Events-10] Description with 1000 / 1001 characters', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openAdd();
  await p.fill({ name: 'G09 Desc Test', description: 'D'.repeat(1000) });
  await page.waitForTimeout(1000);
  await expect(p.error('Description')).toHaveCount(0);
  await p.fill({ description: 'D'.repeat(1001) });
  await expect(p.error('Description')).toHaveText('Should not exceed 1000 characters');
});

test('[Claim-Events-11] Add an inactive event', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openList();
  expect((await p.rows()).some(r => r.startsWith(ev.inactive) && r.endsWith('Inactive'))).toBeTruthy();
});

test('[Claim-Events-12] Cancel button on Add Event screen', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  const name = unique('G09 Cancel');
  await p.openAdd();
  await p.fill({ name });
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.waitForURL(/claim\/viewEvents/);
  expect(await p.names()).not.toContain(name);
});

test('[Claim-Events-13] Search by Event Name (select from hints)', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openList();
  expect(await p.hints('Event Name', 'G09 Travel')).toContain(ev.active);
  await p.search(ev.active);
  await expect(p.records()).toHaveText(/^\(1\) Records? Found$/);   // the site writes '(1) Record Found'
  expect(await p.names()).toEqual([ev.active]);
});

test('[Claim-Events-14] Search with a non-existent name', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openList();
  expect(await p.hints('Event Name', 'G09 Khong Ton Tai')).toEqual([]);      // no real hint
  await expect(page.locator('.oxd-autocomplete-option').first()).toHaveText('No Records Found');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(p.toast()).toContainText('No Records Found');
  expect(await p.rows()).toEqual([]);
});

test('[Claim-Events-15] Filter by Status = Inactive', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openList();
  await p.search(undefined, 'Inactive');
  const rows = await p.rows();
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.every(r => r.endsWith('Inactive'))).toBeTruthy();
  expect(await p.names()).toContain(ev.inactive);
});

test('[Claim-Events-16] Reset button of the filter', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openList();
  const total = await p.records().innerText();
  await p.search(ev.active);
  await page.getByRole('button', { name: 'Reset' }).click();
  await p.waitReady();
  await expect(p.field('Event Name')).toHaveValue('');
  await expect(p.selectedText('Status')).toHaveText('-- Select --');
  await expect(p.records()).toHaveText(total);
});

test('[Claim-Events-17] Sort by Event Name descending', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openList();
  await p.sort('Event Name', 'Descending');
  const names = await p.names();
  const expected = [...names].sort((a, b) => (a.toLowerCase() < b.toLowerCase() ? 1 : a.toLowerCase() > b.toLowerCase() ? -1 : 0));
  expect(names).toEqual(expected);
});

test('[Claim-Events-18] Edit event - name validation', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openList();
  await p.edit(ev.active);
  await expect(p.field('Event Name')).toHaveValue(ev.active);
  await p.fill({ name: 'Medical Reimbursement' });
  await expect(p.error('Event Name')).toHaveText('Already exists');
  await p.fill({ name: '' });
  await expect(p.error('Event Name')).toHaveText('Required');
});

test('[Claim-Events-19] Edit event name and description', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  const newName = unique('G09 Business Trip');
  await p.openList();
  await p.edit(ev.active);
  const oldName = ev.active;
  await p.fill({ name: newName, description: 'Updated by Group09' });
  await p.saveAndBackToList();
  p.registry.push(newName);
  ev.active = newName;
  const names = await p.names();
  expect(names).toContain(newName);
  expect(names).not.toContain(oldName);
});

test('[Claim-Events-20] Edit event from Active to Inactive', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  const name = unique('G09 Toggle');
  await p.create(name);
  await p.edit(name);
  await p.fill({ active: false });
  await p.saveAndBackToList();
  expect((await p.rows()).some(r => r.startsWith(name) && r.endsWith('Inactive'))).toBeTruthy();
});

test('[Claim-Events-21] Delete event - select No, Cancel', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  await p.openList();
  const text = await p.remove(ev.inactive, false);
  expect(text).toContain('Are you Sure?');
  expect(text).toContain('permanently deleted');
  expect(await p.names()).toContain(ev.inactive);
});

test('[Claim-Events-22] Delete event - select Yes, Delete', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  const name = unique('G09 Delete');
  await p.create(name);
  await p.remove(name, true);
  await expect(p.toast()).toContainText('Successfully Deleted');
  await expect(p.row(name)).toHaveCount(0);
});

test('[Claim-Events-23] Delete multiple events at once', async ({ page }) => {
  const p = new ConfigListPage(page, 'events');
  const names = [unique('G09 Bulk A'), unique('G09 Bulk B')];
  for (const n of names) await p.create(n);
  for (const n of names) await p.row(n).locator('.oxd-checkbox-input').click();
  await expect(page.getByText('(2) Records Selected')).toBeVisible();
  await page.getByRole('button', { name: 'Delete Selected' }).click();
  await page.locator('.oxd-dialog-sheet').getByRole('button', { name: 'Yes, Delete' }).click();
  await expect(p.toast()).toContainText('Successfully Deleted');
  for (const n of names) await expect(p.row(n)).toHaveCount(0);
});

