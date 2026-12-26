/** Which of a clip's track names move an element's transform. */
import { isCssTransformType } from '../cssAnimation/cssTransformTrack';
import { NEUTRAL, transformTypeOf } from '../smil/smilValues';

/** `<id>.transform.<type>` split where `<type>` is one a transform target takes, or such a type's `<type>.<n>`, as an
 *  id may hold dots, `.transform.` included. */
export function transformSplit(name: string): { id: string; type: string } | null {
  for (let at = name.lastIndexOf('.transform.'); at > 0; at = name.lastIndexOf('.transform.', at - 1)) {
    const type = name.slice(at + 11);
    const base = transformTypeOf(type);
    const smil = Object.hasOwn(NEUTRAL, base) && (base === type || Number(type.slice(base.length + 1)) >= 2);
    if (smil || isCssTransformType(type)) return { id: name.slice(0, at), type };
  }
  return null;
}
