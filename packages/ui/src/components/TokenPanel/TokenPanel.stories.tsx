import type { Meta, StoryObj } from '@weasel-js/forge';
import { useCallback, useState } from 'react';
import { type OnTokenChange, TokenPanel, type TokenPanelProps } from '@weasel-js/ui/components/TokenPanel';
import type { TokenEntry } from '@weasel-js/ui/components/TokenPanel';
import st from './TokenPanel.stories.module.css';

const meta: Meta<typeof TokenPanel> = {
  title: 'ui/TokenPanel',
  component: TokenPanel,
};
export default meta;
type Story = StoryObj<typeof TokenPanel>;

const TOKENS: readonly TokenEntry[] = [
  ...['50', '100', '200', '300', '400', '500', '600', '700', '800', '900'].map((step, i) => ({
    name: `--gray-${step}`,
    type: 'color',
    group: 'gray',
    value: `hsl(220 8% ${96 - i * 9.5}%)`,
  })),
  { name: '--accent', type: 'color', group: 'accent', value: '#5841b8' },
  { name: '--line-subtle', type: 'color', group: 'line', value: 'rgba(230, 231, 233, 0.1)' },
  { name: '--font-ui', type: 'fontFamily', group: 'font', value: 'Oswald, system-ui, sans-serif' },
  { name: '--font-weight-bold', type: 'fontWeight', group: 'font', value: '600' },
  ...[
    ['2xs', 9],
    ['xs', 10],
    ['sm', 11],
    ['md', 13],
    ['lg', 16],
    ['xl', 20],
  ].map(([step, px]) => ({ name: `--font-size-${step}`, type: 'dimension', group: 'font', value: `${px}px` })),
  { name: '--leading', type: 'number', group: 'leading', value: '1.4' },
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((step) => ({
    name: `--space-${step}`,
    type: 'dimension',
    group: 'space',
    value: `${step * 2}px`,
  })),
  { name: '--radius-md', type: 'dimension', group: 'radius', value: '5px' },
  { name: '--motion-fast', type: 'duration', group: 'motion', value: '120ms' },
  { name: '--ease-out-back', type: 'cubicBezier', group: 'ease', value: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
  { name: '--z-modal', type: 'number', group: 'z', value: '300' },
  { name: '--shadow', type: 'shadow', group: 'shadow', value: '0 1px 3px rgba(0, 0, 0, 0.3)' },
];

/** The panel over `tokens`, its edits kept as overrides: a preview passed on to `onInput`, a commit to `onChange`. */
function Editable({ tokens: given = TOKENS, onChange: report, onInput: previewed, ...args }: Partial<TokenPanelProps>) {
  const [values, setValues] = useState<Record<string, string>>({});
  const apply = useCallback<OnTokenChange>((changes) => {
    setValues((was) => {
      const changed = new Set(changes.map((change) => change.name));
      const kept = Object.entries(was).filter(([name]) => !changed.has(name));
      return Object.fromEntries([...kept, ...changes.flatMap(({ name, value }) => (value === null ? [] : [[name, value] as const]))]);
    });
  }, []);
  const onInput = useCallback<OnTokenChange>((changes) => { apply(changes); previewed?.(changes); }, [apply, previewed]);
  const onChange = useCallback<OnTokenChange>((changes) => { apply(changes); report?.(changes); }, [apply, report]);
  const tokens = given.map((t) =>
    Object.hasOwn(values, t.name) ? { ...t, value: values[t.name] as string, overridden: true } : t,
  );
  return (
    <div className={st.column}>
      <TokenPanel {...args} tokens={tokens} onInput={onInput} onChange={onChange} />
    </div>
  );
}

export const Default: Story = {
  render: (args) => <Editable {...args} />,
};
