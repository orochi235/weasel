import { useLatest } from '@weasel-js/core';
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

/**
 * Sets `document.title` to `title` while the caller is mounted with one; `undefined` claims nothing. Every claim on a
 * document is kept in order: the newest live one is the title shown, releasing an older one changes nothing, and
 * releasing the last puts back the title the document had before the first. A change of `title` updates its claim in
 * place, without moving it up the order.
 */
export function useDocumentTitle(title: string | undefined): void {
  const latest = useLatest(title);
  const claim = useRef<TitleClaim | null>(null);
  const claiming = title !== undefined;

  useEffect(() => {
    const text = latest.current;
    if (!claiming || text === undefined) return;
    const doc = document;
    const claims = claimsOf(doc);
    if (claims.live.length === 0) claims.original = doc.title;
    const mine: TitleClaim = { text };
    claims.live.push(mine);
    claim.current = mine;
    doc.title = text;
    return () => {
      claim.current = null;
      const wasShown = claims.live.at(-1) === mine;
      claims.live = claims.live.filter((c) => c !== mine);
      if (!wasShown) return;
      doc.title = claims.live.at(-1)?.text ?? claims.original;
    };
  }, [claiming, latest]);

  useEffect(() => {
    const mine = claim.current;
    if (!mine || title === undefined || mine.text === title) return;
    mine.text = title;
    if (claimsOf(document).live.at(-1) === mine) document.title = title;
  }, [title]);
}
