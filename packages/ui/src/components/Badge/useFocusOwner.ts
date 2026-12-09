import { useLayoutEffect, useState } from 'react';

/**
 * Whether a badge's focus owner, the root or its label, holds focus, and the setter its focus and blur handlers
 * call. An owner replaced while focused leaves without a blur, so focus is let go once it is out of the document.
 */
export function useFocusOwner(): [boolean, (owner: Element | null) => void] {
  const [owner, setOwner] = useState<Element | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- any commit can replace the owner, so every commit checks it
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only a commit removes the owner from the document
    if (owner && !owner.isConnected) setOwner(null);
  });
  return [owner !== null, setOwner];
}
