import { historyKey } from '@weasel-js/gestures';
import type { TextFieldProps } from 'react-aria-components';

type OnKeyDown = TextFieldProps['onKeyDown'];

/** `onKeyDown` for a React Aria text field, which keeps every key from its ancestors once it has a handler: undo and
 *  redo still go on to them, so a document around the field can step where the field has nothing of its own to undo. */
export function passHistoryKeys(onKeyDown: OnKeyDown): OnKeyDown {
  return onKeyDown && ((e) => {
    if (historyKey(e)) e.continuePropagation();
    onKeyDown(e);
  });
}
