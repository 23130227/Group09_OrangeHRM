import { test, expect } from '../screenshot-fixtures';
import type { Page, TestInfo } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const BASE: string = 'https://opensource-demo.orangehrmlive.com/web/index.php';

const MONTHS: string[] = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

/*




Tam đắc nhất lấy cái này báo cáo





*/
// Đăng nhập và mở trang Define Leave Period
const loginAndOpenLeavePeriod = async (page: Page): Promise<void> => {

    await page.goto(`${BASE}/auth/login`);

    await page.locator('input[name="username"]').fill('Admin');
    await page.locator('input[name="password"]').fill('admin123');

    await page.locator('button[type="submit"]').click();

    await page.waitForURL(/dashboard/, { timeout: 30000 });

    await openLeavePeriod(page);

};

const openLeavePeriod = async (page: Page): Promise<void> => {

    await page.goto(`${BASE}/leave/defineLeavePeriod`);

    await expect(page).toHaveURL(/leave\/defineLeavePeriod/);

    await expect(
        page.locator('.oxd-input-group', { hasText: 'Start Month' }).first()
    ).toBeVisible({ timeout: 15000 });

};

const getGroup = (page: Page, label: string) => {

    return page.locator('.oxd-input-group')
        .filter({ has: page.locator('label', { hasText: label }) });

};

// Ô select theo nhãn (Start Month / Start Date)
const getSelect = (page: Page, label: string) => {

    return getGroup(page, label).locator('.oxd-select-text').first();

};

// Giá trị đang chọn của select
const getSelected = async (page: Page, label: string): Promise<string> => {

    return (await getSelect(page, label)
        .locator('.oxd-select-text-input').innerText()).trim();

};

// Mở dropdown và trả về danh sách option (bỏ "-- Select --")
const getOptions = async (page: Page, label: string): Promise<string[]> => {

    await getSelect(page, label).click();

    const options = page.locator('.oxd-select-dropdown .oxd-select-option');

    await expect(options.first()).toBeVisible();

    const all = (await options.allInnerTexts()).map(t => t.trim());

    await page.keyboard.press('Escape');

    return all.filter(t => !t.startsWith('--'));

};

// Chọn option theo text (tháng) hoặc theo số (ngày)
const chooseOption = async (
    page: Page,
    label: string,
    value: string | number
): Promise<boolean> => {

    await getSelect(page, label).click();

    const options = page.locator('.oxd-select-dropdown .oxd-select-option');

    await expect(options.first()).toBeVisible();

    const texts = (await options.allInnerTexts()).map(t => t.trim());

    const idx = texts.findIndex(t =>
        typeof value === 'number'
            ? parseInt(t, 10) === value
            : t === value
    );

    if (idx < 0) {
        await page.keyboard.press('Escape');
        return false;
    }

    await options.nth(idx).click();

    return true;

};

// Chọn lại "-- Select --"
const chooseEmpty = async (page: Page, label: string): Promise<void> => {

    await getSelect(page, label).click();
    await page.locator('.oxd-select-dropdown .oxd-select-option').first().click();

};

// Lấy giá trị hiển thị (read-only) theo nhãn, ví dụ End Date / Current Leave Period
const getValueByLabel = async (page: Page, label: string): Promise<string> => {

    const group = page.locator('.oxd-input-group', { hasText: label });

    let text = '';

    if (await group.count() > 0) {
        text = await group.last().innerText();
    } else {
        text = await page.getByText(label).first().locator('xpath=..').innerText();
    }

    return text.replace(label, '').replace(/\s+/g, ' ').trim();

};

const clickSave = async (page: Page): Promise<void> => {

    await page.getByRole('button', { name: 'Save', exact: true }).click();

};

// Đặt Start Month / Start Date
const setPeriod = async (page: Page, month: number, day: number): Promise<boolean> => {

    const m = await chooseOption(page, 'Start Month', MONTHS[month - 1]);
    const d = await chooseOption(page, 'Start Date', day);

    return m && d;

};

// Parse End Date hiển thị -> { month, day }
const parseEnd = (text: string): { month: number; day: number } | null => {

    const mi = MONTHS.findIndex(m => text.toLowerCase().includes(m.toLowerCase()));
    const dm = text.match(/\b(\d{1,2})\b/);

    if (mi < 0 || !dm) return null;

    return { month: mi + 1, day: parseInt(dm[1], 10) };

};

// End Date mong đợi = ngày liền trước ngày bắt đầu của năm kế tiếp
const expectedEnd = (month: number, day: number): { month: number; day: number } => {

    const d = new Date(2025, month - 1, day - 1);

    return { month: d.getMonth() + 1, day: d.getDate() };

};

// Tách các ngày dạng số trong chuỗi "Current Leave Period"
const dateTokens = (text: string): string[] => {

    return text.match(/\d{1,4}[-\/.]\d{1,2}[-\/.]\d{1,4}/g) || [];

};

// Chuyển token ngày -> Date, dùng Start Month/Date đã biết để suy ra thứ tự mm-dd hay dd-mm
const tokenToDate = (token: string, month: number, day: number): Date | null => {

    const n = token.split(/[-\/.]/).map(x => parseInt(x, 10));
    const yi = n.findIndex(x => x > 31);

    if (yi < 0) return null;

    const rest = n.filter((_, i) => i !== yi);

    if (rest[0] === month && rest[1] === day) return new Date(n[yi], month - 1, day);
    if (rest[0] === day && rest[1] === month) return new Date(n[yi], month - 1, day);

    // ngày kết thúc: không so khớp Start -> thử cả hai thứ tự
    if (rest[0] <= 12) return new Date(n[yi], rest[0] - 1, rest[1]);
    return new Date(n[yi], rest[1] - 1, rest[0]);

};

const waitForScreenshotReady = async (page: Page): Promise<void> => {
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator('.oxd-loading-spinner')).toHaveCount(0, { timeout: 15000 });
};

const attachEvidence = async (
    page: Page,
    testInfo: TestInfo,
    name: string
): Promise<void> => {

    await waitForScreenshotReady(page);
    const screenshotDir = path.join(
        process.cwd(),
        'screenshots',
        'NguyenCongQuyet23130264',
        'defectconfigure'
    );
    fs.mkdirSync(screenshotDir, { recursive: true });

    const screenshot = await page.screenshot({
        fullPage: true,
        animations: 'disabled'
    });
    const fileName = `${name.replace(/[^a-zA-Z0-9-_]/g, '_')}.png`;
    fs.writeFileSync(path.join(screenshotDir, fileName), screenshot);

    await testInfo.attach(name, {
        body: screenshot,
        contentType: 'image/png'
    });
};

const attachResult = async (
    page: Page,
    testInfo: TestInfo
): Promise<void> => {

    if (page.isClosed()) return;
    await attachEvidence(page, testInfo, `RESULT - ${testInfo.title} [${testInfo.status}]`);
};


/* =====================================================================
 *  DEFECT TESTS
 *  Test FAIL  => Defect tồn tại (lấy screenshot trong report làm Evidence)
 *  Test PASS  => hệ thống đúng => bỏ defect đó khỏi danh sách
 *
 *  LƯU Ý: Leave Period là cấu hình DÙNG CHUNG. afterEach sẽ khôi phục
 *  giá trị ban đầu để không ảnh hưởng người dùng khác.
 * ===================================================================== */

test.describe('Define Leave Period - Defect Hunting', () => {

    let original: { month: string; day: string } = { month: '', day: '' };

    test.beforeEach(async ({ page }) => {

        await loginAndOpenLeavePeriod(page);

        original = {
            month: await getSelected(page, 'Start Month'),
            day: await getSelected(page, 'Start Date')
        };

    });

    test.afterEach(async ({ page }, testInfo) => {

        try {
            await attachResult(page, testInfo);
        } finally {
            try {
                if (!original.month.startsWith('--') && !original.day.startsWith('--')) {
                    await openLeavePeriod(page);

                    const m = await getSelected(page, 'Start Month');
                    const d = await getSelected(page, 'Start Date');

                    if (m !== original.month || d !== original.day) {
                        await chooseOption(page, 'Start Month', original.month);
                        await chooseOption(page, 'Start Date', parseInt(original.day, 10));
                        await clickSave(page);
                        await page.waitForTimeout(2000);
                    }
                }

            } catch (e) {
                console.log('Không khôi phục được Leave Period ban đầu:', e);
            }
        }

    });

    // LP03 - Business Logic: End Date tính sai với nhiều giá trị Start
    test('LP03 - End Date calculated incorrectly', async ({ page }, testInfo) => {

        const combos: Array<[number, number]> = [[1, 1], [3, 1], [7, 15], [12, 31], [2, 29], [2, 28]];
        const errors: string[] = [];

        for (const [m, d] of combos) {

            const ok = await setPeriod(page, m, d);

            if (!ok) { errors.push(`${m}/${d}: không chọn được`); continue; }

            const endText = await getValueByLabel(page, 'End Date');
            const actual = parseEnd(endText);
            const exp = expectedEnd(m, d);

            if (!actual || actual.month !== exp.month || actual.day !== exp.day) {
                errors.push(`Start ${m}/${d} -> End hiển thị "${endText}", mong đợi ${exp.month}/${exp.day}`);
            }

        }

        //await attachEvidence(page, testInfo, 'LP03-end-date');

        expect(errors, errors.join('\n')).toEqual([]);

    });

    // LP08 - State Management: Giá trị sau Save + Reload không khớp
    test('LP08 - Saved values not persisted after reload', async ({ page }, testInfo) => {

        await setPeriod(page, 3, 15);

        await clickSave(page);
        await expect(page.locator('.oxd-toast--success')).toBeVisible({ timeout: 10000 });

        await page.reload();
        await expect(getSelect(page, 'Start Month')).toBeVisible({ timeout: 15000 });

        const m = await getSelected(page, 'Start Month');
        const d = await getSelected(page, 'Start Date');

        await attachEvidence(page, testInfo, `LP08-after-reload-${m}-${d}`);

        expect(m).toBe('March');
        expect(parseInt(d, 10)).toBe(15);

    });



    // LP12 - Session: Logout ở tab B rồi Save ở tab A
    test('LP12 - Save after logout in another tab', async ({ page, context }, testInfo) => {

        await setPeriod(page, 5, 1);

        const tabB = await context.newPage();
        await tabB.goto(`${BASE}/dashboard/index`);
        await tabB.locator('.oxd-userdropdown-tab').click();
        await tabB.getByRole('menuitem', { name: 'Logout' }).click();
        await tabB.waitForURL(/auth\/login/, { timeout: 15000 });

        await clickSave(page);
        await page.waitForTimeout(4000);

        await attachEvidence(page, testInfo, 'LP12-tabA-after-logout');

        await expect(page.locator('.oxd-toast--success')).toHaveCount(0);
        await expect(page).toHaveURL(/auth\/login/, { timeout: 10000 });

    });


});