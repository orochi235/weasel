/** A dropped or pasted file's text, decoded as an XML reader decodes its bytes. */

/** `File.arrayBuffer()` via FileReader: jsdom ships `FileReader` but not `Blob.arrayBuffer`. */
function readFileBytes(file: File): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

const DECLARED = /^<\?xml\s[^>]*?\bencoding\s*=\s*["']([A-Za-z][\w.:-]*)["']/;

/** The encoding `bytes` are in: the first of these a `TextDecoder` knows, in order. The charset `type` names; a
 *  byte-order mark's; UTF-16 told by the zero byte beside a leading `<`, where a declaration cannot be read byte by
 *  byte; the XML declaration's, unless it names UTF-16, which bytes it could be read from as ASCII are not; UTF-8. */
function encodingOf(type: string, bytes: Uint8Array): string {
  const charset = /;\s*charset\s*=\s*"?([^";\s]+)/i.exec(type)?.[1];
  const bom = bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be'
    : bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
      : bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 'utf-8' : undefined;
  const wide = bytes[0] === 0x3c && bytes[1] === 0x00 ? 'utf-16le'
    : bytes[0] === 0x00 && bytes[1] === 0x3c ? 'utf-16be' : undefined;
  // A declaration's first `>` is its end, however far its white space puts it.
  const declared = DECLARED.exec(new TextDecoder('latin1').decode(bytes.subarray(0, bytes.indexOf(0x3e) + 1)))?.[1];
  for (const label of [charset, bom, wide, declared && !/^utf-?16/i.test(declared) ? declared : undefined]) {
    const known = label && knownEncoding(label);
    if (known) return known;
  }
  return 'utf-8';
}

/** The encoding a `TextDecoder` reads `label` as, or undefined where it knows no such label. */
function knownEncoding(label: string): string | undefined {
  try {
    return new TextDecoder(label).encoding;
  } catch {
    return undefined;
  }
}

/** `file`'s text, in the encoding {@link encodingOf} finds. */
export async function readFileText(file: File): Promise<string> {
  const bytes = await readFileBytes(file);
  return new TextDecoder(encodingOf(file.type, bytes)).decode(bytes);
}
