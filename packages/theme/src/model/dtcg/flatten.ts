import { setOwn } from '@weasel-js/registry';
import { ALPHA_EXT, isAlpha, isSafeTokenName, SCOPE_EXT, unsafeTokenName, type FlatTokens, type RawToken } from './types';
import { readDtcgValue } from './value';

interface DtcgToken {
  $value: unknown;
  $type?: unknown;
  $description?: string;
  $extensions?: Record<string, unknown>;
}

/** A `$type` as declared, or undefined when none is; anything but a string throws. */
function readType(raw: unknown, where: string): string | undefined {
  if (raw !== undefined && typeof raw !== 'string') throw new Error(`${where} has a $type that is not a string`);
  return raw;
}

const isToken = (v: unknown): v is DtcgToken =>
  typeof v === 'object' && v !== null && '$value' in v;

/**
 * Collapse a DTCG document into flat token names.
 *
 * Groups exist only to carry `$type`; they contribute nothing to the name, so
 * `color.fg-muted` becomes `fg-muted` and in turn `--wzl-fg-muted`. This shape
 * is forced by the token set: `--wzl-accent` and `--wzl-accent-base` are both
 * real tokens, and DTCG forbids a token that is also a group. Anything else
 * under a type group, a nested group included, throws rather than drop its tokens.
 */
export function flattenTokens(doc: Record<string, unknown>): FlatTokens {
  const out: FlatTokens = {};
  if (isToken(doc)) throw new Error('The document root is a token; tokens sit directly under a type group');

  for (const [groupName, group] of Object.entries(doc)) {
    if (groupName.startsWith('$')) continue;
    if (typeof group !== 'object' || group === null || Array.isArray(group)) {
      throw new Error(`Top-level entry "${groupName}" is not a type group`);
    }
    if (isToken(group)) throw new Error(`Top-level entry "${groupName}" is a token; tokens sit directly under a type group`);

    const g = group as Record<string, unknown>;
    const groupType = readType(g.$type, `Group "${groupName}"`);

    for (const [leaf, node] of Object.entries(g)) {
      if (leaf.startsWith('$')) continue;
      if (!isToken(node)) {
        const what = typeof node === 'object' && node !== null && !Array.isArray(node) ? 'a nested group' : 'not a token';
        throw new Error(`"${groupName}.${leaf}" is ${what}; tokens sit directly under their type group`);
      }

      const type = readType(node.$type, `Token "${leaf}"`) ?? groupType;
      if (!type) {
        throw new Error(`Token "${leaf}" has no $type and its group "${groupName}" declares none`);
      }
      if (!isSafeTokenName(leaf)) throw new Error(unsafeTokenName(leaf));
      if (Object.hasOwn(out, leaf)) {
        throw new Error(`Duplicate token name "${leaf}" — leaf keys must be unique across type groups`);
      }

      if (node.$description !== undefined && typeof node.$description !== 'string') {
        throw new Error(`Token "${leaf}" has a $description that is not a string`);
      }
      const alphaRaw = node.$extensions?.[ALPHA_EXT];
      if (alphaRaw !== undefined && !isAlpha(alphaRaw)) throw new Error(`Token "${leaf}" has a ${ALPHA_EXT} that is not a number from 0 to 1`);
      const scopeRaw = node.$extensions?.[SCOPE_EXT];
      const scope = Array.isArray(scopeRaw) ? scopeRaw.filter((axis): axis is string => typeof axis === 'string') : undefined;
      const token: RawToken = {
        type,
        value: readDtcgValue(leaf, type, node.$value),
        alpha: alphaRaw,
        description: node.$description,
        ...(scope ? { scope } : {}),
      };
      setOwn(out, leaf, token);
    }
  }

  return out;
}
