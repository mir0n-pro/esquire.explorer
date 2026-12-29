import { APIRequestContext, APIResponse, expect } from '@playwright/test';

// The user group through the /api proxy: the commands, and what the tree lists after them.

export const KIND_ORG = 20;
export const KIND_ADMIN = 32;
export const KIND_CLIENT = 34;
export const KIND_GROUP = 60;

const TREE_TIMEOUT = 15000;
const TREE_POLL_MS = 200;

export type TreeNode = { id: string | number; kind: number; name: string; desc?: string; path: unknown };

export function linkId(groupId: string, userId: string): string {
  return `${groupId}~${userId}`;
}

export function newEntity(req: APIRequestContext, kind: number, parentId: string, data: object): Promise<APIResponse> {
  return req.post(`/api/esq-cmd-new?kind=${kind}&parentId=${parentId}&cmd=new`, { data });
}

export function groupDetails(req: APIRequestContext, id: string): Promise<APIResponse> {
  return req.get(`/api/esq-cmd?kind=${KIND_GROUP}&id=${id}&cmd=details`);
}

export function saveGroup(req: APIRequestContext, id: string, data: object): Promise<APIResponse> {
  return req.post(`/api/esq-cmd-save?kind=${KIND_GROUP}&id=${id}&cmd=save`, { data });
}

export function addToGroup(req: APIRequestContext, groupId: string, userId: string): Promise<APIResponse> {
  return req.post(`/api/esq-ugrp?kind=${KIND_GROUP}&id=${groupId}&cmd=add`, { data: { usr_id: userId } });
}

export function removeFromGroup(req: APIRequestContext, groupId: string, userId: string): Promise<APIResponse> {
  return req.post(`/api/esq-ugrp?kind=${KIND_GROUP}&id=${groupId}&cmd=remove`, { data: { usr_id: userId } });
}

export function deleteEntity(req: APIRequestContext, kind: number, id: string): Promise<APIResponse> {
  return req.post(`/api/esq-cmd-del?kind=${kind}&id=${encodeURIComponent(id)}&cmd=delete`);
}

export function moveEntity(req: APIRequestContext, kind: number, id: string, toId: string): Promise<APIResponse> {
  return req.post(`/api/esq-move?kind=${kind}&id=${id}&dist_id=${toId}`, { data: {} });
}

export async function createGroup(req: APIRequestContext, orgId: string, name: string): Promise<string> {
  const res = await newEntity(req, KIND_GROUP, orgId, { name, desc: 'e2e user group' });
  expect(res.status(), `the group ${name} must be created`).toBe(200);
  return String(((await res.json()) as { id: string | number }).id);
}

export async function createUser(req: APIRequestContext, kind: number, orgId: string, name: string): Promise<string> {
  const res = await newEntity(req, kind, orgId, {
    desc: 'e2e user of a group',
    registration: 'S',
    person: { firstName: name, lastName: 'e2e', email: `${name}@mir0n.pro`.toLowerCase(), phone: '+14165551234' },
  });
  expect(res.status(), `the user ${name} must be created`).toBe(200);
  return String(((await res.json()) as { id: string | number }).id);
}

export async function children(req: APIRequestContext, id: string): Promise<TreeNode[]> {
  const res = await req.get(`/api/esq?id=${encodeURIComponent(id)}&skip=0&take=1000`);
  let ret: TreeNode[] = [];
  if (res.status() === 200) {
    ret = (await res.json()) as TreeNode[];
  }
  return ret;
}

export function findNode(nodes: TreeNode[], id: string): TreeNode | null {
  let ret: TreeNode | null = null;
  for (const node of nodes) {
    if (String(node.id) === id) {
      ret = node;
    }
  }
  return ret;
}

//xxx: the tree follows the events a moment later, and on k8s two replicas answer in turn, each with a cache of its
// own -- so the state counts only when it is seen twice in a row
export async function untilTree(req: APIRequestContext, id: string, what: string,
                                check: (nodes: TreeNode[]) => boolean): Promise<void> {
  const deadline = Date.now() + TREE_TIMEOUT;
  let seen = 0;
  let last: TreeNode[] = [];
  while (seen < 2 && Date.now() < deadline) {
    last = await children(req, id);
    if (check(last)) {
      seen++;
    } else {
      seen = 0;
      await new Promise((resolve) => setTimeout(resolve, TREE_POLL_MS));
    }
  }
  expect(seen, `${what}; the tree lists under ${id}: ${JSON.stringify(last)}`).toBe(2);
}

export async function untilMembers(req: APIRequestContext, groupId: string, what: string, userIds: string[]): Promise<void> {
  const want = userIds.map((id) => linkId(groupId, id)).sort().join(' ');
  await untilTree(req, groupId, what, (nodes) => nodes.map((n) => String(n.id)).sort().join(' ') === want);
}
