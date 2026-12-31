import { useLatest } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import { useEffect, useRef } from 'react';

/** One mounted owner's claim on its document's title. */
interface TitleClaim {
  text: string;
}

/** A document's live title claims, oldest first, and the title it had before the first of them. */
interface TitleClaims {
  live: TitleClaim[];
  original: string;
}

const claimsOf = createPart((_doc: Document): TitleClaims => ({ live: [], original: '' }));

function setTitle(doc: Document, text: string): void {
  doc.title = text;
}

/**
 * Sets `document.title` to `title` while the caller is mounted with one; `undefined` claims nothing. Every claim on a
 * document is kept in order: the newest live one is the title shown, releasing an older one changes nothing, and
 * releasing the last puts back the title the document had before the first. A change of `title` updates its claim in
 * place, without moving it up the order.
 */
export function useDocumentTitle(
  title: string | undefined,
  doc: Document | null = globalThis.document,
): void {
  const latest = useLatest(title);
  const claim = useRef<TitleClaim | null>(null);
  const claiming = title !== undefined;

  useEffect(() => {
    const text = latest.current;
    if (!doc || !claiming || text === undefined) return;
    const claims = claimsOf(doc);
    if (claims.live.length === 0) claims.original = doc.title;
    const mine: TitleClaim = { text };
    claims.live.push(mine);
    claim.current = mine;
    setTitle(doc, text);
    return () => {
      claim.current = null;
      const wasShown = claims.live.at(-1) === mine;
      claims.live = claims.live.filter((c) => c !== mine);
      if (!wasShown) return;
      setTitle(doc, claims.live.at(-1)?.text ?? claims.original);
    };
  }, [claiming, doc, latest]);

  useEffect(() => {
    const mine = claim.current;
    if (!doc || !mine || title === undefined || mine.text === title) return;
    mine.text = title;
    if (claimsOf(doc).live.at(-1) === mine) setTitle(doc, title);
  }, [doc, title]);
}
