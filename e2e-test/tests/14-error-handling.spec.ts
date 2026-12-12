import { test, expect } from '@playwright/test';
import { keycloakLogin } from '../helpers/auth';

test('error bar appears and error report dialog opens', async ({ page }) => {
  await keycloakLogin(page);
  await page.locator('mat-tree-node').first().waitFor({ timeout: 10000 });

  await page.route('**/esq-cmd**', async route => {
    await route.fulfill({
      status: 404,
      contentType: 'application/problem+json',
      body: JSON.stringify({
        type: 'https://esquire.example/errors/not-found',
        title: 'Not Found',
        detail: 'Entity does not exist',
        status: 404,
        instance: 'test-instance-id',
      }),
    });
  });

  await page.locator('mat-tree-node').first().click();
  await page.locator('button[matTooltip="Details"]').click();

  // The 404 opens two dialogs: Details, and a Load Error over it. Close the top one first.
  const loadError = page.locator('mat-dialog-container', { hasText: 'Load Error' });
  await expect(loadError).toBeVisible({ timeout: 5000 });
  await expect(loadError).toContainText('Entity does not exist');
  await loadError.locator('button:has-text("OK")').click();
  await expect(loadError).toHaveCount(0, { timeout: 5000 });
  const details = page.locator('mat-dialog-container');
  await expect(details).toHaveCount(1, { timeout: 5000 });
  await details.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.locator('mat-dialog-container')).toHaveCount(0, { timeout: 5000 });

  await expect(page.locator('.info-text')).toBeVisible({ timeout: 5000 });

  const errorBtn = page.locator('button[matTooltip="Error Report"], button:has(mat-icon:text("bug_report"))');
  await errorBtn.click();
  const dialog = page.locator('mat-dialog-container');
  await expect(dialog).toBeVisible({ timeout: 5000 });
  await expect(dialog.locator('mat-tab-group')).toBeVisible();
  await dialog.locator('button[matTooltip="Close"]').click();
  await expect(page.locator('mat-dialog-container')).toHaveCount(0, { timeout: 5000 });
});
