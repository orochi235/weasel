import { f } from '@weasel-js/labkit/config';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { meta, story } from '../../story/define';
import { loadNativeModule } from '../../story/native';
import { StoryCopy } from './LiveCopies';

const [fragile] = loadNativeModule(
  {
    default: meta({ title: 'Test/Fragile' }),
    Fragile: story({
      config: f.schema({ size: f.number(1) }),
      render: ({ config, globals }) => {
        if (config.size === 99 || globals.theme === 'broken') throw new Error('cannot draw this');
        return <output data-testid="drawn">{`${config.size} ${String(globals.theme)}`}</output>;
      },
    }),
  },
  'Test/Fragile',
);

const body = {
  story: fragile!,
  config: { size: 1 },
  setConfig: () => {},
  state: null,
  setState: () => {},
  decorators: [],
  onError: () => {},
};

it('retries a caught render once its copy is compared against args or globals it can draw', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const copy = (args: Record<string, unknown>, theme: string) => (
    <StoryCopy body={body} clock={null} globals={{ theme }} args={args} />
  );
  const { rerender } = render(copy({ size: 99 }, 'paper'));
  expect(screen.queryByTestId('drawn')).toBeNull();
  rerender(copy({ size: 2 }, 'paper'));
  expect(screen.getByTestId('drawn').textContent).toBe('2 paper');
  rerender(copy({ size: 2 }, 'broken'));
  expect(screen.queryByTestId('drawn')).toBeNull();
  rerender(copy({ size: 2 }, 'ocean'));
  expect(screen.getByTestId('drawn').textContent).toBe('2 ocean');
  vi.restoreAllMocks();
});
