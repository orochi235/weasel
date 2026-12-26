import { useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { swallowNextClick, type ControlDrag, type ControlPress, type InvocationCtx } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import { GHOST_WIDTH, nodeIsPage } from './NodeGhost';
import {
  aliasOf, canAlias, holdsPages, outermostInOrder, nodeAt, parentPath, type SchemaNode, type SchemaRoot, type SchemaTarget, treePathOf,
} from '@weasel-js/prefs/edit';
import { isPrefLeaf } from '@weasel-js/prefs';
import type { DropOutside } from './StructurePane';
import { isInControlWithin, modHeld } from '@weasel-js/gestures';

/** The stage hears no press itself: its handler starts the drag, so what it draws can keep a press from it. */
const NO_DRAGS: readonly ControlDrag[] = [];

interface Point { x: number; y: number }

export interface PreviewGhost {
  left: number;
  top: number;
  width: number;
  node: SchemaNode;
  /** The node sits directly under a root that holds pages. */
  topLevel: boolean;
  /** How many nodes the drag carries; the one drawn is the one pressed. */
  count: number;
}

/** Whether `el`, a cell of a bar, draws an action: a button with no label beside it to press. */
function firesAction(schema: SchemaRoot, el: Element): boolean {
  const at = treePathOf(schema, el.getAttribute('data-pref-path') ?? '');
  const node = at === undefined ? undefined : nodeAt(schema, at);
  return node !== undefined && isPrefLeaf(node) && (node.kind === 'action' || node.kind === 'actions');
}

/**
 * Dragging what the live preview draws: a press on a row's label, on a group's heading, or on a group's entry in the
 * rail picks that node up, and it drops wherever `place` takes it — the preview itself. A press on a row's control is
 * the control's, but for a button in a bar, which has no label beside it to press. With Alt held the node stays and a copy of it drops; with Alt and Cmd (Ctrl off Apple platforms), an alias of a leaf.
 * A press on one of several selected nodes picks them all up, and one let go without a drag picks that node alone.
 */
export function usePreviewDrag({ stage, schema, pageless = false, place, onMove, onCopy, onAlias, selected, onPick }: {
  stage: RefObject<HTMLDivElement | null>;
  schema(): SchemaRoot;
  /** `holdsPages`'s: the root's own groups are no pages. */
  pageless?: boolean;
  place: DropOutside;
  onMove(paths: readonly string[], target: SchemaTarget): void;
  onCopy(paths: readonly string[], target: SchemaTarget): void;
  onAlias(paths: readonly string[], target: SchemaTarget): void;
  /** The tree paths selected before the press. */
  selected(): readonly string[];
  /** One of several selected nodes was pressed and let go without a drag. */
  onPick(path: string): void;
}): { ghost: PreviewGhost | null; onPointerDown(e: ReactPointerEvent): void } {
  const [ghost, setGhost] = useState<PreviewGhost | null>(null);
  const dragging = useRef(false);

  const begin = ({ element: target, event }: ControlPress): ReturnType<ControlDrag['begin']> => {
    const box = stage.current;
    // The entry for the root's own leaves has the empty path, and names no node to pick up.
    const entry = target.closest('[data-pref-rail]:not([data-pref-rail=""])');
    const el = entry ?? target.closest('[data-pref-path]');
    const button = !entry && el?.closest('[data-pref-bar]') && firesAction(schema(), el) ? target.closest('button') : null;
    // A rail entry, or a button in a bar, whose press is also the pick-up.
    const pressed = entry ?? (button && el!.contains(button) ? button : null);
    if (!box || !el || dragging.current) return null;
    // A leaf's row is its label and then its control; only the label picks the row up.
    const row = el.firstElementChild;
    const label = !pressed && el.hasAttribute('data-pref-leaf') && row && row.children.length > 1 ? row.firstElementChild! : null;
    if (label && !label.contains(target)) return null;
    // The row itself may be the `<label>` naming its control: the drag owns that press, so look for a control only
    // inside the label's text.
    if (!pressed && isInControlWithin(target, label ?? el)) return null;
    // With Cmd (Ctrl off Apple platforms) alone the press adds the row to the selection or takes it out, and picks nothing up.
    if (modHeld(event) && !event.altKey) return null;
    const path = treePathOf(schema(), el.getAttribute('data-pref-rail') ?? el.getAttribute('data-pref-path')!);
    const node = path === undefined ? undefined : nodeAt(schema(), path);
    if (path === undefined || !node) return null;
    const topLevel = holdsPages(schema(), pageless) && parentPath(path) === null;
    const chosen = selected();
    const several = chosen.length > 1 && chosen.includes(path);
    const paths = several ? outermostInOrder(schema(), chosen) : [path];
    const nodes = paths.map((p) => nodeAt(schema(), p)!);

    dragging.current = true;
    // The drag holds the pointer from the press, so the release is not a click on what was pressed.
    try { box.setPointerCapture?.(event.pointerId); } catch { /* uncaptured is fine */ }
    const end = () => {
      dragging.current = false;
      try { box.releasePointerCapture?.(event.pointerId); } catch { /* already gone */ }
      // Told however the drag ends, which stops what `place` had waiting on it.
      place.end();
      setGhost(null);
    };
    // An alias is of one leaf: a drag of several moves or copies them.
    const aliasable = !several && canAlias(schema(), path);
    const effectOf = ({ modifiers: m }: InvocationCtx): 'move' | 'copy' | 'link' =>
      !m.alt ? 'move' : modHeld({ metaKey: m.meta, ctrlKey: m.ctrl }) && aliasable ? 'link' : 'copy';
    // A copy or an alias is new where it lands, so the place is asked about it with no path of its own.
    const held = (ctx: InvocationCtx): string[] => (effectOf(ctx) === 'move' ? paths : []);
    // Made once per drag, so a drop held on one spot keeps its identity across moves and is not drawn again.
    let aliased: SchemaNode[] | undefined;
    const landing = (ctx: InvocationCtx): SchemaNode[] => (effectOf(ctx) === 'link' ? (aliased ??= [aliasOf(schema(), path)]) : nodes);
    const move = (at: Point, ctx: InvocationCtx) => {
      place.over(landing(ctx), held(ctx), at);
      // Offset from the pointer so what is under it stays visible.
      setGhost({ left: at.x + 10, top: at.y + 10, width: GHOST_WIDTH[nodeIsPage(node, topLevel) ? 'page' : 'node'], node, topLevel, count: paths.length });
    };
    return {
      move,
      end(_, release, why) {
        if (!release) {
          end();
          if (why !== 'click') return;
          if (several) onPick(path);
          (pressed as HTMLElement | null)?.click();
          return;
        }
        const { at, ctx } = release;
        const to = place.target(landing(ctx), held(ctx), at);
        // The release would otherwise click the label it began on, and toggle its control.
        swallowNextClick(box);
        end();
        // The host may have replaced the schema mid-drag; a node it took away has nothing left to drop.
        if (!to || paths.some((p) => nodeAt(schema(), p) === undefined)) return;
        ({ move: onMove, copy: onCopy, link: onAlias })[effectOf(ctx)](paths, to);
      },
    };
  };
  const start = useControlDrags(stage, NO_DRAGS);
  const onPointerDown = (e: ReactPointerEvent): void => {
    start(e, [{ id: 'preview.node.move', label: 'Move', opens: 'travel', begin }]);
  };

  return { ghost, onPointerDown };
}
