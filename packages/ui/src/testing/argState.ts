import { useState } from 'react';

/**
 * A story's state for one arg: seeded from it, set by the story's own edits, and taken from the arg again
 * whenever a control changes it. Unlike forge's `useArgs`, it works wherever the story renders, tests included.
 */
export function useArgState<T>(arg: T): [T, (next: T) => void] {
  const [seen, setSeen] = useState(() => arg);
  const [value, setValue] = useState(() => arg);
  const setArg = (next: T) => setValue(() => next);
  if (!Object.is(seen, arg)) {
    setSeen(() => arg);
    setValue(() => arg);
    return [arg, setArg];
  }
  return [value, setArg];
}
