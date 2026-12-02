import { test, expect, Page, TestInfo } from '@playwright/test';

const BASE: string = 'https://opensource-demo.orangehrmlive.com/web/index.php';
const PREFIX: string = 'QA_AL_';

const login = async (page: Page): Promise<void> => {
    await page.goto(`${BASE}/auth/login`);
    await page.locator('input[name="username"]').fill('Admin');
    await page.locator('input[name="password"]').fill('admin123');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/dashboard/, { timeout: 30000 });
};

const openApplyLeave = async (page: Page): Promise<void> => {
    await page.goto(`${BASE}/leave/applyLeave`);
    await expect(page).toHaveURL(/leave\/applyLeave/);
    await expect(page.getByRole('heading', { name: 'Apply Leave' })).toBeVisible({ timeout: 15000 });
};

const getGroup = (page: Page, label: string) =>
    page.locator('.oxd-input-group')
        .filter({ has: page.locator('label', { hasText: label }) });

// Ghép ngày theo placeholder của ô From Date (yyyy-mm-dd, yyyy-dd-mm ...)
const fmtWith = (ph: string, yyyy: number, mm: number, dd: number): string =>
    ph.replace('yyyy', String(yyyy).padStart(4, '0'))
        .replace('mm', String(mm).padStart(2, '0'))
        .replace('dd', String(dd).padStart(2, '0'));

const getPlaceholder = async (page: Page): Promise<string> =>
    (await getGroup(page, 'From Date').locator('input.oxd-input').getAttribute('placeholder')) || 'yyyy-mm-dd';

const fmtDate = async (page: Page, d: Date): Promise<string> =>
    fmtWith(await getPlaceholder(page), d.getFullYear(), d.getMonth() + 1, d.getDate());

const dayFromNow = (offset: number): Date => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return d;
};

// Ngày làm việc (T2–T6) kể từ hôm nay + offset
const nextWeekday = (offset: number): Date => {
    const d = dayFromNow(offset);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    return d;
};

// Thứ 7 gần nhất kể từ hôm nay + offset
const nextSaturday = (offset: number): Date => {
    const d = dayFromNow(offset);
    while (d.getDay() !== 6) d.setDate(d.getDate() + 1);
    return d;
};

const countWeekdays = (from: Date, to: Date): number => {
    let n = 0;
    const d = new Date(from);
    while (d <= to) {
        if (d.getDay() !== 0 && d.getDay() !== 6) n++;
        d.setDate(d.getDate() + 1);
    }
    return n;
};

const fillDate = async (page: Page, label: string, value: string): Promise<void> => {
    await getGroup(page, label).locator('input.oxd-input').fill(value);
    await page.locator('.orangehrm-main-title').click();
};

const selectLeaveType = async (page: Page): Promise<void> => {
    await page.locator('.oxd-select-text').first().click();
    const options = page.locator('.oxd-select-option:visible');
    await expect(options.first()).toBeVisible();
    await options.nth(1).click();
};

const clickApply = async (page: Page): Promise<void> => {
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
};

const hasSuccessToast = async (page: Page): Promise<boolean> =>
    page.locator('.oxd-toast--success')
        .waitFor({ state: 'visible', timeout: 6000 })
        .then(() => true)
        .catch(() => false);

// Điền form và Apply. Trả về true nếu hệ thống báo thành công
const applyLeave = async (
    page: Page,
    from: Date,
    to: Date,
    comment: string
): Promise<boolean> => {
    await openApplyLeave(page);
    await selectLeaveType(page);
    await fillDate(page, 'From Date', await fmtDate(page, from));
    await fillDate(page, 'To Date', await fmtDate(page, to));
    await page.locator('textarea.oxd-textarea').fill(comment);
    await clickApply(page);
    return hasSuccessToast(page);
};

// Dọn dẹp (best-effort): hủy các đơn nghỉ có tiền tố QA_AL_ trong My Leave
const cancelTestLeaves = async (page: Page): Promise<void> => {
    try {
        await page.goto(`${BASE}/leave/viewMyLeaveList`);
        if (/auth\/login/.test(page.url())) {
            await login(page);
            await page.goto(`${BASE}/leave/viewMyLeaveList`);
        }

        const fromInput = getGroup(page, 'From Date').locator('input');
        const toInput = getGroup(page, 'To Date').locator('input');
        await expect(fromInput).toBeVisible({ timeout: 15000 });

        const ph = (await fromInput.getAttribute('placeholder')) || 'yyyy-mm-dd';
        const a = dayFromNow(-30);
        const b = dayFromNow(400);

        await fromInput.fill(fmtWith(ph, a.getFullYear(), a.getMonth() + 1, a.getDate()));
        await toInput.fill(fmtWith(ph, b.getFullYear(), b.getMonth() + 1, b.getDate()));
        await page.getByRole('button', { name: 'Search', exact: true }).click();
        await page.waitForTimeout(2000);

        for (let i = 0; i < 20; i++) {
            const row = page.locator('.oxd-table-card', { hasText: PREFIX })
                .filter({ has: page.getByRole('button', { name: /Cancel/ }) })
                .first();
            if ((await row.count()) === 0) break;
            await row.getByRole('button', { name: /Cancel/ }).first().click();
            await page.waitForTimeout(1500);
        }
    } catch (e) {
        console.log('Không hủy được đơn nghỉ test, hãy hủy thủ công các đơn có comment bắt đầu bằng', PREFIX, e);
    }
};

const attachEvidence = async (page: Page, testInfo: TestInfo, name: string): Promise<void> => {
    try {
        if (page.isClosed()) return;
        await testInfo.attach(name, {
            body: await page.screenshot({ fullPage: true }),
            contentType: 'image/png'
        });
    } catch (e) {
        console.log(`Không chụp được màn hình "${name}":`, e);
    }
};

/* =====================================================================
 *  Test FAIL  => Defect tồn tại (screenshot trong report = Evidence)
 *  Test PASS  => hệ thống đúng
 * ===================================================================== */
test.describe('Apply Leave - Defect Hunting', () => {

    let createdData = false;

    test.beforeEach(async ({ page }) => {
        createdData = false;
        await login(page);
        await openApplyLeave(page);
    });

    test.afterEach(async ({ page }, testInfo) => {
        await attachEvidence(page, testInfo, `RESULT - ${testInfo.title} [${testInfo.status}]`);
        if (createdData) await cancelTestLeaves(page);
    });

    // AL01 - Boundary: Comments vượt 250 ký tự
    test('AL01 - Comments exceeds 250 characters', async ({ page }, testInfo) => {
        await page.locator('textarea.oxd-textarea').fill('A'.repeat(251));
        await page.locator('.orangehrm-main-title').click();

        await attachEvidence(page, testInfo, 'AL01-comments-251');

        // Kỳ vọng: báo lỗi "Should not exceed 250 characters"
        await expect(
            getGroup(page, 'Comments').locator('.oxd-input-field-error-message')
        ).toBeVisible();
    });

    // AL02 - Input Validation: ngày không tồn tại (30/02)
    test('AL02 - Non-existent date (Feb 30)', async ({ page }, testInfo) => {
        const y = new Date().getFullYear() + 1;
        await fillDate(page, 'From Date', fmtWith(await getPlaceholder(page), y, 2, 30));

        await attachEvidence(page, testInfo, 'AL02-feb-30');

        await expect(
            getGroup(page, 'From Date').locator('.oxd-input-field-error-message')
        ).toBeVisible();
    });

    // AL03 - Boundary: năm cực đoan 9999 / 0001
    test('AL03 - Extreme year accepted in From Date', async ({ page }, testInfo) => {
        const ph = await getPlaceholder(page);
        const bad: string[] = [];

        for (const y of [9999, 1]) {
            await fillDate(page, 'From Date', fmtWith(ph, y, 6, 15));
            const hasError = await getGroup(page, 'From Date')
                .locator('.oxd-input-field-error-message').isVisible();
            if (!hasError) bad.push(String(y));
        }

        await attachEvidence(page, testInfo, `AL03-extreme-years-accepted-${bad.join('_') || 'none'}`);

        // Kỳ vọng: cả hai năm đều bị từ chối
        expect(bad, `Năm được chấp nhận sai: ${bad}`).toEqual([]);
    });

    // AL04 - Business Logic: xin nghỉ chỉ rơi vào ngày cuối tuần
    test('AL04 - Apply leave on weekend only', async ({ page }, testInfo) => {
        const sat = nextSaturday(14);
        createdData = true;

        const ok = await applyLeave(page, sat, sat, `${PREFIX}${Date.now()}_WEEKEND`);

        await attachEvidence(page, testInfo, `AL04-weekend-success-${ok}`);

        // Kỳ vọng: bị từ chối (không có ngày làm việc nào)
        expect(ok).toBeFalsy();
    });

    // AL05 - Business Logic: nộp đơn trùng khoảng ngày đã xin
    test('AL05 - Overlapping leave request', async ({ page }, testInfo) => {
        const day = nextWeekday(25 + Math.floor(Math.random() * 20));
        createdData = true;

        const first = await applyLeave(page, day, day, `${PREFIX}${Date.now()}_OVL1`);
        const second = await applyLeave(page, day, day, `${PREFIX}${Date.now()}_OVL2`);

        await attachEvidence(page, testInfo, `AL05-overlap-second-${second}`);

        test.skip(!first, 'Không tạo được đơn đầu tiên (có thể hết số ngày phép)');

        // Kỳ vọng: đơn thứ 2 bị từ chối (Overlapping Leave Request)
        expect(second).toBeFalsy();
    });

    // AL06 - Business Logic: xin nghỉ vượt quá Leave Balance
    test('AL06 - Apply leave exceeding balance', async ({ page }, testInfo) => {
        await selectLeaveType(page);

        const balText = await page.locator('.orangehrm-leave-balance-text').innerText();
        const balance = parseFloat(balText) || 0;

        const from = nextWeekday(10);
        const to = dayFromNow(70);
        const need = countWeekdays(from, to);

        test.skip(balance >= need, `Balance ${balance} đủ cho ${need} ngày, không thể test`);

        createdData = true;

        await fillDate(page, 'From Date', await fmtDate(page, from));
        await fillDate(page, 'To Date', await fmtDate(page, to));
        await page.locator('textarea.oxd-textarea').fill(`${PREFIX}${Date.now()}_BAL`);
        await clickApply(page);

        const ok = await hasSuccessToast(page);

        await attachEvidence(page, testInfo, `AL06-balance-${balance}-need-${need}-success-${ok}`);

        expect(ok).toBeFalsy();
    });

    // AL07 - Security: Stored XSS qua Comments
    test('AL07 - Stored XSS via comments', async ({ page }, testInfo) => {
        let dialogShown = false;
        page.on('dialog', async d => { dialogShown = true; await d.dismiss(); });

        createdData = true;

        const day = nextWeekday(45 + Math.floor(Math.random() * 20));
        const ok = await applyLeave(
            page, day, day,
            `${PREFIX}${Date.now()}_<img src=x onerror=alert(1)>`
        );

        test.skip(!ok, 'Không tạo được đơn nghỉ để kiểm tra XSS');

        await page.goto(`${BASE}/leave/viewMyLeaveList`);
        await page.waitForTimeout(3000);

        await attachEvidence(page, testInfo, `AL07-xss-dialog-${dialogShown}`);

        expect(dialogShown).toBeFalsy();
    });

    // AL08 - Input Validation: bỏ trống Leave Type nhưng đã nhập ngày
    test('AL08 - Apply without Leave Type', async ({ page }, testInfo) => {
        const day = nextWeekday(30);
        await fillDate(page, 'From Date', await fmtDate(page, day));
        await fillDate(page, 'To Date', await fmtDate(page, day));

        createdData = true;
        await clickApply(page);

        const ok = await hasSuccessToast(page);

        await attachEvidence(page, testInfo, `AL08-no-leave-type-success-${ok}`);

        expect(ok).toBeFalsy();
        await expect(
            getGroup(page, 'Leave Type').locator('.oxd-input-field-error-message')
        ).toBeVisible();
    });

    // AL09 - Session: Apply sau khi đã logout ở tab khác
    test('AL09 - Apply after logout in another tab', async ({ page, context }, testInfo) => {
        await selectLeaveType(page);
        const day = nextWeekday(30);
        await fillDate(page, 'From Date', await fmtDate(page, day));
        await fillDate(page, 'To Date', await fmtDate(page, day));
        await page.locator('textarea.oxd-textarea').fill(`${PREFIX}${Date.now()}_SESSION`);

        const other = await context.newPage();
        await other.goto(`${BASE}/auth/logout`);
        await other.close();

        createdData = true;
        await clickApply(page);

        const ok = await hasSuccessToast(page);
        await page.waitForTimeout(2000);

        await attachEvidence(page, testInfo, `AL09-after-logout-success-${ok}`);

        // Kỳ vọng: không lưu được, bị đưa về trang login
        expect(ok).toBeFalsy();
    });

    // AL10 - Security: truy cập API khi chưa đăng nhập
    test('AL10 - Unauthenticated API access to leave types', async ({ playwright }, testInfo) => {
        const ctx = await playwright.request.newContext();
        const res = await ctx.get(`${BASE}/api/v2/leave/leave-types`);

        await testInfo.attach('AL10-status', {
            body: `HTTP ${res.status()}`,
            contentType: 'text/plain'
        });

        // Kỳ vọng: 401, không được trả dữ liệu (200)
        expect(res.status()).not.toBe(200);
        await ctx.dispose();
    });
});