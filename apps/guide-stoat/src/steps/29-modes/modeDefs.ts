import { hasEditablePath, type SceneNode } from '@weasel-js/core';
import { NORMAL, PATH_EDIT, registerCapabilityNoun, type CapabilityTag, type ModeDefinition } from '@weasel-js/modes';

// --8<-- [start:connects-ports]
/** What the connector tool and its action do, as a tag of the app's own: it creates a link, a noun the app
 *  namespaces and registers so chrome can name it. A mode allows the tag by listing it. */
export const CONNECTS_PORTS: CapabilityTag = 'stoat:link.create';
registerCapabilityNoun({ name: 'stoat:link', label: 'Links', description: 'Lines joining two ports.' });

/** The connector tool's id, which the mode names as the tool it starts on. */
export const CONNECTOR_TOOL_ID = 'connector';

/** Connect mode: a transaction that joins ports. It allows the app's tag and none of the kit's, so every tool and
 *  action that selects, transforms, draws, or edits anchors is barred while it is on. */
export const CONNECT: ModeDefinition = {
  id: 'connect',
  label: 'Connect',
  description: 'Join the ports of two shapes.',
  // Strict: left only by a commit or a cancel, and its whole session is one undo entry.
  kind: 'strict',
  allows: [CONNECTS_PORTS],
  // What the app says is out of scope is dimmed and out of the pointer's reach.
  scoping: true,
  workspace: { tint: '#f59e0b', gradient: 'bottom-up', intensity: 0.12 },
  entry: { shortcut: 'C' },
  commit: { shortcut: 'Enter' },
  cancel: { shortcut: 'Escape' },
  defaultTool: CONNECTOR_TOOL_ID,
};

/** Normal mode as the example runs it: the kit's, barring the app's tag too, so ports are joined only in Connect
 *  mode. The kit's normal allows every tag but anchor and text editing, an app's own included. */
export const APP_NORMAL: ModeDefinition = { ...NORMAL, allows: { except: ['anchors.edit', 'text.edit', CONNECTS_PORTS] } };

/** The modes the example runs: its normal, the kit's path edit, and its own. A machine needs a mode with the id
 *  `normal`. */
export const MODES: readonly ModeDefinition[] = [APP_NORMAL, PATH_EDIT, CONNECT];
// --8<-- [end:connects-ports]

/** A selected node, as far as entering a mode reads it. */
type SelectedNode = Pick<SceneNode<unknown, string>, 'id' | 'kind' | 'pose' | 'data'>;

/** What mode `id`, entered by its key or its button, acts on, given the selected nodes: a node id, `null` for a mode
 *  that takes no target, or `undefined` when it cannot be entered now. */
export function entryTargetFor(id: string, selected: readonly SelectedNode[]): string | null | undefined {
  if (id === CONNECT.id) return null;
  // Path edit opens one path, which a group does not have.
  if (id === PATH_EDIT.id) return selected.length === 1 && hasEditablePath(selected[0]) ? selected[0].id : undefined;
  return undefined;
}
