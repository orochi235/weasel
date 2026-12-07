import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { TOKEN_MANIFEST } from '@weasel-js/theme';
import { toHexWithAlpha } from '../TokenPanel/color';
import { ModeScope } from './modeScope.story';
import { Section } from './section.story';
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

/** Counts theme changes: `applyTheme` restamps its element's `data-wzl-*` attributes on every application, and a
 *  stylesheet's text changes in `<head>`, where forge writes a CSS variable's override. */
function useThemeEdits(): number {
  const [edits, setEdits] = useState(0);
  useEffect(() => {
    const watch = new MutationObserver(() => setEdits((n) => n + 1));
    watch.observe(document.documentElement, {
      subtree: true,
      attributeFilter: ['data-wzl-theme', 'data-wzl-variant', 'data-wzl-mode', 'data-wzl-density', 'style', 'class'],
    });
    watch.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => watch.disconnect();
  }, []);
  return edits;
}

function ThemedSwatch({ token, theme, edits }: { token: string; theme: 'dark' | 'light'; edits: number }): ReactElement {
  const ref = useRef<HTMLDivElement | null>(null);
  const [value, setValue] = useState('');
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const cs = getComputedStyle(el);
    setValue(cs.getPropertyValue(token).trim() || cs.backgroundColor);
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
  const edits = useThemeEdits();
  return (
    <Section title="Color tokens">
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
