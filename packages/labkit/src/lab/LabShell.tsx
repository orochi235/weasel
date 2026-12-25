import { type ReactNode, useLayoutEffect, useState } from 'react';
import type { LabMode } from '../state/types';
import { LabRoot } from './LabRoot';
import type { LabPage } from './LabSwitcher';
import { LabSwitcher } from './LabSwitcher';
import { useDocumentTitle } from './useDocumentTitle';

/** Props for `<LabShell>`. */
export interface LabShellProps {
  title: string;
  children: ReactNode;
  /** Optional content rendered into the header (e.g., action buttons). */
  header?: ReactNode;
  /** Render the header bar — the title and `header`. Default `true`; `false`
   *  leaves the body and the footer, for a shell that sits inside a page with
   *  a title of its own. */
  bar?: boolean;
  /** A menu bar drawn in the header after the title, and only with it. */
  menuBar?: ReactNode;
  /** Optional content rendered into the footer. */
  footer?: ReactNode;
  /** Color mode. "auto" (default) follows prefers-color-scheme. Unread inside an app's own `ThemeProvider`,
   *  whose mode then holds. */
  mode?: LabMode;
  /** The project's other labs. Given two or more, the title becomes the way
   *  to reach them; given none, it stays a plain heading. */
  pages?: readonly LabPage[];
  /** The path the switcher reads to mark the open page. Defaults to the
   *  current location; a relative one resolves against the document's base,
   *  as a link to it would. */
  path?: string;
  /** Set as `document.title` while the shell is mounted. Of several titled shells or labs mounted, the newest holds
   *  the title; unmounting it hands the title to the next still mounted, and the last one out restores the title
   *  from before the first. Changing it on a shell another covers changes what that shell will show, not the title.
   *  Omitted, the document's title is left alone. */
  documentTitle?: string;
}

/** Whether React draws anything for `node`: `0` is content, while `null`, `undefined`, a boolean and `''` are not. */
const drawn = (node: ReactNode): boolean =>
  node !== null && node !== undefined && typeof node !== 'boolean' && node !== '';

const px = (value: string): number => Number.parseFloat(value) || 0;

/** Whether `el` is its document's page: as tall as its window and as wide as the body's content box. */
function fillsPage(el: HTMLElement): boolean {
  const doc = el.ownerDocument;
  const win = doc.defaultView;
  const body = doc.body;
  if (!win || !body || el.offsetHeight <= 0) return false;
  const style = win.getComputedStyle(body);
  const content = body.clientWidth - px(style.paddingLeft) - px(style.paddingRight);
  return Math.abs(el.offsetHeight - win.innerHeight) < 1 && Math.abs(el.offsetWidth - content) < 1;
}

/** Whether `el`, while `on`, is its document's page ({@link fillsPage}), kept current as it, the body or the window
 *  resizes. */
function usePageShell(el: HTMLElement | null, on: boolean): boolean {
  const [page, setPage] = useState(false);
  useLayoutEffect(() => {
    if (!el || !on) return;
    // The shell's own window, which need not be this script's.
    const win = el.ownerDocument.defaultView;
    const measure = () => setPage(fillsPage(el));
    measure();
    // Becoming the page moves the body's margin, which resizes everything under it: judged inside the observer's
    // delivery, that resize would land in the same delivery and leave its notifications undelivered. So a resize is
    // judged in a task of its own, after the delivery ends.
    let pending: ReturnType<typeof setTimeout> | undefined;
    const later = () => {
      if (pending === undefined)
        pending = setTimeout(() => {
          pending = undefined;
          measure();
        }, 0);
    };
    const observer = win?.ResizeObserver ? new win.ResizeObserver(later) : null;
    observer?.observe(el);
    observer?.observe(el.ownerDocument.body);
    win?.addEventListener('resize', later);
    return () => {
      observer?.disconnect();
      win?.removeEventListener('resize', later);
      clearTimeout(pending);
    };
  }, [el, on]);
  return on && page;
}

/** Page frame for a lab: a titled header, a body, and an optional footer,
 *  themed for the resolved color mode. Presentational only — use `<Lab>` when
 *  the trial runtime is wanted too. */
export function LabShell({
  title,
  children,
  header,
  bar = true,
  menuBar,
  footer,
  mode = 'auto',
  pages,
  path,
  documentTitle,
}: LabShellProps) {
  useDocumentTitle(documentTitle);

  // A shell with its bar that is the page takes the body's margin away (Lab.less); one in a panel, a sized box or
  // a page of its own leaves it. A shell without its bar never takes it.
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const page = usePageShell(root, bar);
  const className = bar
    ? page
      ? 'lk-shell lk-shell--page'
      : 'lk-shell'
    : 'lk-shell lk-shell--bare';

  return (
    <LabRoot ref={setRoot} mode={mode} className={className}>
      {bar && (
        <header className="lk-shell-header">
          {pages && pages.length > 0 ? (
            <LabSwitcher title={title} pages={pages} path={path} className="lk-shell-title" />
          ) : (
            <h1 className="lk-shell-title">{title}</h1>
          )}
          {drawn(menuBar) && <div className="lk-shell-menubar">{menuBar}</div>}
          {drawn(header) && <div className="lk-shell-header-actions">{header}</div>}
        </header>
      )}
      <main className="lk-shell-body">{children}</main>
      {drawn(footer) && <footer className="lk-shell-footer">{footer}</footer>}
    </LabRoot>
  );
}
