/** The names a WGSL program is written through. */
import { CUSTOM_KIT_WGSL_NAMES } from './wgsl/customPrelude';
import { EFFECT_KIT_WGSL_NAMES } from './wgsl/effectPrelude';
import { PAINT_KIT_WGSL_NAMES } from './wgsl/paintPrelude';
import { reflectWgsl } from './wgslReflect';

/** The kit names a draw sets, and what the custom, effect and paint preludes call them. */
export const KIT_WGSL_ALIASES: Readonly<Record<string, string>> = {
  ...CUSTOM_KIT_WGSL_NAMES, ...EFFECT_KIT_WGSL_NAMES, ...PAINT_KIT_WGSL_NAMES,
};

/** Every name a registered WGSL module may be written through, as a GL program's are its declared uniforms: the
 *  kit names the preludes alias, each member of a uniform it binds, and each texture, a `name_N` texture under
 *  its array's `name` as well. */
export function wgslUniformNames(code: string): string[] {
  const names = new Set(Object.keys(KIT_WGSL_ALIASES));
  const { structs, bindings } = reflectWgsl(code, { standardLayout: true });
  for (const b of bindings) {
    if (b.kind === 'uniform') {
      for (const m of structs.get(b.struct!)?.members ?? []) names.add(m.name);
    } else if (b.kind === 'texture') {
      names.add(b.name);
      const slot = /^(\w+)_\d+$/.exec(b.name);
      if (slot) names.add(slot[1]);
    }
  }
  return [...names];
}
