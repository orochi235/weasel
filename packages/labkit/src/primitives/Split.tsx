import { Fragment, isValidElement, type ReactNode, useRef } from 'react';
import { PaneStrip, type StripPane } from 'windease/react';
import { splitFloors, useZoneWidth } from './splitFloors';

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
  const hasSidebar = rendersSomething(sidebar);
  const [zoneWidth, frameRef] = useZoneWidth(viewport?.w);
  const floors = splitFloors(zoneWidth, hasSidebar, minWidth, contentMinWidth);
  // The width last reported, so that ending a drag reports nothing twice.
  const reported = useRef<number | null>(null);
  const report = (next: number | undefined) => {
    if (next === undefined || next === reported.current) return;
    reported.current = next;
    onWidthChange?.(next);
  };
  const sidebarPane: StripPane = {
    id: 'sidebar',
    title: label,
    size: defaultWidth,
    min: floors.sidebar,
    max: maxWidth,
    hidden: !hasSidebar,
    content: hasSidebar ? <div className={sidebarClassName}>{sidebar}</div> : null,
  };
  const contentPane: StripPane = {
    id: 'content',
    title: 'Content',
    fill: true,
    min: floors.content,
    content: <div className={contentClassName}>{children}</div>,
  };
  return (
    // Boxless, so the zone is laid out in the parent as before; it is there to be measured from before the strip
    // lays out its first pane.
    <div ref={frameRef} className="lk-split__frame">
      <PaneStrip
        id="lk-split"
        axis="x"
        className={className ? `lk-split ${className}` : 'lk-split'}
        panes={side === 'end' ? [contentPane, sidebarPane] : [sidebarPane, contentPane]}
        sizes={width === undefined ? undefined : { sidebar: width }}
        onSizing={(_, next) => report(next)}
        onSizesChange={() => {
          reported.current = null;
        }}
        viewport={viewport}
      />
    </div>
  );
}
