import { createClaims, createPart, type Claim, type Claims } from '@weasel-js/registry';

interface Held { value: string }

/** One attribute while claimed: who claims it, the value to give back, and the value the claims last wrote. Any other
 *  value on the element was written by someone else since. */
interface ClaimedAttribute {
  readonly claims: Claims<Held>;
  before: string | null;
  wrote: string | null;
}

const claimedOn = createPart((_el: Element) => new Map<string, ClaimedAttribute>());

const XHTML = 'http://www.w3.org/1999/xhtml';

/** The attribute `name` addresses on `el`: an HTML element in an HTML document folds ASCII case, as `getAttribute` and
 *  `setAttribute` do there, so `INERT` and `inert` are one attribute and share one claim stack. */
function attributeName(el: Element, name: string): string {
  const html = el.namespaceURI === XHTML && el.ownerDocument.contentType === 'text/html';
  return html ? name.replace(/[A-Z]+/g, (c) => c.toLowerCase()) : name;
}

function write(el: Element, name: string, value: string | null): void {
  if (value === null) el.removeAttribute(name);
  else if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

/**
 * Sets `name` on `el` to the newest claim's value, for an attribute several owners set at once, as two dialogs each
 * making the page `inert` do. Releasing the newest shows the one beneath, and releasing the last puts back what `el`
 * had before the first.
 *
 * A value something else writes while the attribute is claimed stands until a claim is next made, changed or raised
 * to the newest. A release leaves it alone, and a claim written over it gives it back in the end. One equal to the claim's own
 * cannot be told from it.
 */
export function claimAttribute(el: Element, spelled: string, value: string): Claim<string> {
  const name = attributeName(el, spelled);
  const byName = claimedOn(el);
  let attribute = byName.get(name);
  if (!attribute) {
    const before = el.getAttribute(name);
    attribute = { claims: createClaims<Held>(), before, wrote: before };
    byName.set(name, attribute);
  }
  const at = attribute;
  let held: Held = { value };
  let standing = true;
  const claim = at.claims.claim(held);

  /** Write this claim's value, when it is the newest. */
  const show = (): void => {
    if (at.claims.current() !== held) return;
    const now = el.getAttribute(name);
    if (now !== at.wrote) at.before = now;
    at.wrote = held.value;
    write(el, name, held.value);
  };
  show();

  return {
    set(next) {
      if (!standing || held.value === next) return;
      held = { value: next };
      claim.set(held);
      show();
    },
    raise() {
      if (!standing || at.claims.current() === held) return;
      claim.raise();
      show();
    },
    release() {
      if (!standing) return;
      standing = false;
      const newest = at.claims.current() === held;
      claim.release();
      if (!newest) return;
      const left = el.getAttribute(name) !== at.wrote;
      const under = at.claims.current();
      if (!under) byName.delete(name);
      if (left) return;
      at.wrote = under ? under.value : at.before;
      write(el, name, at.wrote);
    },
  };
}
