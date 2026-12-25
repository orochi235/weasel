/** Encode a string for the URL fragment. A lone surrogate, which the encoding has no form for, is written as
 *  U+FFFD, with a warning. */
export function encodeUrlHash(value: string): string {
  const whole = value.replace(LONE_SURROGATE, '\ufffd');
  if (whole !== value) console.warn('[storage] a URL fragment holds a lone surrogate; it is written as U+FFFD');
  return btoa(encodeURIComponent(whole));
}

const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;

/** Decode a URL fragment written by `encodeUrlHash`, percent-encoded or not, or `null` if it is
 *  malformed. An empty fragment reads as the empty string `encodeUrlHash` writes for one. */
export function decodeUrlHash(hash: string): string | null {
  try {
    // Base64 has no `%`, so one means something percent-encoded the fragment on the way.
    const text = atob(hash.includes('%') ? decodeURIComponent(hash) : hash);
    // `encodeUrlHash` writes only what `encodeURIComponent` does: any other byte is an anchor that happens to be base64.
    return ENCODED.test(text) ? decodeURIComponent(text) : null;
  } catch {
    return null;
  }
}

/** Everything `encodeURIComponent` writes. */
const ENCODED = /^[A-Za-z0-9\-_.!~*'()%]*$/;
