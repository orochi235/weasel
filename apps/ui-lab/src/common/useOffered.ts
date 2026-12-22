import { useState } from 'react';

export function useOffered<T extends string | null>(initial: T, offered: readonly string[], fallback: T) {
  const [picked, setPicked] = useState(initial);
  const shown = picked !== null && offered.includes(picked) ? picked : fallback;
  if (shown !== picked) setPicked(shown);
  return [shown, setPicked] as const;
}
