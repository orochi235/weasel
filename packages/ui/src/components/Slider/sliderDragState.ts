import { createContext } from 'react';

/** Lets a composite control hold its mapping for the life of a slider drag. */
export const SliderDragState = createContext<((dragging: boolean) => void) | null>(null);
