import { faceGeneration } from '@weasel-js/font';
import { textEngineGeneration } from '@weasel-js/text';

/**
 * What a glyph key's outline depends on beyond the key: the face its name points at, and the layout engines
 * (a shaper hands out the glyph paths). Caches keyed on a glyph drop what they hold when this moves.
 */
export function outlineGeneration(): string {
  return `${faceGeneration()}:${textEngineGeneration()}`;
}
