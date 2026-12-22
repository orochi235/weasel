/** `glsl` with its comments taken out, each line ending where it did, so a
 *  compile error still names the line the author wrote. */
export function stripComments(glsl: string): string {
  let stripped = '';
  for (let k = 0; k < glsl.length; k++) {
    if (glsl[k] === '/' && glsl[k + 1] === '/') {
      while (k < glsl.length && glsl[k] !== '\n') k++;
      stripped += '\n';
    } else if (glsl[k] === '/' && glsl[k + 1] === '*') {
      const end = glsl.indexOf('*/', k + 2);
      const comment = glsl.slice(k, end < 0 ? glsl.length : end);
      stripped += ' ' + '\n'.repeat(comment.split('\n').length - 1);
      k = end < 0 ? glsl.length : end + 1;
    } else {
      stripped += glsl[k];
    }
  }
  return stripped;
}
