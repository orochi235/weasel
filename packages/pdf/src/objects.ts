import { latin1Bytes as latin1 } from './latin1';
import { num } from './num';

export class PdfName {
  constructor(readonly value: string) {}
}
export class PdfRef {
  constructor(readonly id: number) {}
}
export class PdfText {
  constructor(readonly value: string) {}
}
export class PdfBytes {
  constructor(readonly value: Uint8Array) {}
}
/** A number written to `decimals` places rather than `num`'s four. */
export class PdfReal {
  constructor(readonly value: number, readonly decimals: number) {}
}

export type PdfValue =
  | number
  | boolean
  | null
  | PdfName
  | PdfRef
  | PdfText
  | PdfBytes
  | PdfReal
  | readonly PdfValue[]
  | PdfDict;
export interface PdfDict {
  readonly [key: string]: PdfValue | undefined;
}

/** Serializes as `/n`, escaping delimiters and anything outside printable ASCII as `#xx`. */
export function name(n: string): PdfName {
  return new PdfName(n);
}
/** Serializes as `(…)` when ASCII-safe, else as UTF-16BE hex with a byte-order mark. */
export function text(s: string): PdfText {
  return new PdfText(s);
}
/** Serializes as `<hex>`. */
export function bytes(b: Uint8Array): PdfBytes {
  return new PdfBytes(b);
}

const hex2 = (b: number) => b.toString(16).toUpperCase().padStart(2, '0');

function writeName(n: string): string {
  let out = '/';
  for (const b of new TextEncoder().encode(n)) {
    const ch = String.fromCharCode(b);
    out += b < 33 || b > 126 || '#()<>[]{}/%'.includes(ch) ? `#${hex2(b)}` : ch;
  }
  return out;
}

function writeText(s: string): string {
  if (/^[\x20-\x7e]*$/.test(s)) return `(${s.replace(/[\\()]/g, '\\$&')})`;
  let out = '<FEFF';
  for (let i = 0; i < s.length; i++) out += s.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0');
  return `${out}>`;
}

function write(v: PdfValue): string {
  if (v === null) return 'null';
  if (typeof v === 'number') return num(v);
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (v instanceof PdfName) return writeName(v.value);
  if (v instanceof PdfRef) return `${v.id} 0 R`;
  if (v instanceof PdfText) return writeText(v.value);
  if (v instanceof PdfReal) return num(v.value, v.decimals);
  if (v instanceof PdfBytes) return `<${Array.from(v.value, hex2).join('')}>`;
  if (Array.isArray(v)) return `[${(v as readonly PdfValue[]).map(write).join(' ')}]`;
  return writeDict(v as PdfDict);
}

/** `d` as PDF syntax, for a dictionary written inline in a content stream. */
export function writeDict(d: PdfDict): string {
  const parts: string[] = [];
  for (const [k, v] of Object.entries(d)) if (v !== undefined) parts.push(`${writeName(k)} ${write(v)}`);
  return `<<${parts.join(' ')}>>`;
}

export type Deflater = (data: Uint8Array) => Promise<Uint8Array>;

export class PdfObjects {
  private readonly bodies: (Uint8Array | undefined)[] = [];
  private readonly pending: { ref: PdfRef; dict: PdfDict; data: Uint8Array }[] = [];

  alloc(): PdfRef {
    this.bodies.push(undefined);
    return new PdfRef(this.bodies.length);
  }

  set(ref: PdfRef, value: PdfValue): void {
    this.bodies[ref.id - 1] = latin1(write(value));
  }

  /** Writes `/Length` itself; the caller passes the already-encoded bytes. */
  stream(ref: PdfRef, dict: PdfDict, data: Uint8Array): void {
    const head = latin1(`${writeDict({ ...dict, Length: data.length })}\nstream\n`);
    const tail = latin1('\nendstream');
    const out = new Uint8Array(head.length + data.length + tail.length);
    out.set(head, 0);
    out.set(data, head.length);
    out.set(tail, head.length + data.length);
    this.bodies[ref.id - 1] = out;
  }

  /** Like `stream`, but takes the raw bytes: `settle` compresses them (or not) before `serialize`. */
  streamDeflated(ref: PdfRef, dict: PdfDict, data: Uint8Array): void {
    // Written now so a bad number throws inside the command that made the stream.
    writeDict(dict);
    this.pending.push({ ref, dict, data });
  }

  /** How many objects are allocated, for `rollback`. */
  mark(): number {
    return this.bodies.length;
  }

  /** Forgets every object allocated since `mark` answered `at`, written or not; the next `alloc` takes the first
   *  id it frees. Whatever still holds a ref past `at` has to forget it too. */
  rollback(at: number): void {
    this.bodies.length = Math.min(this.bodies.length, at);
    // In place: there can be more streams than a call takes arguments, and their ids are in no order.
    let kept = 0;
    for (const p of this.pending) if (p.ref.id <= at) this.pending[kept++] = p;
    this.pending.length = kept;
  }

  /** Writes every `streamDeflated` stream, FlateDecode-compressed when `compress` is set. */
  async settle(compress: boolean, deflate: Deflater): Promise<void> {
    for (const { ref, dict, data } of this.pending.splice(0)) {
      if (compress) this.stream(ref, { ...dict, Filter: name('FlateDecode') }, await deflate(data));
      else this.stream(ref, dict, data);
    }
  }

  serialize(root: PdfRef, info?: PdfRef): Uint8Array {
    const chunks: Uint8Array[] = [];
    let offset = 0;
    const push = (c: Uint8Array) => {
      chunks.push(c);
      offset += c.length;
    };
    push(Uint8Array.of(...latin1('%PDF-1.7\n%'), 0xe2, 0xe3, 0xcf, 0xd3, 0x0a));
    const offsets: number[] = [];
    this.bodies.forEach((body, i) => {
      if (!body) throw new Error(`pdf: object ${i + 1} was allocated but never set`);
      offsets.push(offset);
      push(latin1(`${i + 1} 0 obj\n`));
      push(body);
      push(latin1('\nendobj\n'));
    });
    const xref = offset;
    let table = `xref\n0 ${this.bodies.length + 1}\n0000000000 65535 f \n`;
    for (const o of offsets) table += `${String(o).padStart(10, '0')} 00000 n \n`;
    const trailer = writeDict({ Size: this.bodies.length + 1, Root: root, Info: info });
    push(latin1(`${table}trailer\n${trailer}\nstartxref\n${xref}\n%%EOF\n`));
    const out = new Uint8Array(offset);
    let at = 0;
    for (const c of chunks) {
      out.set(c, at);
      at += c.length;
    }
    return out;
  }
}
