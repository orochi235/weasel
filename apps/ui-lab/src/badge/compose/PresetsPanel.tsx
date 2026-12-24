import { Badge } from '@weasel-js/ui/components/Badge';
import { Button } from '@weasel-js/ui/components/Button';
import { PropertyPanel } from '@weasel-js/ui/components/Properties';
import { useMemo, useState } from 'react';
import { CopyNote, useClipboardCopy } from '../../common/clipboardCopy';
import { type ComposeConfig, composedBadgeProps } from './composeConfig';
import { LAB_PRESETS, presetShape } from './presets';
import { composeSnippet } from './snippet';
import s from './Compose.module.css';

/**
 * Every preset, drawn as the stage would draw it once loaded; one press loads one as a single undo step. Copy writes the
 * `<Badge>` JSX for the badge on the stage.
 */
export function PresetsPanel({ config, setConfig }: { config: ComposeConfig; setConfig: (path: string, value: unknown) => void }) {
  const [shown, setShown] = useState(false);
  const copy = useClipboardCopy();
  const snippet = shown ? composeSnippet(config) : null;
  const press = () => {
    setShown(true);
    copy.write(composeSnippet(config));
  };
  // Each thumbnail draws the shape its press loads, through the stage's own pathway.
  const thumbnails = useMemo(() => LAB_PRESETS.map((preset) => ({ preset, shape: presetShape(preset) })), []);
  return (
    <PropertyPanel title="Presets" actions={<Button variant="ghost" size="sm" onClick={press}>Copy JSX</Button>}>
      {snippet !== null && (
        <>
          <textarea readOnly aria-label="Badge JSX" className={s.snippet} value={snippet} rows={Math.min(20, snippet.split('\n').length + 1)} />
          <CopyNote status={copy.statusOf(snippet)} className={s.note} />
        </>
      )}
      <ul className={s.presets}>
        {thumbnails.map(({ preset, shape }) => (
          <li key={preset.name} className={s.preset}>
            <Button variant="ghost" aria-label={`Load ${preset.name}`} onClick={() => setConfig('shape', presetShape(preset))}>
              <Badge {...composedBadgeProps({ ...config, shape })} />
            </Button>
            <code className={s.presetName}>{preset.name}</code>
          </li>
        ))}
      </ul>
    </PropertyPanel>
  );
}
