import { ActionDisabledReason, defineAction, type Action, type ActionDeps, BETWEEN_GESTURES } from '@weasel-js/routing';
import { requiresOperands, withoutPageStructure } from '@weasel-js/core';
import { kitWeaselJsonHandler } from '../../ingest/weaselJsonHandler';
import type { NodeId } from '@weasel-js/core';
import { claimable, INGEST_REQUIRES, ingestFromEvent } from '../edit/ingest';
import { ANY_MODS } from '@weasel-js/gestures';
import { icon } from '../../icons.gen';
import type {} from '@weasel-js/core';
import { commitDeleteToScene, deleteCommitEnabled, type DeleteActionOptions } from '../delete/delete';
import { CLIPBOARD_GROUP } from '../../actionGroups';

/** `gate`, behind a check that a clipboard is wired: without one, Copy and Cut have nowhere to put the copy. */
function withClipboard(gate: (deps?: ActionDeps) => true | ActionDisabledReason) {
  return (deps?: ActionDeps): true | ActionDisabledReason =>
    deps?.clipboard ? gate(deps) : ActionDisabledReason.NotApplicable;
}

/**
 * Static descriptor for the `clipboard.copy` Action (Cmd/Ctrl+C).
 */
export const clipboardCopyAction: Action & { requires: string[] } = {
  id: 'clipboard.copy',
  label: 'Copy',
  icon: icon('core:copy'),
  group: CLIPBOARD_GROUP,
  defaultBinding: [{ spec: { kind: 'key', key: 'c', mods: { mod: true }, phase: BETWEEN_GESTURES }, opts: { id: 'clipboard.copy.key' } }],
  // Same gate as `duplicate`: a mode that can neither edit the page nor own a
  // selection has nothing to copy. Notably excludes `text-edit`, where Cmd+C
  // must stay the browser's own copy of the caret range.
  eligible: { capability: ['scene.edit', 'node.select'] },
  // `operands` is read by the `enabled` gate, not the invoker — the
  // dispatcher builds deps for both, and an undeclared read is undefined.
  requires: ['clipboard', 'operands'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      deps.clipboard?.copy();
    },
  },
  enabled: withClipboard(requiresOperands),
};

/**
 * The `clipboard.cut` Action (Cmd/Ctrl+X): copy, then the delete `delete` performs, through the same `commit`. A
 * host that gives `createDeleteAction` a `commit` gives this one the same, so Cut removes what Delete would, the
 * way Delete would. The default commit removes the sources a path effect hid too, as one undo entry.
 */
export function createClipboardCutAction(opts: DeleteActionOptions = {}): Action & { requires: string[] } {
  const commit = opts.commit ?? ((ids: readonly NodeId[], deps: ActionDeps) => commitDeleteToScene(ids, deps, 'Cut'));
  return {
    id: 'clipboard.cut',
    label: 'Cut',
    icon: icon('core:cut'),
    group: CLIPBOARD_GROUP,
    defaultBinding: [{
      spec: { kind: 'key', key: 'x', mods: { mod: true }, phase: BETWEEN_GESTURES },
      opts: { id: 'clipboard.cut.key' },
    }],
    eligible: { capability: 'scene.edit' },
    requires: ['clipboard', 'scene', 'operands', 'applyOps'],
    invoker: {
      timing: 'immediate',
      run: (deps) => {
        if (!deps.clipboard || !deps.operands || !deps.scene) return;
        const ids = deps.operands.get() as readonly NodeId[];
        if (ids.length === 0 || deleteCommitEnabled(deps, opts) !== true) return;
        // Page structure stays, so it is not copied; the commit gets the operands Delete's would.
        // Snapshot before removal — `snapshotSelection` reads live nodes.
        if (!deps.clipboard.copy(withoutPageStructure(deps.scene, ids))) return;
        commit(ids, deps);
      },
    },
    enabled: withClipboard((deps) => deleteCommitEnabled(deps, opts)),
  };
}

/** `clipboard.cut` over the default commit. */
export const clipboardCutAction = createClipboardCutAction();

/**
 * Static descriptor for the `clipboard.paste` Action — what a Paste button or
 * menu item triggers, pasting the last copy this canvas made. It has no key
 * binding: Cmd/Ctrl+V already arrives as a DOM `paste` event, which the
 * dispatcher routes to `clipboard.pasteEvent` or `ingest`, and a binding here
 * would fire alongside it and paste twice.
 */
export const clipboardPasteAction = defineAction({
  id: 'clipboard.paste',
  label: 'Paste',
  icon: icon('core:paste'),
  group: CLIPBOARD_GROUP,
  eligible: { capability: 'scene.edit' },
  requires: ['clipboard'],
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      deps.clipboard?.paste(params?.world);
    },
  },
  enabled: (deps) => {
    const clipboard = deps?.clipboard;
    return clipboard && !clipboard.isEmpty() ? true : ActionDisabledReason.NotApplicable;
  },
});

const PASTE_EVENT_HANDLERS = [kitWeaselJsonHandler];

/**
 * Static descriptor for the `clipboard.pasteEvent` Action — Cmd/Ctrl+V on a
 * canvas that edits and does not ingest. It answers the DOM `paste` event by
 * pasting nodes a kit canvas copied to the OS clipboard, in this tab or
 * another, and nothing else: an image, SVG, or file on the clipboard, and
 * every consumer content handler, need `ingest`. `ingest` binds the same
 * event and takes this payload among the rest, so `useStandardActions`
 * leaves this one unregistered wherever `ingest` is registered.
 *
 * Bound to `text/plain` because that is the only flavor of a copy a paste
 * event carries; a paste without text stays the page's.
 */
export const clipboardPasteCopiedAction = defineAction({
  id: 'clipboard.pasteEvent',
  label: 'Paste copied nodes',
  defaultBinding: [{ spec: { kind: 'paste', types: ['text/plain'], mods: ANY_MODS }, opts: { id: 'clipboard.pasteEvent.paste' } }],
  requires: [...INGEST_REQUIRES],
  invoker: {
    timing: 'immediate',
    run: (deps, params) => ingestFromEvent(deps, params, { handlers: PASTE_EVENT_HANDLERS }),
  },
  enabled: (deps, at, carried) => claimable(carried, PASTE_EVENT_HANDLERS, deps, at),
});
