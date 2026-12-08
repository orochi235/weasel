import { copyText } from '@weasel-js/react';
import { Badge, lookProps } from '@weasel-js/ui/components/Badge';
import { Button } from '@weasel-js/ui/components/Button';
import { PropertyPanel } from '@weasel-js/ui/components/Properties';
import { useMemo, useRef, useState } from 'react';
import { type ComposeConfig, composedShapeProps } from './composeConfig';
import { LAB_PRESETS, presetShape } from './presets';
import { composeSnippet } from './snippet';
import s from './Compose.module.css';

/** The last Copy press: the JSX it wrote, and how its clipboard write went. */
interface CopyState {
  text: string;
  status: 'pending' | 'copied' | 'failed';
}

/**
 * Every preset, drawn in the lab's colors and label; one press loads one as a single undo step. Copy writes the
 * `<Badge>` JSX for the badge on the stage.
 */
export function PresetsPanel({ config, setConfig }: { config: ComposeConfig; setConfig: (path: string, value: unknown) => void }) {
  const [shown, setShown] = useState(false);
  const [copy, setCopy] = useState<CopyState | null>(null);
  // Which press the newest clipboard write is, so a slower, older write cannot settle the newer one's message.
  const presses = useRef(0);
  const { look } = config;
  const snippet = shown ? composeSnippet(config) : null;
  const press = () => {
    const text = composeSnippet(config);
    const id = ++presses.current;
    setShown(true);
    setCopy({ text, status: 'pending' });
    void copyText(text).then((ok) => {
      if (id === presses.current) setCopy({ text, status: ok ? 'copied' : 'failed' });
    });
  };
  const status = copy?.text === snippet ? copy.status : null;
  // Each thumbnail draws the shape its press loads, through the stage's own pathway.
  const thumbnails = useMemo(() => LAB_PRESETS.map((preset) => ({ preset, shape: presetShape(preset) })), []);
  return (
    <PropertyPanel title="Presets" actions={<Button variant="ghost" size="sm" onClick={press}>Copy JSX</Button>}>
      {snippet !== null && (
        <>
          <textarea readOnly aria-label="Badge JSX" className={s.snippet} value={snippet} rows={Math.min(20, snippet.split('\n').length + 1)} />
          {status === 'copied' && <p role="status" className={s.note}>Copied to the clipboard.</p>}
          {status === 'failed' && <p role="status" className={s.note}>Could not copy to the clipboard. Copy it from the box above.</p>}
        </>
      )}
      <ul className={s.presets}>
        {thumbnails.map(({ preset, shape }) => (
          <li key={preset.name} className={s.preset}>
            <Button variant="ghost" aria-label={`Load ${preset.name}`} onClick={() => setConfig('shape', presetShape(preset))}>
              <Badge
                {...composedShapeProps(shape)}
                {...lookProps(look.look, look.tint)}
                variant={look.variant}
                bloat={look.bloat}
                size={look.size}
              >
                {look.label}
              </Badge>
            </Button>
            <code className={s.presetName}>{preset.name}</code>
          </li>
        ))}
      </ul>
    </PropertyPanel>
  );
}
