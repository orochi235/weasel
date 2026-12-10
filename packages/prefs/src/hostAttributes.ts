import { createPart } from '@weasel-js/registry';

/** One attribute's claims: each owner's value, in the order written, and the value the host had before the first. */
interface Claim {
  readonly owners: Map<object, string>;
  readonly before: string | null;
}

/**
 * Attributes several owners set on one element, as two `css` bridges on one root do. Each name shows the value of
 * whichever owner wrote it last and is still there, and returns to what the host had before any claim, a value
 * stamped at build time included, once the last owner of it lets go.
 */
const CLAIMS = createPart((_host: Element) => new Map<string, Claim>());

function show(host: Element, name: string, claim: Claim, byName: Map<string, Claim>): void {
  const last = [...claim.owners.values()].at(-1);
  if (last !== undefined) host.setAttribute(name, last);
  else {
    byName.delete(name);
    if (claim.before === null) host.removeAttribute(name);
    else host.setAttribute(name, claim.before);
  }
}

/** Sets `attributes` on `host` for `owner`, and drops any name `owner` set before that `attributes` leaves out. */
export function claimAttributes(host: Element, owner: object, attributes: Record<string, string>): void {
  const byName = CLAIMS(host);
  for (const [name, claim] of byName) {
    if (claim.owners.has(owner) && !Object.hasOwn(attributes, name)) {
      claim.owners.delete(owner);
      show(host, name, claim, byName);
    }
  }
  for (const [name, value] of Object.entries(attributes)) {
    let claim = byName.get(name);
    if (claim === undefined) byName.set(name, (claim = { owners: new Map(), before: host.getAttribute(name) }));
    claim.owners.delete(owner);
    claim.owners.set(owner, value);
    show(host, name, claim, byName);
  }
}

/** Lets go of every attribute `owner` set on `host`. */
export function releaseAttributes(host: Element, owner: object): void {
  claimAttributes(host, owner, {});
}
