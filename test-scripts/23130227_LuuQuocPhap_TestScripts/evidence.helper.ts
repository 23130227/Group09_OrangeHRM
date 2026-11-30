import fs from 'fs';
import path from 'path';
import type { Page, TestInfo } from '@playwright/test';

/**
 * Capture a full-page PNG screenshot for each test case, named by its Test Case ID
 * (e.g., Employee-List-1.png), and attach it to the Playwright HTML report.
 */
export async function captureTestEvidence(
  page: Page,
  testInfo: TestInfo,
  functionFolder: string
): Promise<void> {
  if (page.isClosed()) {
    return;
  }

  const match = testInfo.title.match(/\[([^\]]+)\]/);
  const rawId = match ? match[1] : testInfo.title;
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '_');

  const outDir = path.resolve(
    process.cwd(),
    'screenshots',
    '23130227_LuuQuocPhap',
    functionFolder
  );
  fs.mkdirSync(outDir, { recursive: true });

  const filePath = path.join(outDir, `${safeId}.png`);
  try {
    await page.screenshot({ path: filePath, fullPage: true });
    await testInfo.attach(`${safeId}-screenshot`, {
      path: filePath,
      contentType: 'image/png',
    });
  } catch {
    // Ignore screenshot errors if navigation/page context closed unexpectedly
  }
}
