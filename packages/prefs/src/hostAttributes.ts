import { claimAttribute } from '@weasel-js/react';
import { createPart, type Claim } from '@weasel-js/registry';

/** The attributes one owner sets on a host others may set too. See {@link claimAttributes}. */
export interface AttributeClaims {
  /** Set this owner's values and let go of names omitted since its last write. */
  write(attributes: Record<string, string>): void;
  /** Lets go of every attribute this owner set. */
  release(): void;
}

type Owner = { values: Map<string, string> };
const claimsOn = createPart((_host: Element) => ({
  owners: [] as Owner[],
  claims: new Map<string, Claim<string>>(),
}));

/** The newest mounted owner with an attribute supplies its value, in the same order as the CSS bridge sheets. */
export function claimAttributes(host: Element): AttributeClaims {
  const { owners, claims } = claimsOn(host);
  const owner: Owner = { values: new Map() };
  owners.push(owner);
  let active = true;
  const reconcile = (name: string): void => {
    let value: string | undefined;
    for (let index = owners.length - 1; index >= 0 && value === undefined; index--) {
      value = owners[index]!.values.get(name);
    }
    const claim = claims.get(name);
    if (value === undefined) {
      claims.delete(name);
      claim?.release();
    } else if (claim) claim.set(value);
    else claims.set(name, claimAttribute(host, name, value));
  };
  return {
    write(attributes) {
      if (!active) return;
      const previous = owner.values;
      owner.values = new Map(Object.entries(attributes));
      for (const [name, value] of previous) if (owner.values.get(name) !== value) reconcile(name);
      for (const name of owner.values.keys()) if (!previous.has(name)) reconcile(name);
    },
    release() {
      if (!active) return;
      active = false;
      owners.splice(owners.indexOf(owner), 1);
      for (const name of owner.values.keys()) reconcile(name);
      owner.values.clear();
    },
  };
}
