import { useState } from 'react';

/** A band editor's selection: the caller's where it gives `selectedIndex`, else the editor's own. */
export function useBandSelection(props: { selectedIndex?: number | null; onSelectionChange?: (index: number) => void }) {
  const [own, setOwn] = useState<number | null>(null);
  const controlled = props.selectedIndex !== undefined;
  return {
    selectedIndex: controlled ? props.selectedIndex : own,
    onSelectionChange: (index: number): void => {
      if (!controlled) setOwn(index);
      props.onSelectionChange?.(index);
    },
  };
}
