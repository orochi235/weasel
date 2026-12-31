import { coreKitSettingsSchema, SceneCanvas, useScene } from '@weasel-js/core';
import type { Fill } from '@weasel-js/paint';
import { alignmentSnapSource } from '@weasel-js/guides';
import { kitSettingsCssOptions, mergePrefGroups, prefsCss } from '@weasel-js/prefs';
import { KitSettingsFromPrefs, usePrefsStore, usePrefsState } from '@weasel-js/prefs/react';
import { localStorageAdapter } from '@weasel-js/storage';
import { Button } from '@weasel-js/ui/components/Button';
import { UnitField } from '@weasel-js/ui/components/NumberField';
import { PrefsForm } from '@weasel-js/ui/components/Prefs';
import { Tree, type TreeNode } from '@weasel-js/ui/components/Tree';
import { uiKitSettingsSchema } from '@weasel-js/ui/kit-settings';
import { useState } from 'react';
import s from './KitSettingsDemo.module.css';
import { move, pick, transform } from '@weasel-js/editing/presets';

const SCHEMA = mergePrefGroups('Kit settings', uiKitSettingsSchema, coreKitSettingsSchema);

const FILES: readonly TreeNode[] = [
  { id: 'src', label: 'src', children: [{ id: 'app', label: 'app.ts' }, { id: 'apex', label: 'apex.ts' }, { id: 'atlas', label: 'atlas.ts' }] },
  { id: 'docs', label: 'docs', children: [{ id: 'readme', label: 'README.md' }] },
  { id: 'package', label: 'package.json' },
];

const RECTS: { id: string; x: number; y: number; width: number; height: number; fill: Fill }[] = [
  { id: 'a', x: 30, y: 30, width: 90, height: 60, fill: { paint: { color: '#7fb069' } } },
  { id: 'b', x: 160, y: 60, width: 70, height: 70, fill: { paint: { color: '#a48bd4' } } },
];
// A move snaps to the other rect's edges within the "Snap reach" setting.
const SNAP = { sources: [alignmentSnapSource()] };

function Specimens() {
  const scene = useScene({ items: RECTS });
  const [n, setN] = useState(10);
  return (
    <div className={s.specimens}>
      <Tree aria-label="Files" nodes={FILES} defaultExpandedIds={['src']} />
      <UnitField aria-label="Count" value={n} onChange={setN} steppers />
      <SceneCanvas features={[pick, move, transform]} width={260} height={160} className="ckd-canvas" scene={scene} snap={SNAP} />
    </div>
  );
}

export function KitSettingsDemo() {
  const store = usePrefsStore(SCHEMA, { storage: localStorageAdapter, prefix: 'weasel-demo-kit-settings.' });
  const { form, reset } = usePrefsState(store);
  return (
    <KitSettingsFromPrefs store={store} css>
      <div className={s.demo}>
        <div className={s.form}>
          <PrefsForm layout="list" {...form} />
          <Button onClick={() => reset()}>Reset</Button>
        </div>
        <div className={s.side}>
          <Specimens />
          <pre className={s.css}>{prefsCss(store, kitSettingsCssOptions())}</pre>
        </div>
      </div>
    </KitSettingsFromPrefs>
  );
}
