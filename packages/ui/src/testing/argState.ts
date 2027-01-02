import { useReducer } from 'react';

const replaceArg = <T,>(_current: T, next: T): T => next;

/**
 * A story's state for one arg: seeded from it, set by the story's own edits, and taken from the arg again
 * whenever a control changes it. Unlike forge's `useArgs`, it works wherever the story renders, tests included.
 */
export function useArgState<T>(arg: T): [T, (next: T) => void] {
  const [seen, setSeen] = useReducer(replaceArg<T>, arg);
  const [value, setValue] = useReducer(replaceArg<T>, arg);
  if (!Object.is(seen, arg)) {
    setSeen(arg);
    setValue(arg);
    return [arg, setValue];
  }
  return [value, setValue];
}
