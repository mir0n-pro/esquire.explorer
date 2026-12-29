import { test, expect, Locator, Page } from '@playwright/test';
import { keycloakLogin } from '../helpers/auth';
import { navigateTo } from '../helpers/tree';
import { TEST_HOUSE_ID } from '../helpers/testHouse';

// The seed group is right under Company and lists shortcuts to its users. Nothing here changes it: its name is read
// from the tree, so a renamed group does not matter.

const COMPANY = { id: '2', name: 'Company' };
const GROUP = { id: '20', kind: 60, name: 'Demo User Group' };
const GROUP_ICON = 'img/folders/group.3.ico';

const MEMBERS = [
  { id: '8', shortcutKind: 37, name: 'Mer Chant', icon: 'img/links/merchantl.ico' },
  { id: '9', shortcutKind: 33, name: 'Department Manager', icon: 'img/links/adminl.ico' },
  { id: '10', shortcutKind: 35, name: 'Cli Ent', icon: 'img/links/clientl.ico' },
];

type TreeNode = { id: string | number; kind: number; name: string; linkId?: string | number; path: unknown };

test.describe.serial('user group', () => {
  let page: Page;

  async function children(id: string): Promise<TreeNode[]> {
    const res = await page.request.get(`/api/esq?id=${id}&skip=0&take=1000`);
    expect(res.status(), `the tree must list the children of ${id}`).toBe(200);
    return (await res.json()) as TreeNode[];
  }

  function find(nodes: TreeNode[], id: string): TreeNode | null {
    let ret: TreeNode | null = null;
    for (const node of nodes) {
      if (String(node.id) === id) {
        ret = node;
      }
    }
    return ret;
  }

  function menuItem(name: string): Locator {
    return page.locator('[mat-menu-item]', { hasText: new RegExp(`^\\s*${name}\\s*$`) });
  }

  async function expectCommands(target: Locator, canAdd: boolean, deleteAction: string): Promise<void> {
    await target.click();
    await expect(page.locator('mat-toolbar button', { hasText: 'add_circle' })).toBeEnabled();
    await expect(page.locator('mat-toolbar button', { hasText: 'cancel' })).toBeEnabled();
    await target.click({ button: 'right' });
    await expect(menuItem('Move'), '"Move" is shown and grey').toBeDisabled();
    await expect(menuItem('Add')).toBeEnabled({ enabled: canAdd });
    await expect(menuItem(deleteAction)).toBeEnabled();
    await expect(page.locator('[mat-menu-item]:has-text("Details")')).toBeEnabled();
    const contextMenu = page.locator('.cdk-overlay-container .mat-mdc-menu-panel').first();
    await contextMenu.focus();
    await page.keyboard.press('Escape');
    await expect(contextMenu).not.toBeVisible({ timeout: 5000 });
  }

  async function openGroup(): Promise<Locator> {
    await page.goto('/');
    await page.waitForSelector('.name-bar', { timeout: 30000 });
    await navigateTo(page, COMPANY.name, GROUP.name);
    return page.locator(`mat-tree-node:has-text("${GROUP.name}")`).first();
  }

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    page = await context.newPage();
    await keycloakLogin(page);
    const group = find(await children(COMPANY.id), GROUP.id);
    expect(group, 'the seed has a user group under Company').toBeTruthy();
    GROUP.name = group!.name;
  });

  test.afterAll(async () => {
    await page.context().close();
  });

  test('the group is right under its organization, with its icon', async () => {
    const group = find(await children(COMPANY.id), GROUP.id);
    expect(group, 'Company lists the group itself, not a folder of groups').toBeTruthy();
    expect(group!.kind).toBe(GROUP.kind);
    expect(String(group!.path)).toBe(`1,${COMPANY.id},${GROUP.id}`);

    const node = await openGroup();
    await expect(node.locator('img').first()).toHaveAttribute('src', new RegExp(`${GROUP_ICON}$`));
  });

  test('the group lists its users as shortcuts', async () => {
    const nodes = await children(GROUP.id);
    expect(nodes.length).toBe(MEMBERS.length);
    for (const member of MEMBERS) {
      const node = find(nodes, `${GROUP.id}~${member.id}`);
      expect(node, `${member.name} is in the group`).toBeTruthy();
      expect(node!.kind).toBe(member.shortcutKind);
      expect(String(node!.linkId)).toBe(member.id);
    }

    const group = await openGroup();
    await group.dblclick();
    await expect(page.locator('tr[mat-row]')).toHaveCount(MEMBERS.length, { timeout: 10000 });
    for (const member of MEMBERS) {
      const row = page.locator(`tr[mat-row]:has-text("${member.name}")`);
      await expect(row.locator('img').first()).toHaveAttribute('src', new RegExp(`${member.icon}$`));
    }
  });

  test('Add and Delete on the group, Remove on a user in it, Move is grey on both', async () => {
    const group = await openGroup();
    await expectCommands(group, true, 'Delete');
    await group.dblclick();
    await expectCommands(page.locator(`tr[mat-row]:has-text("${MEMBERS[0].name}")`), false, 'Remove');
  });

  test('Details of the group opens the group', async () => {
    const group = await openGroup();
    await group.click({ button: 'right' });
    await page.locator('[mat-menu-item]:has-text("Details")').click();
    const dialog = page.locator('mat-dialog-container');
    await expect(dialog.locator('mat-tab-group')).toBeVisible({ timeout: 5000 });
    for (const [index, value] of [GROUP.name, 'usergroup', GROUP.id, COMPANY.name].entries()) {
      await expect(dialog.locator('input').nth(index)).toHaveValue(value, { timeout: 8000 });
    }
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test('Details of a user in the group opens the user', async () => {
    const group = await openGroup();
    await group.dblclick();
    await page.locator(`tr[mat-row]:has-text("${MEMBERS[0].name}")`).click({ button: 'right' });
    await page.locator('[mat-menu-item]:has-text("Details")').click();
    const dialog = page.locator('mat-dialog-container');
    await expect(dialog.locator('mat-tab-group')).toBeVisible({ timeout: 5000 });
    await expect(dialog.locator('input').first()).not.toHaveValue('', { timeout: 8000 });
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test('the group cannot be moved to another organization', async () => {
    const res = await page.request.post(`/api/esq-move?kind=${GROUP.kind}&id=${GROUP.id}&dist_id=${TEST_HOUSE_ID}`, { data: {} });
    expect(res.status(), 'the server moves organizations and users only').toBe(404);
    expect(find(await children(COMPANY.id), GROUP.id), 'the group stays under Company').toBeTruthy();
    expect(find(await children(TEST_HOUSE_ID), GROUP.id)).toBeNull();
  });
});
