import { setOwn } from '@weasel-js/registry';
import type { RawToken } from '../../model/dtcg/types.ts';
import { listedSteps } from '../settling/steps.ts';
import type { Issue, Layer, Provenance } from '../types.ts';

/** The tokens one `derive` produces, where each came from, and the names whose production failed. */
export interface TokenSink {
  readonly tokens: Record<string, RawToken>;
  readonly provenance: Record<string, Provenance>;
  /** Names whose production was attempted and failed at this selection. */
  readonly failed: Set<string>;
  /** Add `entry`'s token; reports a name some earlier entry already produced, keeps that one, and returns false. */
  put(name: string, token: RawToken, layer: Layer, entry: string, rule: string): boolean;
  /**
   * `steps`, when they settled, are this selection's; otherwise every step the entry could declare is exempt, an item
   * naming a seed read as its value in `seeds`.
   */
  failEntry(name: string, entry: unknown, steps: readonly string[] | undefined, seeds: Readonly<Record<string, number | string>>): void;
}

export function createTokenSink(issues: Issue[]): TokenSink {
  const tokens: Record<string, RawToken> = {};
  const provenance: Record<string, Provenance> = {};
  const failed = new Set<string>();
  const producer = new Map<string, string>();
  return {
    tokens,
    provenance,
    failed,
    put(name, token, layer, entry, rule) {
      const path = `${layer}.${entry}`;
      const earlier = producer.get(name);
      if (earlier !== undefined) {
        issues.push({ kind: 'invalid', path, message: `"${name}" is already produced by ${earlier}` });
        return false;
      }
      producer.set(name, path);
      setOwn(tokens, name, token);
      setOwn(provenance, name, { layer, entry, rule, pinned: false });
      return true;
    },
    failEntry(name, entry, steps, seeds) {
      for (const step of steps ?? listedSteps(entry, seeds)) failed.add(`${name}-${step}`);
    },
  };
}
