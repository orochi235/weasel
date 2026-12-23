import { getOwn } from '@weasel-js/registry';

/** The font-size keywords as lengths. `1rem` stands in for `medium`: no length in CSS reads the reader's default size. */
const KEYWORD_SIZES: Readonly<Record<string, string>> = {
  inherit: '1em', unset: '1em', larger: '1.2em', smaller: 'calc(1em / 1.2)', initial: '1rem',
  'xx-small': 'calc(9rem / 16)', 'x-small': '0.625rem', small: 'calc(13rem / 16)', medium: '1rem',
  large: '1.125rem', 'x-large': '1.5rem', 'xx-large': '2rem', 'xxx-large': '3rem',
};

/** A style's `fontSize` as a length or percentage that `calc()` can scale. */
export function scalableFontSize(size: string | number): string {
  if (typeof size === 'number') return `${size}px`;
  return getOwn(KEYWORD_SIZES, size.trim().toLowerCase()) ?? size;
}
