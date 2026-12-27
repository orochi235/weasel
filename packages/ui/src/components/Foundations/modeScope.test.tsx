import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ThemeProvider, useColorHex, useTints } from '@weasel-js/theme/react';
import { ModeScope } from './modeScope.story';

function Reads() {
  const { tints, selection } = useTints();
  const hex = useColorHex();
  return <span data-testid="read">{[selection.mode, JSON.stringify(tints), hex({ ref: 'brand' })].join(' ')}</span>;
}

it('changes the mode alone, keeping the tints and palette around it', () => {
  render(
    <ThemeProvider tints={['#000', '#fff']} palette={{ entries: [{ name: 'brand', color: { space: 'srgb', coords: [1, 0, 0] } }] }}>
      <ModeScope mode="light"><Reads /></ModeScope>
    </ThemeProvider>,
  );
  expect(screen.getByTestId('read').textContent).toBe('light ["#000","#fff"] #ff0000');
});
