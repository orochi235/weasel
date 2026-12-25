import { createReflectable, type Registrant } from '@weasel-js/registry';
import { useEffect, useRef } from 'react';

const TITLE = 'document.title';

/** The titles mounted shells ask for, newest live. One stack for the page, since the page has one title. */
const titles = createReflectable<string>({ name: 'document titles', layered: true });
/** The page's title from before the first claim, put back when the last one is released. */
let untitled: string | null = null;

function show(): void {
  const live = titles.get(TITLE);
  if (live !== undefined) document.title = live;
  else if (untitled !== null) {
    document.title = untitled;
    untitled = null;
  }
}

/**
 * Holds `title` as `document.title` while the caller is mounted. Of several callers the newest holds it; releasing
 * that one hands it to the next still mounted, and the last release puts back the title from before the first. A new
 * `title` changes the caller's claim where it stands, so a covered caller retitled does not take the title over.
 * `undefined` claims nothing.
 */
export function useDocumentTitle(title: string | undefined): void {
  const claim = useRef<Registrant<string> | undefined>(undefined);
  const latest = useRef(title);
  latest.current = title;
  const claiming = title !== undefined;
  useEffect(() => {
    const title = latest.current;
    if (!claiming || title === undefined) return;
    if (!titles.has(TITLE)) untitled = document.title;
    titles.push(TITLE, title);
    claim.current = titles.stack(TITLE).at(-1);
    show();
    return () => {
      // The claim as it stands now: a retitle replaced the one `push` made, whose own release no longer finds it.
      if (claim.current) titles.release(TITLE, claim.current);
      claim.current = undefined;
      show();
    };
  }, [claiming]);
  useEffect(() => {
    if (title === undefined || !claim.current || claim.current.value === title) return;
    claim.current = titles.replace(TITLE, claim.current, title);
    show();
  }, [title]);
}
