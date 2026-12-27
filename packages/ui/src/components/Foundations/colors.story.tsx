import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { TOKEN_MANIFEST } from '@weasel-js/theme';
import { toHexWithAlpha } from '../TokenPanel/color';
import { ModeScope } from './modeScope.story';
import { Section } from './section.story';
import { useThemeEdits } from './themeEdits.story';
import s from './Foundations.module.css';

/** Every color token the default theme declares, under the group the manifest files it in, in its order. */
const COLOR_TOKEN_GROUPS: { title: string; tokens: string[] }[] = (() => {
  const groups = new Map<string, string[]>();
  for (const entry of TOKEN_MANIFEST) {
    if (entry.type !== 'color' || entry.hook) continue;
    const tokens = groups.get(entry.group) ?? [];
    tokens.push(entry.name);
    groups.set(entry.group, tokens);
  }
  return [...groups].map(([title, tokens]) => ({ title, tokens }));
})();

function ThemedSwatch({ token, theme, edits }: { token: string; theme: 'dark' | 'light'; edits: number }): ReactElement {
  const ref = useRef<HTMLDivElement | null>(null);
  const [value, setValue] = useState('');
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // What the chip paints, which resolves a `currentColor` formula against this column's own text color.
    const cs = getComputedStyle(el);
    const painted = cs.backgroundColor;
    setValue(toHexWithAlpha(painted) !== null ? painted : cs.getPropertyValue(token).trim() || painted);
  }, [token, edits]);
  return (
    <ModeScope mode={theme} className={s.swatchPair}>
      <div ref={ref} className={s.swatchPairChip} style={{ background: `var(${token})` }} />
      <code className={s.swatchPairValue}>{toHexWithAlpha(value) ?? value.trim()}</code>
    </ModeScope>
  );
}

/** Every color token in night and day mode side by side, each value read from the live document. */
export function ColorsView(): ReactElement {
  const root = useRef<HTMLElement | null>(null);
  const edits = useThemeEdits(root);
  return (
    <Section ref={root} title="Color tokens">
      <p className={s.colorsIntro}>
        Every color token the theme declares, rendered side by side in night and day mode, each
        column forced to its mode. Hex values are read from the live document and read again when
        the theme, its variant, or its density changes, so a theme edit shows in both columns.
      </p>
      {COLOR_TOKEN_GROUPS.map((group) => (
        <div key={group.title} className={s.colorsGroup}>
          <h3 className={s.subhead}>{group.title}</h3>
          <div className={s.colorsTable}>
            <div className={`${s.colorsRow} ${s.colorsHeader}`}>
              <code className={s.colorsTokenHead}>token</code>
              <span className={s.colorsThemeHead}>night</span>
              <span className={s.colorsThemeHead}>day</span>
            </div>
            {group.tokens.map((tk) => (
              <div key={tk} className={s.colorsRow}>
                <code className={s.colorsToken}>{tk}</code>
                <ThemedSwatch token={tk} theme="dark" edits={edits} />
                <ThemedSwatch token={tk} theme="light" edits={edits} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </Section>
  );
}
