import { useMemo, useState } from 'react';
import { contrastRatio } from '@weasel-js/paint';
import { defineTheme, type TokenName } from '@weasel-js/theme';
import { ThemeProvider, useTheme } from '@weasel-js/theme/react';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { ColorField } from '@weasel-js/ui/components/ColorField';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import s from './ThemeDemo.module.css';

const MODES = (['light', 'dark'] as const).map((value) => ({ value, label: value }));

const SHOWN: TokenName[] = ['--wzl-accent', '--wzl-accent-hover', '--wzl-fg-on-accent', '--wzl-surface', '--wzl-fg', '--wzl-border'];

/** The kit's near-white or its near-black, whichever reads better on `accent`. */
function onAccent(accent: string): string {
  const contrast = (fg: string) => contrastRatio(fg, accent) ?? 0;
  return contrast('#0e0f12') > contrast('#f5f5f6') ? '#0e0f12' : '#f5f5f6';
}

function Specimen() {
  const { resolved } = useTheme();
  const [checked, setChecked] = useState(true);
  return (
    <>
      <div className={s.controls}>
        <Button stance="confirm">Confirm</Button>
        <Button>Solid</Button>
        <Button variant="ghost">Ghost</Button>
        <Checkbox isSelected={checked} onChange={setChecked}>Checked</Checkbox>
      </div>
      <table className={s.table}>
        <tbody>
          {SHOWN.map((name) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{resolved[name]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function ThemeDemo() {
  const [accent, setAccent] = useState('#e0457b');
  const [mode, setMode] = useState<'light' | 'dark'>('light');
  const theme = useMemo(
    () =>
      defineTheme({
        name: 'demo',
        pins: {
          'accent-base': accent,
          'accent-strong': `color-mix(in oklab, ${accent} 70%, white)`,
          'accent-soft': `color-mix(in oklab, ${accent} 55%, black)`,
          'fg-on-accent': onAccent(accent),
        },
      }),
    [accent],
  );

  return (
    <div className={s.demo}>
      <div className={s.controls}>
        <ColorField aria-label="Accent" value={accent} onInput={setAccent} onChange={setAccent} />
        <SegmentedBar aria-label="Mode" size="sm" items={MODES} value={mode} onChange={(v) => v && setMode(v)} />
      </div>
      <ThemeProvider theme={theme} selection={{ mode }} className={s.themed}>
        <Specimen />
      </ThemeProvider>
    </div>
  );
}
