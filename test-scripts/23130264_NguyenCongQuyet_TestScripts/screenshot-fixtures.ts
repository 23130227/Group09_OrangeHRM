import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { test as base, expect } from '@playwright/test';
import type { TestInfo } from '@playwright/test';

const screenshotRoot = path.resolve(
  process.cwd(),
  'screenshots',
  'NguyenCongQuyet23130264'
);

function getFeatureFolder(testFile: string): string {
  const fileName = path.basename(testFile).toLowerCase().replace(/[^a-z0-9]/g, '');
  const isDefect = testFile.replace(/\\/g, '/').toLowerCase().includes('/defect/');

  if (isDefect) {
    if (fileName.includes('defineleaveperiod') || fileName.includes('holidaylist')) {
      return 'defectconfigure';
    }
    if (
      fileName.includes('addleaveentitlements') ||
      fileName.includes('leavereport') ||
      fileName.includes('leaveentitlements')
    ) return 'defectEntitlements';
    if (fileName.includes('applyleave') || fileName.includes('leavelist')) {
      return 'defectLeaverequest';
    }

    throw new Error(`Không xác định được chức năng defect cho test file: ${testFile}`);
  }

  if (fileName.includes('defineleaveperiod') || fileName.includes('holidaylist')) {
    return 'configure';
  }
  if (
    fileName.includes('addleaveentitlements') ||
    fileName.includes('leavereport') ||
    fileName.includes('leaveentitlements')
  ) return 'Entitlements';
  if (fileName.includes('applyleave') || fileName.includes('leavelist')) {
    return 'Leaverequest';
  }

  throw new Error(`Không xác định được chức năng cho test file: ${testFile}`);
}

function getScreenshotName(testInfo: TestInfo): string {
  const title = testInfo.titlePath
    .slice(-2)
    .join('__')
    .replace(/[^a-zA-Z0-9-_]/g, '_')
    .slice(0, 100);
  const identity = crypto
    .createHash('sha256')
    .update([
      testInfo.file,
      ...testInfo.titlePath,
      testInfo.project.name,
      String(testInfo.retry)
    ].join('\0'))
    .digest('hex')
    .slice(0, 12);

  return `${title}__${testInfo.project.name}__retry-${testInfo.retry}__${testInfo.status}__${identity}.png`;
}

export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    await use(page);

    if (page.isClosed()) return;

    const featureDirectory = path.join(
      screenshotRoot,
      getFeatureFolder(testInfo.file)
    );
    await fs.promises.mkdir(featureDirectory, { recursive: true });

    const screenshotPath = path.join(featureDirectory, getScreenshotName(testInfo));
    await page.screenshot({
      path: screenshotPath,
      fullPage: true,
      animations: 'disabled'
    });

    await testInfo.attach(`Screenshot - ${testInfo.title}`, {
      path: screenshotPath,
      contentType: 'image/png'
    });
  }
});

export { expect };
