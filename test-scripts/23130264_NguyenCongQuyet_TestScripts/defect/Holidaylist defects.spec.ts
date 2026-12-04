import { test, expect } from '../screenshot-fixtures';
import type { Page, TestInfo } from '@playwright/test';

const BASE: string = 'https://opensource-demo.orangehrmlive.com/web/index.php';
const PREFIX: string = 'QA_HL_';

const login = async (page: Page): Promise<void> => {

    await page.goto(`${BASE}/auth/login`);

    await page.locator('input[name="username"]').fill('Admin');
    await page.locator('input[name="password"]').fill('admin123');

    await page.locator('button[type="submit"]').click();

    await page.waitForURL(/dashboard/, { timeout: 30000 });

};

const openHolidayList = async (page: Page): Promise<void> => {

    await page.goto(`${BASE}/leave/viewHolidayList`);

    await expect(page).toHaveURL(/leave\/viewHolidayList/);

    await expect(
        page.getByRole('button', { name: 'Search', exact: true })
    ).toBeVisible({ timeout: 15000 });

};

// Nhóm input theo nhãn (khớp chính xác)
const getGroup = (page: Page, label: string) => {

    return page.locator('.oxd-input-group')
        .filter({ has: page.locator('label', { hasText: new RegExp(`^${label}$`) }) });

};

const getInput = (page: Page, label: string) => getGroup(page, label).locator('input.oxd-input');

// Ghép ngày theo placeholder của ô ngày (yyyy-mm-dd, yyyy-dd-mm ...)
const fmt = async (
    page: Page,
    label: string,
    yyyy: string | number,
    mm: number,
    dd: number
): Promise<string> => {

    const ph = (await getInput(page, label).getAttribute('placeholder')) || 'yyyy-mm-dd';

    return ph
        .replace('yyyy', String(yyyy).padStart(4, '0'))
        .replace('mm', String(mm).padStart(2, '0'))
        .replace('dd', String(dd).padStart(2, '0'));

};

// Ngày (hôm nay + offset) theo placeholder
const fmtOffset = async (page: Page, label: string, offset: number): Promise<string> => {

    const d = new Date();
    d.setDate(d.getDate() + offset);

    return fmt(page, label, d.getFullYear(), d.getMonth() + 1, d.getDate());

};

// Nhập ngày rồi click ra ngoài để đóng lịch
const fillDate = async (page: Page, label: string, value: string): Promise<void> => {

    await getInput(page, label).fill(value);

    await page.locator('.orangehrm-main-title, .oxd-text--h6').first().click();

};

// Offset tới ngày làm việc (T2–T6) kể từ minOffset
const weekdayOffset = (minOffset: number): number => {

    const d = new Date();
    d.setDate(d.getDate() + minOffset);

    while (d.getDay() === 0 || d.getDay() === 6) {
        d.setDate(d.getDate() + 1);
        minOffset++;
    }

    return minOffset;

};

const uniqueName = (tag: string): string => `${PREFIX}${Date.now()}_${tag}`;

// Mở form Add Holiday
const openAddForm = async (page: Page): Promise<void> => {

    await openHolidayList(page);

    await page.getByRole('button', { name: 'Add', exact: true }).click();

    await expect(page).toHaveURL(/leave\/saveHoliday/, { timeout: 15000 });

    await expect(getGroup(page, 'Name')).toBeVisible({ timeout: 15000 });

};

const clickSave = async (page: Page): Promise<void> => {

    await page.getByRole('button', { name: 'Save', exact: true }).click();

};

// Tạo holiday (name + ngày dạng chuỗi theo placeholder). Trả về true nếu có toast thành công
const addHoliday = async (
    page: Page,
    name: string,
    dateValue: string,
    repeatsAnnually: boolean = false
): Promise<boolean> => {

    await openAddForm(page);

    await getInput(page, 'Name').fill(name);

    await fillDate(page, 'Date', dateValue);

    if (repeatsAnnually) {
        await getGroup(page, 'Repeats Annually').locator('.oxd-checkbox-input').click();
    }

    await clickSave(page);

    return page.locator('.oxd-toast--success').isVisible({ timeout: 8000 }).catch(() => false);

};

// Lọc danh sách theo khoảng ngày
const searchRange = async (page: Page, from: string, to: string): Promise<void> => {

    await openHolidayList(page);

    await fillDate(page, 'From', from);
    await fillDate(page, 'To', to);

    await page.getByRole('button', { name: 'Search', exact: true }).click();

    await page.waitForTimeout(1500);

};

// Đọc số "Records Found"
const readRecordCount = async (page: Page): Promise<number> => {

    const t = await page.getByText(/Records? Found/).first().innerText().catch(() => '');
    const m = t.match(/\((\d+)\)/);

    return m ? parseInt(m[1], 10) : 0;

};

// Dọn dẹp: xóa mọi holiday có tên bắt đầu bằng PREFIX
const cleanupHolidays = async (page: Page, y1?: number, y2?: number): Promise<void> => {

    try {

        await page.goto(`${BASE}/leave/viewHolidayList`);

        if (/auth\/login/.test(page.url())) {
            await login(page);
            await page.goto(`${BASE}/leave/viewHolidayList`);
        }

        await expect(page.getByRole('button', { name: 'Search', exact: true })).toBeVisible({ timeout: 15000 });

        const y = new Date().getFullYear();

        await fillDate(page, 'From', await fmt(page, 'From', y1 ?? y - 1, 1, 1));
        await fillDate(page, 'To', await fmt(page, 'To', y2 ?? y + 2, 12, 31));

        await page.getByRole('button', { name: 'Search', exact: true }).click();
        await page.waitForTimeout(2000);

        const rows = page.locator('.oxd-table-card', { hasText: PREFIX });
        const n = await rows.count();

        if (n === 0) return;

        for (let i = 0; i < n; i++) {
            await rows.nth(i).locator('.oxd-checkbox-input').click();
        }

        await page.getByRole('button', { name: /Delete Selected/ }).click();
        await page.getByRole('button', { name: /Yes, Delete/ }).click();

        await page.waitForTimeout(2000);

    } catch (e) {
        console.log('Dọn dẹp holiday thất bại, hãy xóa thủ công các holiday bắt đầu bằng', PREFIX, e);
    }

};
import fs from 'fs';
import path from 'path';

const waitForScreenshotReady = async (page: Page): Promise<void> => {
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator('.oxd-loading-spinner')).toHaveCount(0, { timeout: 15000 });
};

// Chụp màn hình tại thời điểm hiện tại, gắn vào report (dùng làm Evidence)
const attachEvidence = async (page: Page, testInfo: TestInfo, name: string): Promise<void> => {
    if (page.isClosed()) return;
    await waitForScreenshotReady(page);

    const screenshotDir = path.join(
        process.cwd(),
        'screenshots',
        'NguyenCongQuyet23130264',
        'defectconfigure'
    );
    fs.mkdirSync(screenshotDir, { recursive: true });

    const fileName = `${name.replace(/[^a-zA-Z0-9-_]/g, '_')}.png`;
    const filePath = path.join(screenshotDir, fileName);
    const screenshot = await page.screenshot({
        fullPage: true,
        animations: 'disabled'
    });

    fs.writeFileSync(filePath, screenshot);
    await testInfo.attach(name, {
        body: screenshot,
        contentType: 'image/png'
    });

};

// Chụp màn hình kết quả cuối mỗi test (gọi trong afterEach nên chạy cả khi test PASS / FAIL / SKIP)
const attachResult = async (page: Page, testInfo: TestInfo): Promise<void> => {
    await attachEvidence(page, testInfo, `RESULT - ${testInfo.title} [${testInfo.status}]`);


    const escapeHtml = (s: string): string =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');


    /* =====================================================================
     *  DEFECT TESTS
     *  Test FAIL => Defect tồn tại (screenshot trong report = Evidence)
     *  Test PASS => hệ thống đúng => bỏ defect đó khỏi danh sách
     *
     *  Holiday List là dữ liệu DÙNG CHUNG trên demo: mọi holiday do test tạo
     *  đều có tiền tố "QA_HL_" và được xóa trong afterEach.
     *
     *  SCREENSHOT: mọi test đều có ảnh dù PASS hay FAIL
     *    - Ảnh "HLxx-..."  : chụp trong test, ngay trước các lệnh expect
     *    - Ảnh "RESULT..." : chụp trong afterEach, trạng thái cuối cùng của test
     * ===================================================================== */

    test.describe('Holiday List - Defect Hunting', () => {

        test.beforeEach(async ({ page }) => {

            await login(page);

            await openHolidayList(page);

        });

        test.afterEach(async ({ page }, testInfo) => {

            // Chụp màn hình kết quả cuối mỗi test (chạy cả khi test pass / fail / skip)
            // PHẢI đặt trước cleanupHolidays vì cleanup sẽ chuyển trang

            try {
                await attachResult(page, testInfo);
            } finally {
                await cleanupHolidays(page);
            }
        });

        // HL03 - Business Logic: Tạo 2 holiday trùng tên + trùng ngày
        test('HL03 - Duplicate holiday (same name and date)', async ({ page }, testInfo) => {

            const name = uniqueName('DUP');
            const offset = 30 + Math.floor(Math.random() * 100);

            await openAddForm(page);
            const date = await fmtOffset(page, 'Date', offset);

            const first = await addHoliday(page, name, date);
            const second = await addHoliday(page, name, date);

            await openHolidayList(page);
            await searchRange(
                page,
                await fmtOffset(page, 'From', offset),
                await fmtOffset(page, 'To', offset)
            );

            const count = await page.locator('.oxd-table-card', { hasText: name }).count();

            await attachEvidence(page, testInfo, `HL03-duplicates-${count}`);

            test.skip(!first, 'Không tạo được holiday đầu tiên');

            // Kỳ vọng: lần 2 bị từ chối, chỉ có 1 bản ghi
            expect(second).toBeFalsy();
            expect(count).toBe(1);

        });

        // HL09 - State Management: Sau khi xóa, danh sách / số bản ghi không đồng bộ
        test('HL09 - Record count / list inconsistent after delete', async ({ page }, testInfo) => {

            const name = uniqueName('DEL');
            const offset = 160 + Math.floor(Math.random() * 100);

            await openAddForm(page);
            const date = await fmtOffset(page, 'Date', offset);

            const ok = await addHoliday(page, name, date);

            // Chụp trước test.skip để test bị skip vẫn có ảnh
            await attachEvidence(page, testInfo, `HL09-after-create-ok-${ok}`);

            test.skip(!ok, 'Không tạo được holiday');

            const from = await fmtOffset(page, 'From', offset);
            const to = await fmtOffset(page, 'To', offset);

            await searchRange(page, from, to);

            const before = await readRecordCount(page);

            const row = page.locator('.oxd-table-card', { hasText: name });
            await row.locator('.oxd-checkbox-input').click();

            await page.getByRole('button', { name: /Delete Selected/ }).click();
            await page.getByRole('button', { name: /Yes, Delete/ }).click();

            await page.waitForTimeout(2500);

            const afterUi = await readRecordCount(page);
            const rowStill = await page.locator('.oxd-table-card', { hasText: name }).count();

            // Chụp màn hình ngay sau khi xóa (trước khi reload)
            await attachEvidence(page, testInfo, `HL09-after-delete-ui-${afterUi}`);

            await page.reload();
            await searchRange(page, from, to);

            const afterReload = await page.locator('.oxd-table-card', { hasText: name }).count();

            await attachEvidence(page, testInfo, `HL09-before-${before}-after-${afterUi}`);

            expect(rowStill).toBe(0);
            expect(afterUi).toBe(before - 1);
            expect(afterReload).toBe(0);

        });

        // HL12 - Integration: Vẫn xin nghỉ được vào ngày đã là holiday
        test('HL12 - Apply leave on a holiday date', async ({ page }, testInfo) => {

            const name = uniqueName('LEAVE');
            const offset = weekdayOffset(5 + Math.floor(Math.random() * 15));

            await openAddForm(page);
            const date = await fmtOffset(page, 'Date', offset);

            const ok = await addHoliday(page, name, date);

            // Chụp trước test.skip để test bị skip vẫn có ảnh
            await attachEvidence(page, testInfo, `HL12-after-create-ok-${ok}`);

            test.skip(!ok, 'Không tạo được holiday');

            await page.goto(`${BASE}/leave/applyLeave`);

            await expect(page.getByRole('heading', { name: 'Apply Leave' })).toBeVisible({ timeout: 15000 });

            // Chọn Leave Type đầu tiên
            await page.locator('.oxd-select-text').first().click();
            const options = page.locator('.oxd-select-option:visible');
            await expect(options.first()).toBeVisible();

            // Chụp danh sách Leave Type trước test.skip
            await attachEvidence(page, testInfo, 'HL12-leave-type-options');

            test.skip((await options.count()) < 2, 'Admin chưa có Leave Type');

            await options.nth(1).click();

            await fillDate(page, 'From Date', await fmtOffset(page, 'From Date', offset));
            await fillDate(page, 'To Date', await fmtOffset(page, 'To Date', offset));

            await page.getByRole('button', { name: 'Apply', exact: true }).click();
            await page.waitForTimeout(3000);

            await attachEvidence(page, testInfo, 'HL12-apply-on-holiday');

            // Kỳ vọng: báo "No Working Days Selected", KHÔNG thành công
            // (Nếu thành công, hãy hủy đơn nghỉ này thủ công trong Leave > My Leave)
            await expect(page.locator('.oxd-toast--success')).toHaveCount(0);

        });
    });