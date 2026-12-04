import { test, expect } from '../screenshot-fixtures';
import type { Page, TestInfo } from '@playwright/test';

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

const waitForScreenshotReady = async (page: Page): Promise<void> => {
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator('.oxd-loading-spinner')).toHaveCount(0, { timeout: 15000 });
};

const attachEvidence = async (page: Page, testInfo: TestInfo, name: string): Promise<void> => {
    if (page.isClosed()) return;
    await waitForScreenshotReady(page);
    await testInfo.attach(name, {
        body: await page.screenshot({ fullPage: true, animations: 'disabled' }),
        contentType: 'image/png'
    });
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
        try {
            await attachEvidence(page, testInfo, `RESULT - ${testInfo.title} [${testInfo.status}]`);
        } finally {
            if (createdData) await cancelTestLeaves(page);
        }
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

});