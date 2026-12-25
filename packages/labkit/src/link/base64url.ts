const ALPHABET = /^[A-Za-z0-9_-]*$/;

/** `bytes` as unpadded base64url (RFC 4648 §5), which a URL carries unescaped. */
export function toBase64url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The bytes unpadded or padded base64url `text` holds, or `null` when it is not base64url. Padding,
 *  where there is any, is exactly what completes the last group of four. */
export function fromBase64url(text: string): Uint8Array | null {
  const bare = text.replace(/=+$/, '');
  const tail = bare.length % 4;
  const pad = text.length - bare.length;
  if (!ALPHABET.test(bare) || tail === 1) return null;
  if (pad > 0 && (tail === 0 || pad !== 4 - tail)) return null;
  const bin = atob(bare.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
