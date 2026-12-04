import { useContext, type ReactNode } from 'react';
import { SelectStateContext, TextContext } from 'react-aria-components';
import { InTrigger } from './selectItem';

/** A row's render props at rest, for a row whose children are a function of them. */
const RESTING = {
  isHovered: false, isPressed: false, isSelected: false, isFocused: false, isFocusVisible: false, isDisabled: false,
  selectionMode: 'single', selectionBehavior: 'toggle',
};

/**
 * Every row of the select's list drawn as its trigger draws the value, each a box of its own, for a `width='fit'`
 * sizer. Read from React Aria's built collection, so a row a consumer's own component wraps is measured too.
 */
export function CollectionRows() {
  const state = useContext(SelectStateContext);
  if (!state) return null;
  const rows: ReactNode[] = [];
  for (const key of state.collection.getKeys()) {
    const node = state.collection.getItem(key);
    if (node?.type !== 'item') continue;
    const drawn: unknown = node.props?.children;
    rows.push(<span key={String(key)}>{(typeof drawn === 'function' ? drawn(RESTING) : drawn) as ReactNode}</span>);
  }
  return (
    <InTrigger.Provider value>
      <TextContext.Provider value={undefined}>{rows}</TextContext.Provider>
    </InTrigger.Provider>
  );
}
