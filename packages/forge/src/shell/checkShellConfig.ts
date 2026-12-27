import { getOwn } from '@weasel-js/registry';
import { FOLLOW_APP, FOLLOW_LAB, type GlobalDeclarations } from './globals';

/** Throws on a shell config's `globals` or `loupe` naming something that is not there. */
export function checkShellConfig(globals: GlobalDeclarations | undefined, modeGlobal: string | undefined): void {
  const declared = globals ?? {};
  for (const [key, declaration] of Object.entries(declared)) {
    if (key === '') throw new Error('forge: defineShellConfig global "" has no name; a global\'s key names its pin.');
    if (key.includes('.')) {
      throw new Error(`forge: defineShellConfig global ${JSON.stringify(key)} contains the pin path separator ".".`);
    }
    const at = `forge: defineShellConfig globals.${key}`;
    const values = new Set<string>();
    for (const { value } of declaration.options) {
      if (values.has(value)) throw new Error(`${at} has duplicate option value ${JSON.stringify(value)}.`);
      values.add(value);
    }
    if (values.has(FOLLOW_LAB)) {
      throw new Error(`${at} offers the value '${FOLLOW_LAB}', which a trial's pin uses to mean "follow the lab". Name the option something else.`);
    }
    if (declaration.follows !== undefined && values.has(FOLLOW_APP)) {
      throw new Error(`${at} offers the value '${FOLLOW_APP}', which a declaration that \`follows\` the chrome uses to mean "follow the app's chrome". Name the option something else.`);
    }
    const followsApp = declaration.follows !== undefined && declaration.default === FOLLOW_APP;
    if (!values.has(declaration.default) && !followsApp) {
      const offered = Array.from(values, (value) => JSON.stringify(value)).join(', ');
      throw new Error(`${at}.default is ${JSON.stringify(declaration.default)}, which none of its options offers (${offered}).`);
    }
    if (declaration.follows === undefined && declaration.options.every((option) => option.disabled)) {
      throw new Error(`${at} disables every option, so the lab has no value to hold. Enable one, or leave the global out.`);
    }
    const { under } = declaration;
    if (under === undefined) continue;
    const parent = getOwn(declared, under);
    if (!parent) throw new Error(`${at}.under names ${JSON.stringify(under)}, which is not a declared global.`);
    if (parent.under !== undefined) {
      throw new Error(
        `${at}.under names ${JSON.stringify(under)}, which is itself under ${JSON.stringify(parent.under)}; the toolbar nests one level only, so name a top-level global.`,
      );
    }
  }
  if (modeGlobal !== undefined && !Object.hasOwn(declared, modeGlobal)) {
    throw new Error(`forge: defineShellConfig loupe.modeGlobal names ${JSON.stringify(modeGlobal)}, which is not a declared global.`);
  }
}
