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

/** The encoding `bytes` are in: the charset `type` names, else a byte-order mark's, else the XML declaration's,
 *  else UTF-8. One `TextDecoder` does not know reads as UTF-8. */
function encodingOf(type: string, bytes: Uint8Array): string {
  const charset = /;\s*charset\s*=\s*"?([^";\s]+)/i.exec(type)?.[1];
  const declared = DECLARED.exec(String.fromCharCode(...bytes.subarray(0, 256)))?.[1];
  const bom = bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be'
    : bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
      : bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 'utf-8' : undefined;
  const label = charset ?? bom ?? declared ?? 'utf-8';
  try {
    return new TextDecoder(label).encoding;
  } catch {
    return 'utf-8';
  }
}

/** `file`'s text, in the encoding {@link encodingOf} finds. */
export async function readFileText(file: File): Promise<string> {
  const bytes = await readFileBytes(file);
  return new TextDecoder(encodingOf(file.type, bytes)).decode(bytes);
}
