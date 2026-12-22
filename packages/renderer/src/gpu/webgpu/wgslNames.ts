import { getOwn } from '@weasel-js/registry';
/** The names a WGSL program is written through. */
import { CUSTOM_KIT_WGSL_NAMES } from './wgsl/customPrelude';
import { EFFECT_KIT_WGSL_NAMES } from './wgsl/effectPrelude';
import { PAINT_KIT_WGSL_NAMES } from './wgsl/paintPrelude';
import { reflectWgsl } from './wgslReflect';

/** The kit names a draw sets, and what the custom, effect and paint preludes call them. */
export const KIT_WGSL_ALIASES: Readonly<Record<string, string>> = {
  ...CUSTOM_KIT_WGSL_NAMES, ...EFFECT_KIT_WGSL_NAMES, ...PAINT_KIT_WGSL_NAMES,
};

export function declaredTextureName(textures: Pick<ReadonlySet<string>, 'has'>, name: string): string | undefined {
  const alias = getOwn(KIT_WGSL_ALIASES, name);
  return textures.has(name) ? name : alias && textures.has(alias) ? alias : undefined;
}

export function wgslTextureArrays(textures: ReadonlySet<string>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const name of textures) {
    const slot = /^(\w+)_(0|[1-9]\d*)$/.exec(name);
    if (!slot) continue;
    const base = slot[1];
    const index = Number(slot[2]);
    if (index === 0 || !textures.has(`${base}_0`) || declaredTextureName(textures, base)) continue;
    counts.set(base, Math.max(counts.get(base) ?? 0, index + 1));
  }
  return counts;
}

/** Every name a registered WGSL module may be written through, as a GL program's are its declared uniforms: the
 *  kit names the preludes alias, each member of a uniform it binds, and each texture, a `name_N` texture under
 *  its array's `name` as well. */
export function wgslUniformNames(code: string): string[] {
  const names = new Set(Object.keys(KIT_WGSL_ALIASES));
  const textures = new Set<string>();
  const { structs, bindings } = reflectWgsl(code, { standardLayout: true });
  for (const b of bindings) {
    if (b.kind === 'uniform') {
      for (const m of structs.get(b.struct!)?.members ?? []) names.add(m.name);
    } else if (b.kind === 'texture') {
      names.add(b.name);
      textures.add(b.name);
    }
  }
  for (const name of wgslTextureArrays(textures).keys()) names.add(name);
  return [...names];
}
