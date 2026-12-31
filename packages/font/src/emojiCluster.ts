const EMOJI = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|\p{Extended_Pictographic}\p{Grapheme_Extend}*\u200D\p{Extended_Pictographic}|[0-9#*]\uFE0F?\u20E3|\uFE0F\u20E3/u;

/** The first code point that is an emoji by default (U+231A WATCH). */
const FIRST_DEFAULT_EMOJI = 0x231a;

/**
 * Whether to probe a grapheme cluster for color emoji rendering: it holds a
 * default emoji, a pictograph with U+FE0F, pictographs joined by U+200D, or a
 * keycap (with or without U+FE0F), and no U+FE0E asking for text.
 */
export function hasEmojiPresentation(cluster: string): boolean {
  if (cluster.length === 1 && cluster.charCodeAt(0) < FIRST_DEFAULT_EMOJI) return false;
  return EMOJI.test(cluster) && !cluster.includes('\uFE0E');
}
