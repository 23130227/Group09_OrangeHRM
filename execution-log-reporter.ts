import fs from 'node:fs';
import path from 'node:path';
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestResult
} from '@playwright/test/reporter';

type TestAttempt = {
  test: TestCase;
  result: TestResult;
};

function formatDuration(milliseconds: number): string {
  return `${(milliseconds / 1000).toFixed(1)}s`;
}

function formatLocation(test: TestCase): string {
  const file = path.relative(process.cwd(), test.location.file).replace(/\\/g, '/');
  return `${file}:${test.location.line}:${test.location.column}`;
}

function formatAttempt(attempt: TestAttempt, index: number): string {
  const { test, result } = attempt;
  const icon = result.status === 'passed'
    ? '✓'
    : result.status === 'skipped'
      ? '-'
      : '✘';
  const retryLabel = result.retry > 0 ? ` (retry #${result.retry})` : '';
  const titlePath = test.titlePath().slice(1).join(' › ');
  const projectName = test.parent.project()?.name || 'project';

  return `  ${icon} ${String(index).padStart(4)} [${projectName}] › ${formatLocation(test)} › ${titlePath}${retryLabel} (${formatDuration(result.duration)})`;
}

function formatError(error: { message?: string; stack?: string }): string {
  if (error.stack) return error.stack;
  return error.message || 'Unknown test error';
}

export default class ExecutionLogReporter implements Reporter {
  private totalTests = 0;
  private workers = 0;
  private attempts: TestAttempt[] = [];

  onBegin(config: FullConfig, suite: Suite): void {
    this.totalTests = suite.allTests().length;
    this.workers = config.workers;
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    this.attempts.push({ test, result });
  }

  onEnd(result: FullResult): void {
    const tests = this.attempts.map(({ test }) => test);
    const uniqueTests = [...new Set(tests)];
    const passed = uniqueTests.filter(test => test.outcome() === 'expected').length;
    const failed = uniqueTests.filter(test => test.outcome() === 'unexpected').length;
    const skipped = uniqueTests.filter(test => test.outcome() === 'skipped').length;
    const flaky = uniqueTests.filter(test => test.outcome() === 'flaky').length;
    const lines: string[] = [
      `Running ${this.totalTests} tests using ${this.workers} worker${this.workers === 1 ? '' : 's'}`,
      ''
    ];

    this.attempts.forEach((attempt, index) => {
      lines.push(formatAttempt(attempt, index + 1));

      if (attempt.result.status === 'failed' || attempt.result.status === 'timedOut') {
        for (const error of attempt.result.errors) {
          lines.push('', `     ${formatError(error)}`);
        }

        attempt.result.attachments.forEach((attachment, attachmentIndex) => {
          lines.push(
            '',
            `     attachment #${attachmentIndex + 1}: ${attachment.name} (${attachment.contentType})`
          );
          if (attachment.path) {
            lines.push(`     ${path.relative(process.cwd(), attachment.path)}`);
          }
        });
      }
    });

    lines.push('');
    if (failed > 0) lines.push(`${failed} failed`);
    if (flaky > 0) lines.push(`${flaky} flaky`);
    if (skipped > 0) lines.push(`${skipped} skipped`);
    if (passed > 0) lines.push(`${passed} passed`);
    lines.push(`Run status: ${result.status}`);

    const reportDirectory = path.resolve(process.cwd(), 'reports');
    fs.mkdirSync(reportDirectory, { recursive: true });

    const report = `${lines.join('\n')}\n`;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    fs.writeFileSync(path.join(reportDirectory, 'execution-log.txt'), report, 'utf8');
    fs.writeFileSync(
      path.join(reportDirectory, `execution-log-${timestamp}.txt`),
      report,
      'utf8'
    );
  }
}
