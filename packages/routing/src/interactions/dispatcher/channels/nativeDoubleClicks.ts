/** Whether the browser's own `dblclick` after a double click stands for one this channel acted on, which is spent: it is
 *  marked handled, so a container that opens or toggles on double-click leaves it alone. */
export function nativeDoubleClicks() {
  let claimed = false;
  return {
    pressed: (): void => { claimed = false; },
    /** An observer is being called for the double click. Told as it happens: it may come or go before the release ends. */
    observed: (): void => { claimed = true; },
    released: ({ doubleClick }: { doubleClick?: 'handled' | 'unhandled' }): void => {
      if (doubleClick === 'handled') claimed = true;
    },
    take(e: MouseEvent): void {
      if (!claimed) return;
      claimed = false;
      e.preventDefault();
    },
  };
}
