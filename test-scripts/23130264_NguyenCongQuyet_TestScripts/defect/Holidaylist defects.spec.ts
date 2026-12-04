import { test, expect, Page, TestInfo } from '@playwright/test';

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

// Chụp màn hình tại thời điểm hiện tại, gắn vào report (dùng làm Evidence)
const attachEvidence = async (page: Page, testInfo: TestInfo, name: string): Promise<void> => {

    try {
        if (page.isClosed()) return;

        // Tạo thư mục screenshots nếu chưa tồn tại
        const screenshotDir = path.join(process.cwd(), 'screenshots/screenshots2');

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
        console.log(`Không chụp được màn hình "${name}":`, e);
    }

};

// Chụp màn hình kết quả cuối mỗi test (gọi trong afterEach nên chạy cả khi test PASS / FAIL / SKIP)
const attachResult = async (page: Page, testInfo: TestInfo): Promise<void> => {

    await attachEvidence(page, testInfo, `RESULT - ${testInfo.title} [${testInfo.status}]`);

};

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
        await attachResult(page, testInfo);

        await cleanupHolidays(page);

    });

    // HL01 - Boundary: Name vượt 200 ký tự
    test('HL01 - Holiday name exceeds 200 characters', async ({ page }, testInfo) => {

        await openAddForm(page);

        // Tổng 201 ký tự, vẫn có tiền tố để dọn dẹp nếu bị lưu
        await getInput(page, 'Name').fill(PREFIX + 'A'.repeat(201 - PREFIX.length));
        await fillDate(page, 'Date', await fmtOffset(page, 'Date', 3));

        await clickSave(page);
        await page.waitForTimeout(2500);

        await attachEvidence(page, testInfo, 'HL01-name-201');

        await expect(page.locator('.oxd-toast--success')).toHaveCount(0);

        await expect(
            page.locator('.oxd-input-field-error-message').first()
        ).toBeVisible();

    });

    // HL02 - Input Validation: Name chỉ gồm khoảng trắng
    test('HL02 - Holiday name with spaces only', async ({ page }, testInfo) => {

        await openAddForm(page);

        const offset = 400 + Math.floor(Math.random() * 300);
        const dateValue = await fmtOffset(page, 'Date', offset);

        await getInput(page, 'Name').fill('     ');
        await fillDate(page, 'Date', dateValue);

        await clickSave(page);
        await page.waitForTimeout(2500);

        const saved = await page.locator('.oxd-toast--success').isVisible().catch(() => false);

        // Chụp TRƯỚC khi dọn dẹp để ảnh còn đúng màn hình kết quả sau khi Save
        await attachEvidence(page, testInfo, `HL02-name-spaces-saved-${saved}`);

        // Nếu bị lưu thì dọn dẹp bản ghi tên trống tại ngày này
        if (saved) {
            await searchRange(
                page,
                await fmtOffset(page, 'From', offset),
                await fmtOffset(page, 'To', offset)
            );

            await attachEvidence(page, testInfo, 'HL02-record-with-empty-name');

            const rows = page.locator('.oxd-table-card');
            const n = await rows.count();
            for (let i = 0; i < n; i++) await rows.nth(i).locator('.oxd-checkbox-input').click();
            if (n > 0) {
                await page.getByRole('button', { name: /Delete Selected/ }).click();
                await page.getByRole('button', { name: /Yes, Delete/ }).click();
                await page.waitForTimeout(1500);
            }
        }

        // Kỳ vọng: báo "Required", không lưu
        expect(saved).toBeFalsy();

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

    // HL04 - Boundary: Ngày cực đoan (0001 / 9999)
    test('HL04 - Extreme dates accepted', async ({ page }, testInfo) => {

        const results: string[] = [];

        for (const year of [1, 9999]) {

            await openAddForm(page);

            await getInput(page, 'Name').fill(uniqueName(`Y${year}`));

            await fillDate(page, 'Date', await fmt(page, 'Date', year, 1, 1));

            await clickSave(page);
            await page.waitForTimeout(2500);

            const saved = await page.locator('.oxd-toast--success').isVisible().catch(() => false);

            await attachEvidence(page, testInfo, `HL04-year-${year}-saved-${saved}`);

            if (saved) results.push(String(year));

        }

        // Dọn dẹp các bản ghi ngoài khoảng mặc định
        await cleanupHolidays(page, 1, 9999);

        expect(results, `Các năm vẫn bị lưu: ${results.join(', ')}`).toEqual([]);

    });

    // HL05 - Input Validation: Ngày không tồn tại (30/02)
    test('HL05 - Non-existent date (Feb 30)', async ({ page }, testInfo) => {

        await openAddForm(page);

        const year = new Date().getFullYear() + 1;

        await getInput(page, 'Name').fill(uniqueName('FEB30'));

        await fillDate(page, 'Date', await fmt(page, 'Date', year, 2, 30));

        await attachEvidence(page, testInfo, 'HL05-feb-30-before-save');

        await clickSave(page);
        await page.waitForTimeout(2500);

        await attachEvidence(page, testInfo, 'HL05-feb-30-after-save');

        await expect(page.locator('.oxd-toast--success')).toHaveCount(0);

    });

    // HL06 - Input Validation: Bộ lọc From > To không báo lỗi
    test('HL06 - Filter From Date after To Date', async ({ page }, testInfo) => {

        await openHolidayList(page);

        const y = new Date().getFullYear();

        await fillDate(page, 'From', await fmt(page, 'From', y, 12, 31));
        await fillDate(page, 'To', await fmt(page, 'To', y, 1, 1));

        await page.getByRole('button', { name: 'Search', exact: true }).click();
        await page.waitForTimeout(2000);

        await attachEvidence(page, testInfo, 'HL06-from-after-to');

        await expect(
            page.locator('.oxd-input-field-error-message').first()
        ).toBeVisible();

    });

    // HL07 - Boundary: Bộ lọc không bao gồm ngày biên (From = To = ngày của holiday)
    test('HL07 - Filter boundary dates are not inclusive', async ({ page }, testInfo) => {

        const name = uniqueName('BOUND');
        const offset = 60 + Math.floor(Math.random() * 100);

        await openAddForm(page);
        const date = await fmtOffset(page, 'Date', offset);

        const ok = await addHoliday(page, name, date);

        // Chụp trước test.skip để test bị skip vẫn có ảnh
        await attachEvidence(page, testInfo, `HL07-after-create-ok-${ok}`);

        test.skip(!ok, 'Không tạo được holiday');

        await searchRange(
            page,
            await fmtOffset(page, 'From', offset),
            await fmtOffset(page, 'To', offset)
        );

        const hit = await page.locator('.oxd-table-card', { hasText: name }).count();

        await attachEvidence(page, testInfo, `HL07-from-eq-to-hit-${hit}`);

        // Kỳ vọng: khoảng [D, D] phải chứa holiday ngày D
        expect(hit).toBe(1);

    });

    // HL08 - Security: Stored XSS qua Name
    test('HL08 - Stored XSS via holiday name', async ({ page }, testInfo) => {

        let dialogShown = false;
        page.on('dialog', async d => { dialogShown = true; await d.dismiss(); });

        const offset = 120 + Math.floor(Math.random() * 100);

        await openAddForm(page);

        const payload = `${PREFIX}<img src=x onerror="window.__xss=1;alert(1)">`;

        await getInput(page, 'Name').fill(payload);

        await fillDate(page, 'Date', await fmtOffset(page, 'Date', offset));

        await clickSave(page);
        await page.waitForTimeout(3000);

        await searchRange(
            page,
            await fmtOffset(page, 'From', offset),
            await fmtOffset(page, 'To', offset)
        );

        await attachEvidence(page, testInfo, 'HL08-xss-list');

        const xss = await page.evaluate(() => (window as any).__xss);

        expect(dialogShown).toBeFalsy();
        expect(xss).toBeUndefined();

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

    // HL10 - Business Logic: "Repeats Annually" không xuất hiện ở năm sau
    test('HL10 - Repeats Annually holiday missing next year', async ({ page }, testInfo) => {

        const name = uniqueName('REPEAT');

        const d = new Date();
        d.setDate(d.getDate() + 20);

        await openAddForm(page);
        const date = await fmt(page, 'Date', d.getFullYear(), d.getMonth() + 1, d.getDate());

        const ok = await addHoliday(page, name, date, true);

        // Chụp trước test.skip để test bị skip vẫn có ảnh
        await attachEvidence(page, testInfo, `HL10-after-create-ok-${ok}`);

        test.skip(!ok, 'Không tạo được holiday');

        const nextYear = d.getFullYear() + 1;

        await searchRange(
            page,
            await fmt(page, 'From', nextYear, d.getMonth() + 1, d.getDate()),
            await fmt(page, 'To', nextYear, d.getMonth() + 1, d.getDate())
        );

        const hit = await page.locator('.oxd-table-card', { hasText: name }).count();

        await attachEvidence(page, testInfo, `HL10-next-year-hit-${hit}`);

        // Kỳ vọng: holiday lặp hằng năm phải hiển thị ở năm kế tiếp
        expect(hit).toBeGreaterThanOrEqual(1);

    });

    // HL11 - State Management: Nhấn Cancel khi sửa nhưng dữ liệu vẫn bị đổi
    test('HL11 - Cancel on edit still changes data', async ({ page }, testInfo) => {

        const name = uniqueName('EDIT');
        const offset = 200 + Math.floor(Math.random() * 100);

        await openAddForm(page);
        const date = await fmtOffset(page, 'Date', offset);

        const ok = await addHoliday(page, name, date);

        // Chụp trước test.skip để test bị skip vẫn có ảnh
        await attachEvidence(page, testInfo, `HL11-after-create-ok-${ok}`);

        test.skip(!ok, 'Không tạo được holiday');

        const from = await fmtOffset(page, 'From', offset);
        const to = await fmtOffset(page, 'To', offset);

        await searchRange(page, from, to);

        await page.locator('.oxd-table-card', { hasText: name })
            .locator('.bi-pencil-fill').click();

        await expect(page).toHaveURL(/leave\/saveHoliday/, { timeout: 15000 });

        await getInput(page, 'Name').fill(`${name}_CHANGED`);

        // Chụp form đã sửa tên, trước khi bấm Cancel
        await attachEvidence(page, testInfo, 'HL11-edit-before-cancel');

        await page.getByRole('button', { name: 'Cancel', exact: true }).click();

        await searchRange(page, from, to);

        const original = await page.locator('.oxd-table-card', { hasText: new RegExp(`${name}$|${name}\\s`) }).count();
        const changed = await page.locator('.oxd-table-card', { hasText: `${name}_CHANGED` }).count();

        await attachEvidence(page, testInfo, `HL11-original-${original}-changed-${changed}`);

        expect(changed).toBe(0);
        expect(original).toBeGreaterThanOrEqual(1);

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

    // HL13 - Session: Logout ở tab B rồi lưu holiday ở tab A
    test('HL13 - Save holiday after logout in another tab', async ({ page, context }, testInfo) => {

        await openAddForm(page);

        await getInput(page, 'Name').fill(uniqueName('SESSION'));

        await fillDate(page, 'Date', await fmtOffset(page, 'Date', 25));

        const tabB = await context.newPage();
        await tabB.goto(`${BASE}/dashboard/index`);
        await tabB.locator('.oxd-userdropdown-tab').click();
        await tabB.getByRole('menuitem', { name: 'Logout' }).click();
        await tabB.waitForURL(/auth\/login/, { timeout: 15000 });

        await clickSave(page);
        await page.waitForTimeout(4000);

        await attachEvidence(page, testInfo, 'HL13-tabA-after-logout');

        await expect(page.locator('.oxd-toast--success')).toHaveCount(0);
        await expect(page).toHaveURL(/auth\/login/, { timeout: 10000 });

    });

    // HL14 - Security: Gọi API holidays khi chưa đăng nhập
    test('HL14 - Unauthenticated API access to holidays', async ({ page, playwright }, testInfo) => {

        const anon = await playwright.request.newContext();

        const res = await anon.get(`${BASE}/api/v2/leave/holidays`, { maxRedirects: 0 });

        const status = res.status();
        const body = (await res.text()).slice(0, 500);

        await testInfo.attach('HL14-api-status-body', {
            body: `Status: ${status}\n${body}`,
            contentType: 'text/plain'
        });

        // Test API không có giao diện -> hiển thị kết quả API lên trang rồi chụp màn hình làm Evidence
        await page.setContent(`
            <html>
              <body style="font-family: monospace; padding: 24px;">
                <h2>HL14 - GET /api/v2/leave/holidays (chưa đăng nhập)</h2>
                <p><b>Status:</b> ${status}</p>
                <p><b>Kỳ vọng:</b> 401 / 403 / 302, KHÔNG phải 200</p>
                <pre style="white-space: pre-wrap; word-break: break-all;">${escapeHtml(body)}</pre>
              </body>
            </html>
        `);

        await attachEvidence(page, testInfo, `HL14-api-status-${status}`);

        await anon.dispose();

        // Kỳ vọng: 401 / 403 / 302, KHÔNG trả dữ liệu 200
        expect([401, 403, 302]).toContain(status);

    });

});