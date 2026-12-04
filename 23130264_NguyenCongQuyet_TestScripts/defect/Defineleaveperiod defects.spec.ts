import { test, expect, Page, TestInfo } from '@playwright/test';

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

const attachEvidence = async (
    page: Page,
    testInfo: TestInfo,
    name: string
): Promise<void> => {

    await page.screenshot({
        path: `screenshots/${name}.png`,
        fullPage: true
    });

    await testInfo.attach(name, {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png'
    });
};

import fs from 'fs';
import path from 'path';
const attachResult = async (
    page: Page,
    testInfo: TestInfo
): Promise<void> => {

    try {
        if (page.isClosed()) return;

        // Tạo thư mục screenshots nếu chưa tồn tại
        const screenshotDir = path.join(process.cwd(), 'screenshots');

        fs.mkdirSync(screenshotDir, { recursive: true });

        // Tên ảnh theo Test Case và trạng thái
        const fileName =
            `${testInfo.title.replace(/[^a-zA-Z0-9-_]/g, '_')}` +
            `-${testInfo.status}.png`;

        const filePath = path.join(screenshotDir, fileName);

        // Chụp toàn bộ trang
        await page.screenshot({
            path: filePath,
            fullPage: true
        });

        // Đính kèm ảnh vào Playwright Report
        await testInfo.attach(`RESULT - ${testInfo.title}`, {
            path: filePath,
            contentType: 'image/png'
        });

    } catch (e) {
        console.log('Không chụp được màn hình kết quả:', e);
    }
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

        // Chụp ảnh tất cả LP sau khi hoàn thành
        await attachResult(page, testInfo);

        // Khôi phục cấu hình ban đầu
        try {
            if (original.month.startsWith('--') || original.day.startsWith('--')) return;

            await openLeavePeriod(page);

            const m = await getSelected(page, 'Start Month');
            const d = await getSelected(page, 'Start Date');

            if (m !== original.month || d !== original.day) {
                await chooseOption(page, 'Start Month', original.month);
                await chooseOption(page, 'Start Date', parseInt(original.day, 10));
                await clickSave(page);
                await page.waitForTimeout(2000);
            }

        } catch (e) {
            console.log('Không khôi phục được Leave Period ban đầu:', e);
        }

    });

    // LP01 - Boundary: Tháng 2 cho phép chọn ngày > 29
    test('LP01 - February allows Start Date greater than 29', async ({ page }, testInfo) => {

        await chooseOption(page, 'Start Month', 'February');

        const days = (await getOptions(page, 'Start Date')).map(t => parseInt(t, 10));

        await attachEvidence(page, testInfo, `LP01-feb-days-max-${Math.max(...days)}`);

        expect(Math.max(...days)).toBeLessThanOrEqual(29);


    });

    // LP02 - Boundary: Tháng 30 ngày không cho phép chọn ngày 31
    test('LP02 - 30-day months do not allow Start Date 31', async ({ page }, testInfo) => {

        const bad: string[] = [];

        for (const m of [4, 6, 9, 11]) {

            await chooseOption(page, 'Start Month', MONTHS[m - 1]);

            const days = (await getOptions(page, 'Start Date')).map(t => parseInt(t, 10));

            if (days.includes(31)) bad.push(MONTHS[m - 1]);

        }

        //await attachEvidence(page, testInfo, `LP02-bad-${bad.join('_') || 'none'}`);

        expect(bad, `Các tháng cho chọn ngày 31: ${bad.join(', ')}`).toEqual([]);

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

    // LP04 - Input Validation: Save khi Start Month = "-- Select --"
    test('LP04 - Save with empty Start Month', async ({ page }, testInfo) => {

        await chooseEmpty(page, 'Start Month');

        await clickSave(page);
        await page.waitForTimeout(2500);

        await attachEvidence(page, testInfo, 'LP04-empty-month');

        await expect(page.locator('.oxd-toast--success')).toHaveCount(0);

        await expect(
            page.locator('.oxd-input-field-error-message').first()
        ).toBeVisible();

    });

    // LP05 - Input Validation: Save khi có Start Month nhưng Start Date = "-- Select --"
    test('LP05 - Save with empty Start Date', async ({ page }, testInfo) => {

        await chooseOption(page, 'Start Month', 'May');
        await chooseEmpty(page, 'Start Date');

        await clickSave(page);
        await page.waitForTimeout(2500);

        await attachEvidence(page, testInfo, 'LP05-empty-date');

        await expect(page.locator('.oxd-toast--success')).toHaveCount(0);

        await expect(
            page.locator('.oxd-input-field-error-message').first()
        ).toBeVisible();

    });

    // LP06 - State Management: Đổi tháng 31 ngày -> Feb, Start Date = 31 vẫn được giữ
    test('LP06 - Stale Start Date change after changing month', async ({ page }, testInfo) => {

        await setPeriod(page, 1, 31);

        await chooseOption(page, 'Start Month', 'February');

        const date = await getSelected(page, 'Start Date');

        await attachEvidence(page, testInfo, `LP06-date-after-month-change-${date}`);

        // Kỳ vọng: Start Date được reset hoặc <= 29
        if (!date.startsWith('--')) {
            expect(parseInt(date, 10)).toBeLessThanOrEqual(29);
        }

    });

    // LP07 - Business Logic: Tổ hợp ngày không hợp lệ (Feb 31) vẫn lưu thành công
    test('LP07 - Save invalid combination Feb 31', async ({ page }, testInfo) => {

        await chooseOption(page, 'Start Month', 'January');
        await chooseOption(page, 'Start Date', 31);
        await chooseOption(page, 'Start Month', 'February');

        await clickSave(page);
        await page.waitForTimeout(2500);

        await attachEvidence(page, testInfo, 'LP07-save-feb-31');

        const msg = await page.locator('.oxd-toast').first().innerText().catch(() => '');

        // Kỳ vọng: không thể lưu thành công khi Start Date không hợp lệ
        const savedDate = await getSelected(page, 'Start Date');
        const invalid = !savedDate.startsWith('--') && parseInt(savedDate, 10) > 29;

        expect(invalid && /success/i.test(msg)).toBeFalsy();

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

    // LP09 - Business Logic: "Current Leave Period" không chứa ngày hôm nay
    test('LP09 - Current Leave Period does not contain today', async ({ page }, testInfo) => {

        // Chọn Start = ngày mai (theo tháng/ngày) để buộc kỳ hiện tại bắt đầu từ năm trước
        const t = new Date();
        t.setDate(t.getDate() + 1);

        const month = t.getMonth() + 1;
        const day = t.getDate();

        await setPeriod(page, month, day);
        await clickSave(page);
        await expect(page.locator('.oxd-toast--success')).toBeVisible({ timeout: 10000 });

        await page.reload();
        await expect(getSelect(page, 'Start Month')).toBeVisible({ timeout: 15000 });

        const text = await getValueByLabel(page, 'Current Leave Period');
        const tokens = dateTokens(text);

        await attachEvidence(page, testInfo, 'LP09-current-period');

        expect(tokens.length, `Không đọc được Current Leave Period: "${text}"`).toBeGreaterThanOrEqual(2);

        const start = tokenToDate(tokens[0], month, day)!;
        const end = tokenToDate(tokens[1], month, day)!;

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);

        expect(start.getTime()).toBeLessThanOrEqual(today.getTime());
        expect(end.getTime()).toBeGreaterThanOrEqual(today.getTime());

    });

    // LP10 - Integration: My Leave List không dùng Leave Period vừa cấu hình
    test('LP10 - My Leave default range differs from Leave Period', async ({ page }, testInfo) => {

        await setPeriod(page, 7, 1);

        await clickSave(page);
        await expect(page.locator('.oxd-toast--success')).toBeVisible({ timeout: 10000 });

        await page.reload();
        await expect(getSelect(page, 'Start Month')).toBeVisible({ timeout: 15000 });

        const periodText = await getValueByLabel(page, 'Current Leave Period');
        const tokens = dateTokens(periodText);

        await page.goto(`${BASE}/leave/viewMyLeaveList`);

        const fromInput = page.locator('.oxd-input-group')
            .filter({ has: page.locator('label', { hasText: 'From Date' }) })
            .locator('input').first();

        await expect(fromInput).toBeVisible({ timeout: 15000 });

        const fromValue = await fromInput.inputValue();

        await attachEvidence(page, testInfo, `LP10-period-${tokens[0]}-myleave-${fromValue}`);

        expect(tokens.length).toBeGreaterThanOrEqual(2);
        expect(fromValue.replace(/\D/g, '')).toBe(tokens[0].replace(/\D/g, ''));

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

    // LP13 - Session: Back sau khi Logout vẫn xem được trang Leave Period
    test('LP13 - Back button after logout', async ({ page }, testInfo) => {

        await page.locator('.oxd-userdropdown-tab').click();
        await page.getByRole('menuitem', { name: 'Logout' }).click();
        await page.waitForURL(/auth\/login/, { timeout: 15000 });

        await page.goBack();
        await page.waitForTimeout(3000);

        await attachEvidence(page, testInfo, 'LP13-back-after-logout');

        await expect(page).toHaveURL(/auth\/login/);

    });

    // LP14 - Security: Truy cập trang và API cấu hình khi chưa đăng nhập
    test('LP14 - Unauthenticated access to Leave Period', async ({ playwright }, testInfo) => {

        const anon = await playwright.request.newContext();

        const api = await anon.get(`${BASE}/api/v2/leave/leave-periods`, { maxRedirects: 0 });

        await testInfo.attach('LP14-api-status-body', {
            body: `Status: ${api.status()}\n${(await api.text()).slice(0, 500)}`,
            contentType: 'text/plain'
        });

        // Kỳ vọng: 401 / 403 / 302, KHÔNG trả dữ liệu 200
        expect([401, 403, 302]).toContain(api.status());

        await anon.dispose();

    });

});