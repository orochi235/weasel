/** A drag within half a pixel of its original position keeps the stored value. */
export const stayedAt = (original: number, proposed: number): boolean => Math.abs(proposed - original) < 0.5;
