import { TOKEN_MANIFEST } from '@weasel-js/theme';

/** Every token the theme lists, which a vars report resolves whether or not a stylesheet references it. */
export const THEME_TOKENS: readonly string[] = TOKEN_MANIFEST.map((token) => token.name);
