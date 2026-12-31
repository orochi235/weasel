import { useLatest } from '@weasel-js/react';
import {
  Fragment,
  isValidElement,
  type ReactNode,
  startTransition,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import { asNodeId, createNode, Store, stripStrategy } from 'windease';
import { type ChromeMap, Container, Provider, StrategyRegistryProvider } from 'windease/react';
import { splitFloors, useZoneWidth } from './splitFloors';

const ZONE_ID = asNodeId('lk-split');
const SIDEBAR_ID = asNodeId('lk-split-sidebar');
const CONTENT_ID = asNodeId('lk-split-content');
const STRATEGIES = { strip: stripStrategy as never };

/** Props for `<Split>`. */
export interface SplitProps {
  /** The sidebar pane's contents, or anything React renders as nothing (`null`,
   *  `undefined`, `false`, an empty list or fragment) for none: the content then fills the strip with no
   *  pane or seam beside it, and stays mounted when a sidebar arrives or leaves. */
  sidebar: ReactNode | null;
  /** The edge the sidebar sits on. Read once, when the strip mounts. Default `'start'`. */
  side?: 'start' | 'end';
  /** The content pane's contents. */
  children: ReactNode;
  /** Names the sidebar pane, and through it the seam. Default `'Sidebar'`. */
  label?: string;
  /** Extra classes on the strip, which always has `lk-split`. */
  className?: string;
  /** The class on the sidebar pane. */
  sidebarClassName?: string;
  /** The class on the content pane. */
  contentClassName?: string;
  /** The sidebar's current extent in pixels. Omit to leave it unpersisted: the
   *  seam still works, its result just does not outlive the mount. Given, it is
   *  controlled: a drag the parent does not adopt through `onWidthChange` goes
   *  back to this width, and one it clamps lands where it clamped. */
  width?: number;
  /** Where the sidebar starts before anyone drags it. */
  defaultWidth?: number;
  /** How narrow a drag may make the sidebar. A strip too narrow for this and
   *  `contentMinWidth` lays the sidebar out below it, down to nothing. */
  minWidth?: number;
  maxWidth?: number;
  /** How little the content pane may be squeezed to. Reported as the seam's
   *  reachable maximum, so the drag stops there rather than clamping silently.
   *  A strip narrower than this lays the content out at the strip's width. */
  contentMinWidth?: number;
  /** Fires through the drag, not on release: the pane is already there. */
  onWidthChange?: (width: number) => void;
  /**
   * Fixed extent. Omit in an app — the strip measures its own box. Supply it
   * where nothing measures, notably jsdom, or both panes lay out at zero.
   */
  viewport?: { w: number; h: number };
}

interface SplitInit {
  side: 'start' | 'end';
  label: string;
  hasSidebar: boolean;
  sidebarWidth: number;
  minWidth: number;
  maxWidth: number;
  contentMinWidth: number;
}

const isIterable = (value: object): value is Iterable<unknown> =>
  typeof (value as Partial<Iterable<unknown>>)[Symbol.iterator] === 'function';

/** Whether React draws anything for `node`: `null`, `undefined`, a boolean and an empty string render nothing, and
 *  neither does a list or a fragment of nothing else. */
function rendersSomething(node: ReactNode): boolean {
  if (node === null || node === undefined || typeof node === 'boolean' || node === '') return false;
  if (typeof node !== 'object') return true;
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return node.type !== Fragment || rendersSomething(node.props.children);
  }
  if (!isIterable(node)) return true;
  // A generator can be read only once, which is React's to do.
  if ('next' in node) return true;
  return Array.from(node).some(rendersSomething);
}

/** A strip holding the sidebar and the content pane, sized as the first render asks. */
function createSplitStore({
  side,
  label,
  hasSidebar,
  sidebarWidth,
  minWidth,
  maxWidth,
  contentMinWidth,
}: SplitInit): Store {
  const store = new Store();
  store.registerNode(
    createNode({
      kind: 'zone',
      id: ZONE_ID,
      // A strip's seam resizes the pane before it, which on the end side is the
      // content; 'neighbor' has the seam size the sidebar after it too.
      container: {
        strategyId: 'strip',
        config: {
          axis: 'x',
          resizable: true,
          // Without it a content pane on its own sits at its minimum width.
          fill: true,
          ...(side === 'end' ? { resizeMode: 'neighbor' } : {}),
        },
      },
    }),
  );
  const sidebarNode = createNode({
    kind: 'sidebar',
    id: SIDEBAR_ID,
    parentId: ZONE_ID,
    meta: { title: label },
    placement: { size: { w: sidebarWidth } },
    hints: { minSize: { w: minWidth, h: 0 }, maxSize: { w: maxWidth, h: 0 } },
  });
  const contentNode = createNode({
    kind: 'content',
    id: CONTENT_ID,
    parentId: ZONE_ID,
    meta: { title: 'Content' },
    hints: { minSize: { w: contentMinWidth, h: 0 } },
  });
  // A strip lays its children out in registration order.
  for (const node of side === 'end' ? [contentNode, sidebarNode] : [sidebarNode, contentNode]) {
    store.registerNode(node);
  }
  if (hasSidebar) store.showNode(SIDEBAR_ID);
  store.showNode(CONTENT_ID);
  return store;
}

/**
 * A sidebar and a content pane as a two-pane strip with a draggable seam.
 *
 * The seam is `stripStrategy`'s own resize affordance, so it arrives as a
 * `role="separator"` carrying the reachable range, operable by pointer and by
 * arrows / Home / End, and clamped against the content pane's floor rather
 * than against the sidebar's alone.
 */
export function Split({
  sidebar,
  children,
  side = 'start',
  label = 'Sidebar',
  className,
  sidebarClassName,
  contentClassName,
  width,
  defaultWidth = 320,
  minWidth = 140,
  maxWidth = 720,
  contentMinWidth = 160,
  onWidthChange,
  viewport,
}: SplitProps) {
  // The cross-axis half of every size hint below is inert: a horizontal strip
  // stretches its panes to the container's height and never reads `h`.
  const hasSidebar = rendersSomething(sidebar);
  const [zoneWidth, frameRef] = useZoneWidth(viewport?.w);
  const floors = splitFloors(zoneWidth, hasSidebar, minWidth, contentMinWidth);
  const storeRef = useRef<Store | null>(null);
  if (storeRef.current === null) {
    storeRef.current = createSplitStore({
      side,
      label,
      hasSidebar,
      sidebarWidth: width ?? defaultWidth,
      minWidth: floors.sidebar,
      maxWidth,
      contentMinWidth: floors.content,
    });
  }
  const store = storeRef.current;

  // What the store last held, so the placement event can tell a drag from the
  // echo of our own write and a controlled `width` does not fight the seam.
  const widthRef = useRef(width ?? defaultWidth);

  useLayoutEffect(() => {
    const shown = store.getNode(SIDEBAR_ID)?.lifecycle.state === 'visible';
    if (hasSidebar && !shown) store.showNode(SIDEBAR_ID);
    else if (!hasSidebar && shown) store.hideNode(SIDEBAR_ID);
  }, [store, hasSidebar]);

  // Before paint, with the floors the zone's first measurement gives.
  useLayoutEffect(() => {
    store.setHints(SIDEBAR_ID, {
      minSize: { w: floors.sidebar, h: 0 },
      maxSize: { w: maxWidth, h: 0 },
    });
    store.setHints(CONTENT_ID, { minSize: { w: floors.content, h: 0 } });
  }, [store, floors.sidebar, floors.content, maxWidth]);

  useEffect(() => {
    store.setMeta(SIDEBAR_ID, { title: label });
  }, [store, label]);

  // Bumped after each reported drag, so a parent that keeps its `width` still
  // renders this and the store goes back to it. In a transition, so it renders
  // after the parent's own update rather than before it.
  const [reported, bumpReported] = useReducer((n: number) => n + 1, 0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `reported` is the trigger, read through the store.
  useLayoutEffect(() => {
    if (width === undefined) return;
    const held = (store.getPlacement(SIDEBAR_ID)?.size as { w?: number } | undefined)?.w;
    widthRef.current = width;
    if (held !== width) store.patchPlacement(SIDEBAR_ID, { size: { w: width } });
  }, [store, width, reported]);

  const onWidthChangeRef = useLatest(onWidthChange);
  const controlledRef = useLatest(width !== undefined);
  useEffect(
    () =>
      store.events.on('node.placementChanged', () => {
        // A neighbor drag pins the content's width too; unpinned, it goes on filling the strip.
        if ((store.getPlacement(CONTENT_ID)?.size as { w?: number } | undefined)?.w !== undefined) {
          store.patchPlacement(CONTENT_ID, { size: {} });
        }
        const next = (store.getPlacement(SIDEBAR_ID)?.size as { w?: number } | undefined)?.w;
        if (typeof next !== 'number' || next === widthRef.current) return;
        widthRef.current = next;
        onWidthChangeRef.current?.(next);
        if (controlledRef.current) startTransition(bumpReported);
      }),
    [controlledRef, onWidthChangeRef, store],
  );

  const chrome = useMemo<ChromeMap>(
    () => ({
      sidebar: () => <div className={sidebarClassName}>{sidebar}</div>,
      content: () => <div className={contentClassName}>{children}</div>,
    }),
    [sidebar, children, sidebarClassName, contentClassName],
  );

  return (
    // Boxless, so the zone is laid out in the parent as before; it is there to be measured from before the strip
    // lays out its first pane.
    <div ref={frameRef} className="lk-split__frame">
      <Provider store={store}>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Container
            parentId={ZONE_ID}
            chrome={chrome}
            className={className ? `lk-split windease-zone ${className}` : 'lk-split windease-zone'}
            affordances
            viewport={viewport}
          />
        </StrategyRegistryProvider>
      </Provider>
    </div>
  );
}
