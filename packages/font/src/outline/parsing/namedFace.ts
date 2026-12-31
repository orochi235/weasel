/**
 * Which face of a font file a PostScript name asks for: a member of a collection, a named instance of a variable
 * font, or an instance of one member. Everything is read from the raw `name` and `fvar` tables, so no member is cut
 * out or parsed but the one the name finds.
 */

import { fontMembers, type FontMember } from '../container/sfnt';
import { decodeName, isWide, languageTags, type NameRecord, nameRecordCount, nameRecords } from '../container/nameTable';
import { type Coordinates, type FvarInstance, readInstances } from '../variation/coordinates';

/** One font's own bytes, and where on its axes the face stands: `null` for the font as it is stored. */
export interface NamedFace {
  bytes: ArrayBuffer;
  coordinates: Coordinates | null;
  subfamilyNameID?: number;
}

/** The names a variable font's instance answers to, the most authoritative first; `null` where it has none of a kind. */
type InstanceNames = readonly [explicit: string | null, derived: string | null, macOS: string | null];

interface Candidate { member: FontMember; instance: FvarInstance; names: InstanceNames }

/** Counts what is read of a file against its size: members may share a table, which each would otherwise read again. */
type Spend = (amount: number) => void;

function budgetOf(file: ArrayBuffer): Spend {
  let left = file.byteLength * 4;
  return (amount) => {
    left -= amount;
    if (left < 0) throw new Error('the font is damaged: its instances and names, read once per member, outrun its size');
  };
}

/** `read`, called once for each key. */
function memo<K, V>(read: (key: K) => V): (key: K) => V {
  const held = new Map<K, V>();
  return (key) => {
    if (!held.has(key)) held.set(key, read(key));
    return held.get(key)!;
  };
}

const MACINTOSH = 1;
const WINDOWS = 3;
const US_ENGLISH = 0x409;

/**
 * 0 for US or unmarked English, 1 for another locale's, `null` for another language. A Windows language ID's low 10
 * bits name the language; IDs from 0x8000 on index the table's own language tags (`tags`), as a format 1 table's
 * Unicode and Windows records may.
 */
function englishRank(r: NameRecord, tags: readonly string[]): 0 | 1 | null {
  if (r.language >= 0x8000) {
    if (!isWide(r)) return null;
    const tag = (tags[r.language - 0x8000] ?? '').toLowerCase();
    return tag === 'en' || tag === 'en-us' ? 0 : tag.startsWith('en-') ? 1 : null;
  }
  if (r.platform !== WINDOWS || (r.language & 0x3ff) !== 0x09) return null;
  return r.language === US_ENGLISH ? 0 : 1;
}

/** Lower is better: English first, the US's before another locale's, and UTF-16 before the Macintosh encodings. */
function nameRank(r: NameRecord, tags: readonly string[]): number {
  const english = englishRank(r, tags);
  if (english !== null) return english;
  if (r.platform === MACINTOSH && r.language === 0) return 2;
  return isWide(r) ? 3 : 4;
}

/** Looks a name up by its ID, in English where the table has it. */
type NameOf = (id: number) => string | null;

function namesIn(table: DataView, spend: Spend): NameOf {
  spend(nameRecordCount(table));
  const byId = new Map<number, NameRecord[]>();
  for (const r of nameRecords(table)) {
    const held = byId.get(r.id);
    if (held) held.push(r);
    else byId.set(r.id, [r]);
  }
  const tags = languageTags(table);
  spend(tags.length);
  for (const records of byId.values()) records.sort((a, b) => nameRank(a, tags) - nameRank(b, tags));
  // Members sharing the table share this lookup, and each asks for the same IDs: a name is decoded and paid for once.
  return memo((id) => {
    for (const r of byId.get(id) ?? []) {
      spend(r.length + 1);
      const text = decodeName(table, r);
      if (text) return text;
    }
    return null;
  });
}

/** Letters and digits only, as a PostScript name derived from other names keeps them. */
const postScriptLetters = (s: string): string => s.replace(/[^A-Za-z0-9]/g, '');

/**
 * An instance is named by its own `postScriptNameID`, by the name Adobe Technical Note 5902 derives (the family
 * prefix, nameID 25 or else the family name, a hyphen and the subfamily, `SFPro-Bold`), or by macOS's form for a font
 * without either (the default's name, an underscore and the subfamily, `Skia-Regular_Bold`).
 */
function instanceNames(instance: FvarInstance, defaultName: string | null, prefix: string, nameOf: NameOf): InstanceNames {
  const subfamily = nameOf(instance.subfamilyNameID)?.trim();
  return [
    instance.postScriptNameID === null ? null : nameOf(instance.postScriptNameID),
    subfamily ? `${prefix}-${postScriptLetters(subfamily)}` : null,
    subfamily && defaultName ? `${defaultName}_${subfamily.split(/\s+/).join('-')}` : null,
  ];
}

/** Every named instance the variable fonts among `members` hold, in file order. */
function candidatesOf(file: ArrayBuffer, members: readonly FontMember[]): Candidate[] {
  const spend = budgetOf(file);
  const instancesIn = memo(readInstances);
  const namesOf = memo((table: DataView) => namesIn(table, spend));
  const seen = new Set<FontMember['tables']>();
  const out: Candidate[] = [];
  for (const member of members) {
    const { fvar, name } = member.tables;
    if (!fvar || seen.has(member.tables)) continue;
    seen.add(member.tables);
    const instances = instancesIn(fvar);
    spend(instances.length);
    const nameOf: NameOf = name ? namesOf(name) : () => null;
    const prefix = postScriptLetters(nameOf(25) ?? nameOf(16) ?? nameOf(1) ?? '');
    for (const instance of instances) {
      out.push({ member, instance, names: instanceNames(instance, member.name, prefix, nameOf) });
    }
  }
  return out;
}

/** `names` as a list for a message, cut to its first few. */
const listed = (names: readonly (string | null)[]): string => {
  const held = names.filter((n) => n !== null);
  return `${held.slice(0, 8).join(', ')}${held.length > 8 ? ', …' : ''}`;
};

function noFaceNamed(postScriptName: string, single: boolean, members: readonly FontMember[], candidates: readonly Candidate[]): Error {
  const instances = listed(candidates.map(({ names }) => names[0] ?? names[1]));
  if (single) {
    return new Error(`"${postScriptName}" names no instance of its variable font (default "${members[0]!.name ?? 'unnamed'}"`
      + `${instances ? `; it holds ${instances}` : ''})`);
  }
  return new Error(`no member of the font file is named "${postScriptName}" (it holds ${members.map((m) => m.name).join(', ')}`
    + `${instances ? `, and the instances ${instances}` : ''})`);
}

/**
 * The face of `file` that `postScriptName` names, or its first font as stored when that is absent. A font's own name
 * (nameID 6) wins, then each kind of {@link InstanceNames} in turn, each tried across the whole file before the next.
 * A single static font ignores the name. Throws when nothing answers to it.
 */
export function faceNamed(file: ArrayBuffer, postScriptName?: string): NamedFace {
  const { single, members } = fontMembers(file);
  const first = members[0]!;
  const stored = postScriptName === undefined || (single && !first.tables.fvar)
    ? first
    : members.find((m) => m.name === postScriptName);
  if (stored) return { bytes: stored.bytes(), coordinates: null };

  const candidates = candidatesOf(file, members);
  for (const kind of [0, 1, 2] as const) {
    const found = candidates.find(({ names }) => names[kind] === postScriptName);
    if (found) return {
      bytes: found.member.bytes(), coordinates: found.instance.coordinates, subfamilyNameID: found.instance.subfamilyNameID,
    };
  }
  throw noFaceNamed(postScriptName!, single, members, candidates);
}
