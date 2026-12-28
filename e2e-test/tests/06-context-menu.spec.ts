import { test, expect } from '@playwright/test';
import { keycloakLogin } from '../helpers/auth';
import { navigateTo } from '../helpers/tree';
import { TEST_HOUSE_NAME } from '../helpers/testHouse';

test('right-click shows context menu with expected items', async ({ page }) => {
  await keycloakLogin(page);
  const node = page.locator('mat-tree-node').first();
  await node.waitFor({ timeout: 10000 });
  await node.click({ button: 'right' });
  await expect(page.locator('[mat-menu-item]:has-text("Details")')).toBeVisible();
  await expect(page.locator('[mat-menu-item]:has-text("Back")')).toBeVisible();
});

test('ESC dismisses context menu', async ({ page }) => {
  await keycloakLogin(page);
  const node = page.locator('mat-tree-node').first();
  await node.waitFor({ timeout: 10000 });
  await node.click({ button: 'right' });
  const contextMenu = page.locator('.cdk-overlay-container .mat-mdc-menu-panel').first();
  await contextMenu.waitFor({ timeout: 3000 });
  await contextMenu.focus();
  await page.keyboard.press('Escape');
  await expect(contextMenu).not.toBeVisible({ timeout: 5000 });
});

test('Alt+Enter opens Details dialog', async ({ page }) => {
  await keycloakLogin(page);
  const node = page.locator('mat-tree-node').first();
  await node.waitFor({ timeout: 10000 });
  await node.click();
  await page.keyboard.press('Alt+Enter');
  await expect(page.locator('mat-dialog-container')).toBeVisible({ timeout: 5000 });
});

test('Details from context menu opens dialog', async ({ page }) => {
  await keycloakLogin(page);
  const node = page.locator('mat-tree-node').first();
  await node.waitFor({ timeout: 10000 });
  await node.click();
  await node.click({ button: 'right' });
  await page.locator('[mat-menu-item]:has-text("Details")').click();
  await expect(page.locator('mat-dialog-container')).toBeVisible({ timeout: 5000 });
});

// "New" and "Delete" are never hidden: a folder that only lists shows them grey, with their icons on the toolbar.
test('a folder that only lists has a grey New, a maintained one an active New', async ({ page }) => {
  await keycloakLogin(page);
  const item = (name: string) => page.locator('[mat-menu-item]', { hasText: new RegExp(`^\\s*${name}\\s*$`) });
  const newButton = page.locator('mat-toolbar button', { hasText: 'add_circle' });
  const deleteButton = page.locator('mat-toolbar button', { hasText: 'cancel' });

  await navigateTo(page, TEST_HOUSE_NAME, 'All accounts');
  await expect(newButton).toBeVisible();
  await expect(newButton).toBeDisabled();
  await expect(deleteButton).toBeVisible();
  await page.locator('mat-tree-node:has-text("All accounts")').first().click({ button: 'right' });
  await expect(item('New')).toBeDisabled();
  await expect(item('Delete')).toBeDisabled();
  const contextMenu = page.locator('.cdk-overlay-container .mat-mdc-menu-panel').first();
  await contextMenu.focus();
  await page.keyboard.press('Escape');
  await expect(contextMenu).not.toBeVisible({ timeout: 5000 });

  await page.locator('mat-tree-node:has-text("All clients")').first().click();
  await expect(page.locator('.esq-path-bar')).toContainText('All clients', { timeout: 10000 });
  await expect(newButton).toBeEnabled();
  await page.locator('mat-tree-node:has-text("All clients")').first().click({ button: 'right' });
  await expect(item('New')).toBeEnabled();
  await item('New').hover();
  await expect(item('New client')).toBeVisible();
});
