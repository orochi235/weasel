import type { InputEvent } from '../routes/matcher';

interface HeldKeyReservation {
  withheld: boolean;
  released: boolean;
  finish?: (released: boolean) => 'handled' | 'unhandled';
}

const reservations = new WeakMap<InputEvent, HeldKeyReservation>();

export function reserveHeldTwin(key: InputEvent, held: InputEvent): HeldKeyReservation {
  const reservation = { withheld: false, released: false };
  reservations.set(key, reservation);
  reservations.set(held, reservation);
  return reservation;
}

export const heldKeyReservation = (event: InputEvent): HeldKeyReservation | undefined => reservations.get(event);
