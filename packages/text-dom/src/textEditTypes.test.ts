import { expectTypeOf, test } from 'vitest';
import type { UseTextEditOptions } from './index';

test('text edit options require a commit callback', () => {
  type Readers = Pick<UseTextEditOptions, 'container' | 'getText' | 'getStyle' | 'getScreenPose'>;
  type SetText = Required<Pick<UseTextEditOptions, 'setText'>>;
  type OnChange = Required<Pick<UseTextEditOptions, 'onChange'>>;

  expectTypeOf<Readers>().not.toExtend<UseTextEditOptions>();
  expectTypeOf<Readers & SetText>().toExtend<UseTextEditOptions>();
  expectTypeOf<Readers & OnChange>().toExtend<UseTextEditOptions>();
  expectTypeOf<Readers & SetText & OnChange>().toExtend<UseTextEditOptions>();
});
