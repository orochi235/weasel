import type { AffordanceClaim } from '@weasel-js/routing';

export function affordanceClaim(claim: AffordanceClaim): AffordanceClaim {
  if (claim.strength !== 'exclusive') return { strength: 'shared' };
  const { claimedKinds } = claim;
  return { strength: 'exclusive', ...(claimedKinds === undefined ? {} : { claimedKinds }) };
}
