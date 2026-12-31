import type { FontStyle } from '../../fontStyle';
import type { FaceEmbedding } from './OutlineFace';
import { loadOutlineFace } from '../registering/outlineRegistry';

/**
 * The embeddable sfnt and glyph map of a registered outline face, once its
 * bytes have loaded. `null` when nothing is registered for the variant, the
 * load failed, or the face's parser has no sfnt behind it.
 *
 * It answers from the registration that holds the variant when a load settles:
 * one replaced while loading gives way to its replacement, and one replaced
 * after that still answers.
 */
export async function fontEmbedding(
  family: string, weight: number, style: FontStyle,
): Promise<FaceEmbedding | null> {
  return (await loadOutlineFace(family, { weight, style }))?.face?.embedding?.() ?? null;
}
