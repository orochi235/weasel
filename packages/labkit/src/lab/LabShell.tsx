import { type ReactNode, useState } from 'react';
import type { LabMode } from '../state/types';
import { LabRoot } from './LabRoot';
import type { LabPage } from './LabSwitcher';
import { LabSwitcher } from './LabSwitcher';
import { usePageMargin, usePageShell } from './pageShell';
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
  // A shell with its bar that is the page takes the body's margin away; one in a panel, a sized box or
  // a page of its own leaves it. A shell without its bar never takes it.
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  useDocumentTitle(documentTitle, root?.ownerDocument ?? null);
  const page = usePageShell(root, bar);
  usePageMargin(root, page);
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
