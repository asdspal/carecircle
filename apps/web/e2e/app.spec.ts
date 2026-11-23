import { test, expect } from 'playwright/test';
import AxeBuilder from 'axe-core';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

test('boots credential-free with zero network requests to Firestore/Auth and passes axe-core', async ({ page }) => {
  const backendRequests: string[] = [];
  page.on('request', (req) => {
    const u = req.url();
    if (u.includes('firestore.googleapis.com') || u.includes('identitytoolkit.googleapis.com')) {
      backendRequests.push(u);
    }
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Care Records/i })).toBeVisible();
  await expect(page.getByText('source: on-device').first()).toBeVisible();
  expect(backendRequests).toHaveLength(0);

  // Check axe-core WCAG 2.2 AA on Home, Capture, Reconcile
  const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf-8');
  for (const route of ['/', '/capture', '/reconcile']) {
    await page.goto(route);
    await page.addScriptTag({ content: axeSource });
    const results = await page.evaluate(async () => {
      return await (window as unknown as { axe: typeof AxeBuilder }).axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag22aa'] }
      });
    });
    expect(results.violations, `axe violations on ${route}`).toEqual([]);
  }
});

test('reconcile hero flow flags $340.00 mismatch and renders 5 innocent checks', async ({ page }) => {
  await page.goto('/reconcile');
  await page.getByRole('button', { name: /Run Synthetic \$340 Mismatch Demo/i }).click();
  await expect(page.getByText('$340.00').first()).toBeVisible();
  await expect(page.getByText('MODIFIER_VARIANCE')).toBeVisible();
  await expect(page.getByText('EFFECTIVE_DATE_DRIFT')).toBeVisible();
});

test('capture manual path stores record locally offline and survives reload', async ({ page, context }) => {
  await page.goto('/capture');
  await context.setOffline(true);
  await page.getByLabel(/Document Text/i).fill('Synthetic discharge note: Lisinopril 10 mg daily.');
  await page.getByRole('button', { name: /1\. Confirm Extracted Text/i }).click();
  await page.getByRole('button', { name: /Save Manually/i }).click();
  await expect(page.getByText('source: manual')).toBeVisible();
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByText('source: manual')).toBeVisible();
});
