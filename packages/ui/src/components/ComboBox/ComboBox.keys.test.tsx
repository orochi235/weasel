import { expectTypeOf, it } from 'vitest';
import type { OptionKey } from '../../optionKey';
import { Select, SelectItem } from '../Select';
import { ComboBox, ComboBoxItem, type ComboBoxCommit } from './ComboBox';

it('types selection by the row source', () => {
  const options = [{ value: 'brick', label: 'Brick' }, { value: 'plate', label: 'Plate' }] as const;
  void <ComboBox options={options} onSelectionChange={(key) => expectTypeOf(key).toEqualTypeOf<'brick' | 'plate' | null>()}
    onCommit={(commit) => expectTypeOf(commit).toEqualTypeOf<ComboBoxCommit<'brick' | 'plate'>>()} />;
  void <Select options={options} onSelectionChange={(key) => expectTypeOf(key).toEqualTypeOf<'brick' | 'plate' | null>()} />;
  void <ComboBox onSelectionChange={(key: OptionKey | null) => expectTypeOf(key).toEqualTypeOf<OptionKey | null>()}>
    <ComboBoxItem id={3001}>Brick</ComboBoxItem>
  </ComboBox>;
  // @ts-expect-error JSX children can supply numeric keys.
  void <ComboBox onSelectionChange={(_key: string | null) => {}}><ComboBoxItem id={3001}>Brick</ComboBoxItem></ComboBox>;
  // @ts-expect-error JSX children can supply numeric keys.
  void <ComboBox onCommit={(_commit: ComboBoxCommit<string>) => {}}><ComboBoxItem id={3001}>Brick</ComboBoxItem></ComboBox>;
  // @ts-expect-error JSX children can supply numeric keys.
  void <Select onSelectionChange={(_key: string | null) => {}}><SelectItem id={3001}>Brick</SelectItem></Select>;
});
