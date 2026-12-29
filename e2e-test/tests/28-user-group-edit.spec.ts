import { test, expect, APIRequestContext, APIResponse, Locator, Page } from '@playwright/test';
import { keycloakLogin } from '../helpers/auth';
import { navigateTo } from '../helpers/tree';
import { createOffice, teardownHouse, TEST_HOUSE_ID, TEST_HOUSE_NAME } from '../helpers/testHouse';
import {
  addToGroup, children, createGroup, createUser, deleteEntity, findNode, groupDetails, KIND_ADMIN, KIND_CLIENT,
  KIND_GROUP, KIND_ORG, moveEntity, newEntity, removeFromGroup, saveGroup, untilMembers, untilTree,
} from '../helpers/userGroup';

// The commands of a user group, in the explorer and at the server, and what the moves do to a group. Every test
// block works in an office of its own under Test House.

const UNKNOWN_ID = '999999999';

async function expectRefused(call: Promise<APIResponse>, status: number, what: string): Promise<void> {
  const res = await call;
  expect(res.status(), `${what}: ${await res.text()}`).toBe(status);
}

test.describe.serial('user group: New, Save, Add, Remove, Delete in the explorer', () => {
  const tag = String(Date.now());
  const groupName = `e2e-group-${tag}`;
  const renamed = `e2e-renamed-${tag}`;
  const clientName = `e2e-gcli-${tag}`;
  const adminName = `e2e-gadm-${tag}`;
  let page: Page;
  let req: APIRequestContext;
  let office: { id: string; name: string };
  let clientId: string;
  let adminId: string;
  let groupId = '';

  function treeNode(name: string): Locator {
    return page.locator(`esqexplorer mat-tree-node:has-text("${name}")`).first();
  }

  function row(name: string): Locator {
    return page.locator(`tr[mat-row]:has-text("${name}")`);
  }

  function lastDialog(): Locator {
    return page.locator('mat-dialog-container').last();
  }

  async function openSubmenu(node: Locator, item: string): Promise<Locator> {
    await node.click({ button: 'right' });
    await page.locator('.mat-mdc-menu-panel').first().locator(`[mat-menu-item]:has-text("${item}")`).first().hover();
    await expect(page.locator('.mat-mdc-menu-panel')).toHaveCount(2, { timeout: 5000 });
    return page.locator('.mat-mdc-menu-panel').last();
  }

  async function pickUser(kindName: string, folder: number, userName: string): Promise<void> {
    const submenu = await openSubmenu(treeNode(renamed), 'Add');
    await submenu.locator(`[mat-menu-item]:has-text("Add ${kindName}")`).click();
    const dialog = page.locator('esq-select-user-dialog');
    await dialog.waitFor({ timeout: 5000 });
    const select = dialog.locator('button:has-text("Select")');
    const user = dialog.locator(`mat-tree-node:has-text("${userName}")`).first();
    const folderNode = dialog.locator(`[id="select-entity-node-${office.id}~${folder}"]`);
    await folderNode.waitFor({ timeout: 10000 });
    await expect(select, 'a folder or an organization cannot be selected').toBeDisabled();
    if (!(await user.isVisible())) {
      await folderNode.locator('mat-icon').first().click();
    }
    await user.click({ timeout: 10000 });
    await expect(select).toBeEnabled();
    await select.click();
    await expect(dialog).toHaveCount(0, { timeout: 5000 });
  }

  test.beforeAll(async ({ browser }) => {
    page = await (await browser.newContext()).newPage();
    req = page.request;
    await keycloakLogin(page);
    office = await createOffice(page, `e2e-group-office-${tag}`);
    clientId = await createUser(req, KIND_CLIENT, office.id, clientName);
    adminId = await createUser(req, KIND_ADMIN, office.id, adminName);
    await untilTree(req, `${office.id}~8`, 'the client is listed', (n) => findNode(n, clientId) !== null);
    await untilTree(req, `${office.id}~4`, 'the admin is listed', (n) => findNode(n, adminId) !== null);
    await page.reload();
    await page.waitForSelector('.name-bar', { timeout: 30000 });
  });

  test.afterAll(async () => {
    if (office) {
      for (const node of await children(req, office.id)) {
        if (node.kind === KIND_GROUP) {
          await deleteEntity(req, KIND_GROUP, String(node.id));
        }
      }
      await teardownHouse(page, office.id);
    }
    await page.context().close();
  });

  test('New: the group is made right under the office', async () => {
    await navigateTo(page, TEST_HOUSE_NAME, office.name);
    const submenu = await openSubmenu(treeNode(office.name), 'New');
    await submenu.locator('[mat-menu-item]:has-text("usergroup")').click();
    const nameInput = lastDialog().locator('input').first();
    await nameInput.fill(groupName);
    await nameInput.press('Tab');
    await lastDialog().locator('button:has-text("Create")').click();

    await untilTree(req, office.id, 'the office lists the new group', (nodes) => {
      for (const node of nodes) {
        if (node.kind === KIND_GROUP && node.name === groupName) {
          groupId = String(node.id);
        }
      }
      return groupId !== '';
    });
    const group = findNode(await children(req, office.id), groupId);
    expect(String(group!.path)).toBe(`1,${TEST_HOUSE_ID},${office.id},${groupId}`);
  });

  test('Save: the new name is stored and shown in the tree', async () => {
    const nameInput = lastDialog().locator('input').first();
    await expect(nameInput, 'the details of the new group are open').toHaveValue(groupName, { timeout: 8000 });
    await nameInput.fill(renamed);
    await nameInput.press('Tab');
    await lastDialog().locator('button:has-text("Save")').click();
    await untilTree(req, office.id, 'the office lists the new name',
      (nodes) => findNode(nodes, groupId)?.name === renamed);
    await lastDialog().locator('button[matTooltip="Close"]').click();
    await expect(page.locator('mat-dialog-container')).toHaveCount(0, { timeout: 5000 });
    await expect(treeNode(renamed)).toBeVisible({ timeout: 10000 });
  });

  test('Add: a client and an administrator of the office are picked from the tree', async () => {
    await treeNode(renamed).click();
    await pickUser('client', 8, clientName);
    await expect(row(clientName)).toHaveCount(1, { timeout: 10000 });
    await pickUser('admin', 4, adminName);
    await expect(row(adminName)).toHaveCount(1, { timeout: 10000 });
    await untilMembers(req, groupId, 'both users are in the group', [clientId, adminId]);
  });

  test('Add: a user who is in the group is refused, and the reason is shown', async () => {
    await pickUser('client', 8, clientName);
    await expect(lastDialog()).toContainText('already in the group', { timeout: 5000 });
    await lastDialog().locator('button').last().click();
    await expect(page.locator('mat-dialog-container')).toHaveCount(0, { timeout: 5000 });
  });

  test('Remove: the shortcut goes, the user stays', async () => {
    const sent = page.waitForRequest((r) => r.url().includes('/api/esq-ugrp'), { timeout: 15000 });
    await row(clientName).click({ button: 'right' });
    await page.locator('[mat-menu-item]:has-text("Remove")').click();
    await page.locator('mat-dialog-container button:has-text("Yes")').click();
    const url = new URL((await sent).url());
    expect(url.searchParams.get('kind'), 'a command on the group').toBe(String(KIND_GROUP));
    expect(url.searchParams.get('id'), 'by its id').toBe(groupId);
    expect(url.searchParams.get('cmd')).toBe('remove');
    expect((await sent).postDataJSON(), 'with the user in the body').toEqual({ usr_id: clientId });
    await expect(row(clientName)).toHaveCount(0, { timeout: 10000 });
    await untilMembers(req, groupId, 'only the administrator is left', [adminId]);
    expect(findNode(await children(req, `${office.id}~8`), clientId), 'the user stays in the office').toBeTruthy();
  });

  test('Delete: the group goes with a user in it, and the user stays', async () => {
    await treeNode(renamed).click({ button: 'right' });
    await page.locator('[mat-menu-item]:has-text("Delete")').click();
    await page.locator('mat-dialog-container button:has-text("Yes")').click();
    await expect(treeNode(renamed)).toHaveCount(0, { timeout: 10000 });
    await untilTree(req, office.id, 'the group is gone', (nodes) => findNode(nodes, groupId) === null);
    expect((await groupDetails(req, groupId)).status()).toBe(404);
    expect(findNode(await children(req, `${office.id}~4`), adminId), 'the user stays in the office').toBeTruthy();
  });
});

test.describe.serial('user group: what the server refuses, and the moves', () => {
  const tag = String(Date.now());
  let page: Page;
  let req: APIRequestContext;
  let home: { id: string; name: string };
  let away: { id: string; name: string };
  let sub: string;
  let deep: string;
  let own: string;
  let low: string;
  let stranger: string;
  let group: string;
  let inner: string;

  async function office(parentId: string, name: string): Promise<string> {
    return (await createOffice(page, `${name}-${tag}`, parentId)).id;
  }

  async function move(kind: number, id: string, toId: string): Promise<void> {
    const res = await moveEntity(req, kind, id, toId);
    expect(res.status(), `the move of ${id} to ${toId}: ${await res.text()}`).toBeLessThan(300);
  }

  test.beforeAll(async ({ browser }) => {
    page = await (await browser.newContext()).newPage();
    req = page.request;
    await keycloakLogin(page);
    home = await createOffice(page, `e2e-group-home-${tag}`);
    away = await createOffice(page, `e2e-group-away-${tag}`);
    sub = await office(home.id, 'e2e-group-sub');
    deep = await office(sub, 'e2e-group-deep');
    own = await createUser(req, KIND_CLIENT, home.id, `e2e-gown-${tag}`);
    low = await createUser(req, KIND_CLIENT, deep, `e2e-glow-${tag}`);
    stranger = await createUser(req, KIND_CLIENT, away.id, `e2e-gstr-${tag}`);
    group = await createGroup(req, home.id, `e2e-outer-${tag}`);
    inner = await createGroup(req, sub, `e2e-inner-${tag}`);
  });

  test.afterAll(async () => {
    for (const id of [group, inner]) {
      if (id) {
        await deleteEntity(req, KIND_GROUP, id);
      }
    }
    //xxx: the moves change which office holds which, so the inner ones go first and each by itself
    for (const id of [deep, sub, home?.id, away?.id]) {
      if (id) {
        await teardownHouse(page, id);
      }
    }
    const left = await children(req, TEST_HOUSE_ID);
    await page.context().close();
    expect(left.filter((n) => n.name.includes(tag)).length, 'the offices of the test are removed').toBe(0);
  });

  test('a user from any level under the office can be added, and to more than one group', async () => {
    expect((await addToGroup(req, group, own)).status()).toBe(200);
    expect((await addToGroup(req, group, low)).status()).toBe(200);
    expect((await addToGroup(req, inner, low)).status()).toBe(200);
    await untilMembers(req, group, 'the outer group has both users', [own, low]);
    await untilMembers(req, inner, 'the inner group has one of them', [low]);
  });

  test('Add is refused for a user who is in the group, a user of another place, and unknown ids', async () => {
    await expectRefused(addToGroup(req, group, own), 400, 'already in the group');
    await expectRefused(addToGroup(req, group, stranger), 404, 'a user of another office');
    await expectRefused(addToGroup(req, inner, own), 404, 'a user from above the office of the group');
    await expectRefused(addToGroup(req, group, UNKNOWN_ID), 404, 'no such user');
    await expectRefused(addToGroup(req, UNKNOWN_ID, own), 404, 'no such group');
    await untilMembers(req, group, 'nothing changed', [own, low]);
  });

  test('two adds at the same moment: one wins', async () => {
    await removeFromGroup(req, group, own);
    await untilMembers(req, group, 'the user is out', [low]);
    const answers = await Promise.all([addToGroup(req, group, own), addToGroup(req, group, own)]);
    expect(answers.map((a) => a.status()).sort()).toEqual([200, 400]);
    await untilMembers(req, group, 'the user is in the group once', [own, low]);
  });

  test('Remove answers 404 for a user who is not in the group', async () => {
    await expectRefused(removeFromGroup(req, group, stranger), 404, 'not in the group');
  });

  test('New and Save refuse an empty name, and no group is made under a user', async () => {
    await expectRefused(newEntity(req, KIND_GROUP, home.id, { name: '' }), 400, 'New with an empty name');
    await expectRefused(saveGroup(req, group, { name: '' }), 400, 'Save with an empty name');
    const underUser = await newEntity(req, KIND_GROUP, own, { name: `e2e-wrong-${tag}` });
    expect(underUser.ok(), 'New under a user').toBe(false);
    expect((await children(req, own)).filter((n) => n.kind === KIND_GROUP).length).toBe(0);
  });

  test('an office with a group cannot be deleted', async () => {
    await expectRefused(deleteEntity(req, KIND_ORG, sub), 409, 'the office holds a group');
    expect((await groupDetails(req, inner)).status(), 'the group is still there').toBe(200);
  });

  test('a user who moves inside the office stays in the group', async () => {
    await move(KIND_CLIENT, own, sub);
    await untilTree(req, `${sub}~8`, 'the user is in the lower office', (n) => findNode(n, own) !== null);
    await untilMembers(req, group, 'the user is still in the group', [own, low]);
  });

  test('an office leaves with its group and its users: only the outer group loses them', async () => {
    await move(KIND_ORG, sub, away.id);
    await untilMembers(req, group, 'the users left the tree of the outer group, one of them 2 levels down', []);
    await untilMembers(req, inner, 'the inner group moved along with its user', [low]);
    await untilTree(req, sub, 'the inner group has its new path', (nodes) =>
      String(findNode(nodes, inner)?.path) === `1,${TEST_HOUSE_ID},${away.id},${sub},${inner}`);
  });

  test('a user who leaves the office of the group leaves the group', async () => {
    await move(KIND_CLIENT, low, home.id);
    await untilMembers(req, inner, 'the user is out of the inner group', []);
    expect((await addToGroup(req, group, low)).status(), 'and can join the group of the new office').toBe(200);
    await untilMembers(req, group, 'the user is in the outer group', [low]);
  });

  test('a user in a group can be deleted, and the shortcut goes too', async () => {
    expect((await deleteEntity(req, KIND_CLIENT, low)).status()).toBe(200);
    await untilMembers(req, group, 'the shortcut of the deleted user is gone', []);
  });
});
