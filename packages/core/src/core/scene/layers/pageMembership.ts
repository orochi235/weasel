import type { NodeId } from '../types';

interface PageFields {
  readonly page?: unknown;
  readonly pageRun?: unknown;
  readonly children?: readonly NodeId[];
}

interface PageMembershipSource {
  get(id: NodeId): (PageFields & { readonly parent?: NodeId | null }) | undefined;
  keys(): Iterable<NodeId>;
}

export function pageIdOfNode(id: string, info: unknown): string {
  return (info as { id?: string }).id ?? id;
}

function duplicatePage(
  nodes: PageMembershipSource, siblings: readonly NodeId[], id: string, page: unknown,
): string | null {
  const key = pageIdOfNode(id, page);
  for (const sibling of siblings) {
    if (sibling === id) continue;
    const info = nodes.get(sibling)?.page;
    if (info != null && pageIdOfNode(sibling, info) === key) return `page id "${key}" already belongs to "${sibling}"`;
  }
  return null;
}

export function pageMembershipFault(
  nodes: PageMembershipSource,
  id: NodeId,
  parent: NodeId | null,
  fields: PageFields,
): string | null {
  if (fields.pageRun != null) {
    if (parent !== null) return `page run "${id}" must be a root`;
    if (nodes.get(id)?.pageRun == null) {
      for (const other of nodes.keys()) {
        if (other !== id && nodes.get(other)?.pageRun != null) return `scene already has page run "${other}"`;
      }
      const children = fields.children ?? nodes.get(id)?.children ?? [];
      const keys = new Set<string>();
      for (const child of children) {
        const page = nodes.get(child)?.page;
        if (page == null) continue;
        const key = pageIdOfNode(child, page);
        if (keys.has(key)) return `page id "${key}" appears twice under "${id}"`;
        keys.add(key);
      }
    }
  }
  if (parent !== null && fields.page != null) {
    const container = nodes.get(parent);
    if (container?.pageRun != null && container.children !== undefined) {
      const current = nodes.get(id);
      if (current?.parent === parent && current.page != null &&
          pageIdOfNode(id, current.page) === pageIdOfNode(id, fields.page)) return null;
      return duplicatePage(nodes, container.children, id, fields.page);
    }
  }
  return null;
}

export function refusePageMembership(
  method: string, ...args: Parameters<typeof pageMembershipFault>
): void {
  const node = args[3];
  if (node.page == null && node.pageRun == null) return;
  const fault = pageMembershipFault(...args);
  if (fault !== null) throw new TypeError(`Scene.${method}: ${fault}`);
}
