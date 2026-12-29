import { test, expect, Browser, Page } from '@playwright/test';
import { keycloakLogin, keycloakSignIn } from '../helpers/auth';
import { listInto } from '../helpers/tree';
import { createOffice, teardownHouse } from '../helpers/testHouse';
import { adminToken, setPassword, waitForKcUser, waitForKcUserGone } from '../helpers/kcAdmin';
import {
  addToGroup, children, createGroup, createUser, deleteEntity, findNode, groupDetails, KIND_ADMIN, KIND_CLIENT,
  KIND_CLIENT_LINK, KIND_GROUP, linkId, newEntity, saveGroup, untilMembers, untilTree,
} from '../helpers/userGroup';

// Two administrators of their own sign in: an operator, who sees the group and has no permission to change it, and a
// manager of a lower office, who has the permission and does not see the groups above and beside that office.

const TREE_ROLE = 'TREE';
const OPERATOR_ROLE = 'OPERATOR';
const MANAGER_ROLE = 'MANAGER';

type Role = { id: string; kind: number; name: string };
type Profile = { loginId: string; connectFlg: string; roles: Role[]; rolesAll: Role[]; [k: string]: unknown };
type Login = { id: string; loginId: string };

test.describe.serial('user group: the permission and the path', () => {
  const tag = String(Date.now());
  const password = `E2eGrp-${tag}`;
  let admin: Page;
  let token: string;
  let upper: { id: string; name: string };
  let beside: { id: string; name: string };
  let lower: { id: string; name: string };
  let member: string;
  let free: string;
  let lowUser: string;
  let upperGroup: string;
  let besideGroup: string;
  let lowerGroup: string;
  const logins: Login[] = [];

  async function saveProfile(id: string, changes: Record<string, unknown>): Promise<void> {
    const profile = await readProfile(id);
    const res = await admin.request.post(`/api/esq-key-save?id=${id}`, { data: { ...profile, ...changes } });
    expect(res.status(), `the access profile of ${id} must be saved`).toBe(200);
  }

  async function readProfile(id: string): Promise<Profile> {
    const res = await admin.request.get(`/api/esq-key?id=${id}`);
    expect(res.status(), 'the admin must be able to read the access profile').toBe(200);
    return (await res.json()) as Profile;
  }

  async function connect(id: string, roleName: string): Promise<Login> {
    const profile = await readProfile(id);
    const roles: Role[] = [];
    for (const role of profile.rolesAll ?? []) {
      if (role.name === TREE_ROLE || role.name === roleName) {
        roles.push(role);
      }
    }
    expect(roles.length, `the seed must offer the roles ${TREE_ROLE} and ${roleName}`).toBe(2);
    const ret: Login = { id: id, loginId: profile.loginId };
    logins.push(ret);
    await saveProfile(id, { connectFlg: 'Y', roles });
    const kcId = await waitForKcUser(token, profile.loginId);
    expect(kcId, `Keycloak must hold ${profile.loginId} after activation`).toBeTruthy();
    await setPassword(token, kcId as string, password);
    return ret;
  }

  async function signIn(browser: Browser, login: Login): Promise<Page> {
    const ret = await (await browser.newContext()).newPage();
    await keycloakSignIn(ret, login.loginId, password);
    await ret.waitForSelector('.name-bar', { timeout: 30000 });
    return ret;
  }

  async function groupName(id: string): Promise<string> {
    const res = await groupDetails(admin.request, id);
    expect(res.status()).toBe(200);
    return ((await res.json()) as { name: string }).name;
  }

  test.beforeAll(async ({ browser }) => {
    token = await adminToken();
    admin = await (await browser.newContext()).newPage();
    await keycloakLogin(admin);
    const req = admin.request;
    upper = await createOffice(admin, `e2e-perm-upper-${tag}`);
    beside = await createOffice(admin, `e2e-perm-beside-${tag}`);
    lower = await createOffice(admin, `e2e-perm-lower-${tag}`, upper.id);
    member = await createUser(req, KIND_CLIENT, upper.id, `e2e-pmem-${tag}`);
    free = await createUser(req, KIND_CLIENT, upper.id, `e2e-pfree-${tag}`);
    lowUser = await createUser(req, KIND_CLIENT, lower.id, `e2e-plow-${tag}`);
    upperGroup = await createGroup(req, upper.id, `e2e-perm-ug-${tag}`);
    besideGroup = await createGroup(req, beside.id, `e2e-perm-bg-${tag}`);
    lowerGroup = await createGroup(req, lower.id, `e2e-perm-lg-${tag}`);
    expect((await addToGroup(req, upperGroup, member)).status()).toBe(200);
    await untilMembers(req, upperGroup, 'the group has its user', [member]);
    await connect(await createUser(req, KIND_ADMIN, upper.id, `e2e-pop-${tag}`), OPERATOR_ROLE);
    await connect(await createUser(req, KIND_ADMIN, lower.id, `e2e-pman-${tag}`), MANAGER_ROLE);
  });

  test.afterAll(async () => {
    //xxx: a connected user refuses deletion, so the teardown would leave the offices behind
    let gone = true;
    for (const login of logins) {
      await saveProfile(login.id, { connectFlg: 'N', roles: [] });
      gone = (await waitForKcUserGone(token, login.loginId)) && gone;
    }
    for (const office of [lower, upper, beside]) {
      if (office) {
        for (const node of await children(admin.request, office.id)) {
          if (node.kind === KIND_GROUP) {
            await deleteEntity(admin.request, KIND_GROUP, String(node.id));
          }
        }
        await teardownHouse(admin, office.id);
      }
    }
    await admin.context().close();
    expect(gone, 'Keycloak must drop both users after the disconnect').toBe(true);
  });

  test('an operator sees the group, and every change is refused', async ({ browser }) => {
    const page = await signIn(browser, logins[0]);
    const req = page.request;
    await untilTree(req, upper.id, 'the operator sees the group', (n) => findNode(n, upperGroup) !== null);
    expect((await groupDetails(req, upperGroup)).status(), 'Details is allowed').toBe(200);

    const nameBefore = await groupName(upperGroup);
    expect((await newEntity(req, KIND_GROUP, upper.id, { name: `e2e-no-${tag}` })).status(), 'New').toBe(403);
    expect((await saveGroup(req, upperGroup, { name: `e2e-no-${tag}` })).status(), 'Save').toBe(403);
    expect((await addToGroup(req, upperGroup, free)).status(), 'Add').toBe(403);
    expect((await deleteEntity(req, KIND_CLIENT_LINK, linkId(upperGroup, member))).status(), 'Remove').toBe(403);
    expect((await deleteEntity(req, KIND_GROUP, upperGroup)).status(), 'Delete').toBe(403);
    expect(await groupName(upperGroup), 'the name is the same').toBe(nameBefore);
    await untilMembers(admin.request, upperGroup, 'the group has the same user', [member]);
    await page.context().close();
  });

  test('the explorer of the operator has Add, Remove and Delete grey', async ({ browser }) => {
    const page = await signIn(browser, logins[0]);
    const group = page.locator(`[id="node-${upperGroup}"]`);
    await listInto(page, `e2e-perm-ug-${tag}`);
    await expect(page.locator(`tr[mat-row]:has-text("e2e-pmem-${tag}")`)).toHaveCount(1, { timeout: 10000 });
    await group.click({ button: 'right' });
    const menu = page.locator('.mat-mdc-menu-panel').first();
    await expect(menu.locator('[mat-menu-item]:has-text("Details")')).toBeEnabled();
    await expect(menu.locator('[mat-menu-item]:has-text("Delete")')).toBeDisabled();
    const add = menu.locator('[mat-menu-item]:has-text("Add")').first();
    if (await add.isEnabled()) {
      await add.hover();
      await expect(page.locator('.mat-mdc-menu-panel')).toHaveCount(2, { timeout: 5000 });
      const items = page.locator('.mat-mdc-menu-panel').last().locator('[mat-menu-item]');
      for (let i = 0; i < await items.count(); i++) {
        await expect(items.nth(i)).toBeDisabled();
      }
    }
    await expect(async () => {
      await page.keyboard.press('Escape');
      await expect(page.locator('.mat-mdc-menu-panel')).toHaveCount(0, { timeout: 500 });
    }, 'the menu and its submenu close').toPass({ timeout: 5000 });
    await page.locator(`tr[mat-row]:has-text("e2e-pmem-${tag}")`).click({ button: 'right' });
    await expect(page.locator('.mat-mdc-menu-panel [mat-menu-item]:has-text("Remove")')).toBeDisabled();
    await page.context().close();
  });

  test('a manager of a lower office does not see and cannot reach the groups above and beside', async ({ browser }) => {
    const page = await signIn(browser, logins[1]);
    const req = page.request;
    expect(findNode(await children(req, upper.id), upperGroup), 'the group above is not listed').toBeNull();
    expect(findNode(await children(req, beside.id), besideGroup), 'the group beside is not listed').toBeNull();
    for (const id of [upperGroup, besideGroup]) {
      expect((await groupDetails(req, id)).status(), 'Details').toBe(404);
      expect((await saveGroup(req, id, { name: `e2e-no-${tag}` })).status(), 'Save').toBe(404);
      expect((await addToGroup(req, id, lowUser)).status(), 'Add').toBe(404);
      expect((await deleteEntity(req, KIND_CLIENT_LINK, linkId(id, member))).status(), 'Remove').toBe(404);
      expect((await deleteEntity(req, KIND_GROUP, id)).status(), 'Delete').toBe(404);
    }
    expect((await addToGroup(req, lowerGroup, member)).status(), 'a user from above cannot be added').toBe(404);
    expect((await groupDetails(admin.request, besideGroup)).status(), 'the group beside is still there').toBe(200);
    await untilMembers(admin.request, upperGroup, 'the group above has the same user', [member]);
    await page.context().close();
  });

  test('every command of the manager works in the own office', async ({ browser }) => {
    const page = await signIn(browser, logins[1]);
    const req = page.request;
    const own = await createGroup(req, lower.id, `e2e-perm-own-${tag}`);
    expect((await saveGroup(req, own, { name: `e2e-perm-own2-${tag}` })).status(), 'Save').toBe(200);
    expect((await addToGroup(req, own, lowUser)).status(), 'Add').toBe(200);
    await untilMembers(req, own, 'the user is in the group', [lowUser]);
    expect((await deleteEntity(req, KIND_CLIENT_LINK, linkId(own, lowUser))).status(), 'Remove').toBe(200);
    expect((await deleteEntity(req, KIND_GROUP, own)).status(), 'Delete').toBe(200);
    await untilTree(req, lower.id, 'the group is gone', (nodes) => findNode(nodes, own) === null);
    await page.context().close();
  });
});
