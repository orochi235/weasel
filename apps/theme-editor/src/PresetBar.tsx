import { useState } from 'react';
import { imeKey } from '@weasel-js/ui-input';
import { Button, CLOSE_BUTTON_PROPS } from '@weasel-js/ui/components/Button';
import { Icon } from '@weasel-js/ui/components/Icon';
import { Input } from '@weasel-js/ui/components/Input';
import { icon } from './icons.gen';
import styles from './PaletteLab.module.css';
import { BUILTIN_PRESETS, persist, toSource, type LabState, type Preset } from './presets';
import { useLatestOnly } from '@weasel-js/react';
import { useCopyFlash } from './useCopyFlash';

export interface PresetBarProps {
  state: LabState;
  saved: readonly Preset[];
  onSavedChange: (next: readonly Preset[]) => void;
  onLoad: (state: LabState, name: string) => void;
}

/** Name, save, reload and export the constraint set currently on screen. */
export function PresetBar({ state, saved, onSavedChange, onLoad }: PresetBarProps) {
  const [name, setName] = useState('');
  const copying = useCopyFlash(1200);
  const [unkept, setUnkept] = useState(false);
  const writes = useLatestOnly();
  const keep = (next: readonly Preset[]) => {
    const mine = writes.take();
    void persist(next).then((ok) => { if (mine()) setUnkept(!ok); });
  };

  const all = [...BUILTIN_PRESETS, ...saved];

  const trimmed = name.trim();
  const builtin = BUILTIN_PRESETS.some((p) => p.name === trimmed);
  const replacing = saved.some((p) => p.name === trimmed);

  const save = () => {
    if (!trimmed || builtin) return;
    const next = [...saved.filter((p) => p.name !== trimmed), { name: trimmed, state }];
    onSavedChange(next);
    keep(next);
    setName('');
  };

  const remove = (target: string) => {
    const next = saved.filter((p) => p.name !== target);
    onSavedChange(next);
    keep(next);
  };

  const refused = all.find((p) => copying.outcome(p.name) === 'failed');

  return (
    <section className={styles.presets} aria-label="Presets">
      <div className={styles.presetList}>
        {all.map((p) => (
          <span key={p.name} className={styles.presetChip}>
            <Button
              variant="ghost"
              size="sm"
              className={styles.presetLoad}
              onClick={() => onLoad(p.state, p.name)}
              tooltip={`Load ${p.name}`}
            >
              {p.name}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              className={styles.presetCopy}
              tooltip="Copy as a built-in entry"
              aria-label={copying.outcome(p.name) === 'copied' ? `Copied ${p.name}` : `Copy ${p.name} as source`}
              onClick={() => copying.copy(p.name, toSource(p))}
            >
              <Icon name={copying.outcome(p.name) === 'copied' ? icon('ui:check') : icon('core:copy')} size={14} />
            </Button>
            {!p.builtin && (
              <Button {...CLOSE_BUTTON_PROPS}
                className={styles.presetCopy}
                onClick={() => remove(p.name)}
                tooltip={`Delete ${p.name}`}
                aria-label={`Delete ${p.name}`}
              />
            )}
          </span>
        ))}
      </div>
      <div className={styles.presetSave}>
        <Input
          value={name}
          placeholder="Name this state"
          onChange={setName}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !imeKey(e.nativeEvent)) save();
          }}
          aria-label="Preset name"
        />
        <Button size="sm" onClick={save} disabled={!trimmed || builtin}>
          {replacing ? 'Replace' : 'Save'}
        </Button>
      </div>
      {refused && <p role="status">The browser refused to copy {refused.name}.</p>}
      {builtin && <p role="status">{trimmed} is a built-in preset: give this one another name.</p>}
      {replacing && <p role="status">{trimmed} is already saved: Replace overwrites it with what is on screen.</p>}
      {unkept && <p role="status">Presets are not being kept in the browser, which refused to store them: a reload loses them.</p>}
    </section>
  );
}
