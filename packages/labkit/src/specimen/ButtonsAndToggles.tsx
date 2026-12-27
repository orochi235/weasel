import { Badge } from '@weasel-js/ui/components/Badge';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { Disclosure } from '@weasel-js/ui/components/Disclosure';
import { KeyCap, KeySequence } from '@weasel-js/ui/components/Keycaps';
import { MenuButton } from '@weasel-js/ui/components/MenuButton';
import { Radio, RadioGroup } from '@weasel-js/ui/components/RadioGroup';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { Switch } from '@weasel-js/ui/components/Switch';
import { Tab, TabList, TabPanel, Tabs } from '@weasel-js/ui/components/Tabs';
import { useId, useState } from 'react';
import { ALIGN_ITEMS } from './alignItems';
import { Cell } from './Cell';
import { Dot } from './Dot';
import { Section } from './Section';

interface TextStyle {
  bold: boolean;
  italic: boolean;
}

interface StyleHistory {
  past: readonly TextStyle[];
  now: TextStyle;
  future: readonly TextStyle[];
}

/** The Text style segments' state, with the history the Undo and Redo segments beside them step. */
function useStyleHistory() {
  const [history, setHistory] = useState<StyleHistory>({
    past: [],
    now: { bold: true, italic: false },
    future: [],
  });
  return {
    style: history.now,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    set: (change: Partial<TextStyle>) =>
      setHistory((h) => ({ past: [...h.past, h.now], now: { ...h.now, ...change }, future: [] })),
    undo: () =>
      setHistory((h) =>
        h.past.length === 0
          ? h
          : {
              past: h.past.slice(0, -1),
              now: h.past.at(-1) as TextStyle,
              future: [h.now, ...h.future],
            },
      ),
    redo: () =>
      setHistory((h) =>
        h.future.length === 0
          ? h
          : { past: [...h.past, h.now], now: h.future[0] as TextStyle, future: h.future.slice(1) },
      ),
  };
}

const TRIAL_KINDS = [
  { value: 'sine', label: 'Sine wave' },
  { value: 'annotate', label: 'Annotate' },
];

export function ButtonsAndToggles() {
  const [pressed, setPressed] = useState<string | null>(null);
  const [snap, setSnap] = useState(true);
  // Mixed until first pressed, which leaves it checked, as a native mixed box does; a plain box after.
  const [mixed, setMixed] = useState<boolean | 'mixed'>('mixed');
  const [wifi, setWifi] = useState(false);
  const [align, setAlign] = useState<string | null>('center');
  const text = useStyleHistory();
  const [added, setAdded] = useState<string | null>(null);
  const [open, setOpen] = useState(true);
  const shapesId = useId();
  return (
    <Section title="Buttons & toggles">
      <Cell label="Button">
        <div className="lk-specimen__row">
          <Button stance="confirm" onClick={() => setPressed('Save')}>
            Save
          </Button>
          <Button onClick={() => setPressed('Cancel')}>Cancel</Button>
          <Button variant="ghost" onClick={() => setPressed('Ghost')}>
            Ghost
          </Button>
          <Button disabled>Disabled</Button>
          <Button iconOnly aria-label="Add" onClick={() => setPressed('Add')}>
            <Dot />
          </Button>
          {pressed !== null && <span>Pressed {pressed}</span>}
        </div>
      </Cell>
      <Cell label="Badge">
        <div className="lk-specimen__row">
          <Badge shape="pill" emphasis="high" variant="outline" size="sm">
            ACCENT
          </Badge>
          <Badge grade="info" variant="subtle">
            INFO
          </Badge>
          <Badge grade="warn" variant="solid">
            WARN
          </Badge>
          <Badge grade="danger" variant="solid">
            DANGER
          </Badge>
          <Badge emphasis="low">MUTED</Badge>
        </div>
      </Cell>
      <Cell label="Checkbox, Switch">
        <div className="lk-specimen__row">
          <Checkbox isSelected={snap} onChange={setSnap}>
            Snap to grid
          </Checkbox>
          <Checkbox
            isSelected={mixed === true}
            indeterminate={mixed === 'mixed'}
            onChange={(next) => setMixed(mixed === 'mixed' ? true : next)}
          >
            Mixed
          </Checkbox>
          <Switch isSelected={wifi} onChange={setWifi}>
            Wifi
          </Switch>
        </div>
      </Cell>
      <Cell label="RadioGroup">
        <RadioGroup label="Snap mode" orientation="horizontal" defaultValue="grid">
          <Radio value="off">Off</Radio>
          <Radio value="grid">Grid</Radio>
          <Radio value="pixel">Pixel</Radio>
        </RadioGroup>
      </Cell>
      <Cell label="SegmentedBar">
        <SegmentedBar aria-label="Align" value={align} onChange={setAlign} items={ALIGN_ITEMS} />
        <SegmentedBar
          aria-label="Align, flat"
          variant="flat"
          value={align}
          onChange={setAlign}
          items={ALIGN_ITEMS}
        />
      </Cell>
      <Cell label="SegmentedBar, each and momentary">
        <div className="lk-specimen__row">
          <SegmentedBar
            mode="each"
            aria-label="Text style"
            items={[
              {
                value: 'b',
                label: 'B',
                selected: text.style.bold,
                onChange: (bold) => text.set({ bold }),
              },
              {
                value: 'i',
                label: 'I',
                selected: text.style.italic,
                onChange: (italic) => text.set({ italic }),
              },
            ]}
          />
          <SegmentedBar
            mode="momentary"
            aria-label="History"
            items={[
              {
                value: 'undo',
                label: 'Undo',
                onAction: text.undo,
                disabled: !text.canUndo,
                disabledReason: 'Nothing to undo',
              },
              {
                value: 'redo',
                label: 'Redo',
                onAction: text.redo,
                disabled: !text.canRedo,
                disabledReason: 'Nothing to redo',
              },
            ]}
          />
        </div>
      </Cell>
      <Cell label="MenuButton, Disclosure">
        <div className="lk-specimen__row">
          <MenuButton label="Add trial…" onAction={setAdded} items={TRIAL_KINDS} />
          {added !== null && <span>Added {TRIAL_KINDS.find((k) => k.value === added)?.label}</span>}
          <Disclosure open={open} onOpenChange={setOpen} label="Shapes" aria-controls={shapesId} />
        </div>
        <ul id={shapesId} hidden={!open} aria-label="Shapes">
          <li>Rectangle</li>
          <li>Ellipse</li>
          <li>Polygon</li>
        </ul>
      </Cell>
      <Cell label="Tabs">
        <Tabs>
          <TabList aria-label="Sections">
            <Tab id="props">Props</Tab>
            <Tab id="events">Events</Tab>
            <Tab id="snapshot">Snapshot</Tab>
          </TabList>
          <TabPanel id="props">Props panel.</TabPanel>
          <TabPanel id="events">Events panel.</TabPanel>
          <TabPanel id="snapshot">Snapshot panel.</TabPanel>
        </Tabs>
      </Cell>
      <Cell label="Keycaps">
        <div className="lk-specimen__row">
          <KeySequence keys={[{ label: '⌘' }, { label: '⇧' }, { label: 'K' }]} variant="inverse" />
          <KeyCap label="K" variant="inverse" />
          <KeyCap label="⌥" />
        </div>
      </Cell>
    </Section>
  );
}
