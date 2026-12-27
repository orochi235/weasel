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

/** The labels of UTF-16 that say it is little-endian; a `TextDecoder` reads every other one but `utf-16be` as that too. */
const LITTLE_ENDIAN = /^(utf-16le|unicodefeff)$/i;

/** The encoding `bytes` are in: the first of these a `TextDecoder` knows, in order. The charset `type` names; a
 *  byte-order mark's; UTF-16 told by the zero byte beside a leading `<`, where a declaration cannot be read byte by
 *  byte; the XML declaration's, unless it names UTF-16, which bytes it could be read from as ASCII are not; UTF-8.
 *  A charset naming UTF-16 without its byte order takes the order the bytes show, little-endian where they show none. */
function encodingOf(type: string, bytes: Uint8Array): string {
  const charset = /;\s*charset\s*=\s*"?([^";\s]+)/i.exec(type)?.[1];
  const bom = bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be'
    : bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
      : bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 'utf-8' : undefined;
  const wide = bytes[0] === 0x3c && bytes[1] === 0x00 ? 'utf-16le'
    : bytes[0] === 0x00 && bytes[1] === 0x3c ? 'utf-16be' : undefined;
  const named = charset && knownEncoding(charset);
  if (named) return named === 'utf-16le' && !LITTLE_ENDIAN.test(charset) && (bom ?? wide) === 'utf-16be' ? 'utf-16be' : named;
  if (bom ?? wide) return (bom ?? wide)!;
  // A declaration's first `>` is its end, however far its white space puts it.
  const label = DECLARED.exec(new TextDecoder('latin1').decode(bytes.subarray(0, bytes.indexOf(0x3e) + 1)))?.[1];
  const declared = label && knownEncoding(label);
  return declared && !declared.startsWith('utf-16') ? declared : 'utf-8';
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
