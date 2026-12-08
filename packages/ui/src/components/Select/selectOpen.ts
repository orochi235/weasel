import { useState } from 'react';

/** What {@link useSelectOpen} reads: a `Select`'s open props, and whether its list is kept shut. */
interface SelectOpenProps {
  open: boolean | undefined;
  defaultOpen: boolean | undefined;
  onOpenChange: ((isOpen: boolean) => void) | undefined;
  /** Held or disabled: the list is shut and stays shut until opened afresh once this lifts. */
  shut: boolean;
}

/**
 * Whether a `Select`'s list is open, held here rather than by React Aria when uncontrolled, for React Aria's `isOpen`
 * and `onOpenChange`. Shutting closes an uncontrolled list for good, so lifting the hold does not open it again, and
 * reports nothing: the list closed for the hold, not for the user.
 */
export function useSelectOpen({ open, defaultOpen, onOpenChange, shut }: SelectOpenProps): {
  isOpen: boolean;
  onOpenChange(isOpen: boolean): void;
} {
  const [ownOpen, setOwnOpen] = useState(defaultOpen ?? false);
  if (shut && ownOpen) setOwnOpen(false);
  return {
    isOpen: !shut && (open ?? ownOpen),
    onOpenChange(next) {
      if (shut) return;
      if (open === undefined) setOwnOpen(next);
      onOpenChange?.(next);
    },
  };
}
