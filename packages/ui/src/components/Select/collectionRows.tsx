import { useContext, type ContextType, type ReactNode } from 'react';
import { SelectStateContext, TextContext } from 'react-aria-components';
import { InTrigger } from './selectItem';
import { elementKeyFor } from '../../optionKey';

/** A row's render props at rest, for a row whose children are a function of them. */
const RESTING = {
  isHovered: false, isPressed: false, isSelected: false, isFocused: false, isFocusVisible: false, isDisabled: false,
  selectionMode: 'single', selectionBehavior: 'toggle',
};

type Rows = NonNullable<ContextType<typeof SelectStateContext>>['collection'];
type RowNode = NonNullable<ReturnType<Rows['getItem']>>;

/** The items among `nodes`, a section's in its place, in the list's order. */
function itemsIn(collection: Rows, nodes: Iterable<RowNode>): RowNode[] {
  return [...nodes].flatMap((n) =>
    n.type === 'section' ? itemsIn(collection, collection.getChildren?.(n.key) ?? []) : n.type === 'item' ? [n] : []);
}

/**
 * Every row of the select's list drawn as its trigger draws the value, each a box of its own, for a `width='fit'`
 * sizer. Read from React Aria's built collection, so a row a consumer's own component wraps is measured too.
 */
export function CollectionRows() {
  const state = useContext(SelectStateContext);
  if (!state) return null;
  const rows: ReactNode[] = [];
  for (const node of itemsIn(state.collection, state.collection)) {
    const drawn: unknown = node.props?.children;
    rows.push(<span key={elementKeyFor(node.key)}>{(typeof drawn === 'function' ? drawn(RESTING) : drawn) as ReactNode}</span>);
  }
  return (
    <InTrigger.Provider value>
      <TextContext.Provider value={undefined}>{rows}</TextContext.Provider>
    </InTrigger.Provider>
  );
}
