import { describe, expect, it } from 'vitest';
import { nativeMenus } from './nativeMenus';

const TAP_PX = 4;

function setup() {
  const latest = new Map<number, { clientX: number; clientY: number }>();
  const menus = nativeMenus(latest, () => TAP_PX);
  return {
    menus,
    press(pointerId: number, x: number, secondary = true) {
      menus.pressed({ pointerId, clientX: x, clientY: 50 }, secondary);
      latest.set(pointerId, { clientX: x, clientY: 50 });
    },
    move: (pointerId: number, x: number) => { latest.set(pointerId, { clientX: x, clientY: 50 }); },
    release(pointerId: number, x: number, type = 'pointerup', init: PointerEventInit = {}) {
      latest.delete(pointerId);
      menus.ended(pointerId, new PointerEvent(type, { pointerId, pointerType: 'mouse', clientX: x, clientY: 50, ...init }));
    },
  };
}

/** A native menu from a browser that names the pointer. */
const named = (pointerId: number, x: number, pointerType = 'mouse') =>
  new PointerEvent('contextmenu', { pointerId, pointerType, clientX: x, clientY: 50 });
/** One from a browser that does not say. */
const unnamed = (x: number) => new MouseEvent('contextmenu', { clientX: x, clientY: 50 });

describe('a native menu while a press is held', () => {
  it('that names no source is the press\'s where it began or where it is now, and nowhere else', () => {
    const { menus, press, move } = setup();
    press(1, 50);
    move(1, 90);
    expect(menus.take(unnamed(52))).toBe(true);
    expect(menus.take(unnamed(88))).toBe(true);
    expect(menus.take(unnamed(300))).toBe(false);
  });

  it('finds a hold that has drifted from where its menu opens', () => {
    const { menus, press, move } = setup();
    press(1, 50, false);
    move(1, 57);
    expect(menus.heldFor(unnamed(50))).toEqual([1]);
    expect(menus.take(unnamed(50))).toBe(false);
  });

  it('that names its pointer is that pointer\'s wherever it opens', () => {
    const { menus, press } = setup();
    press(1, 50);
    expect(menus.take(named(1, 300))).toBe(true);
    expect(menus.take(named(2, 50))).toBe(false);
  });
});

describe('a native menu after a secondary release', () => {
  it('is matched to the pointer that released, though its coordinates are rounded', () => {
    const { menus, press, release } = setup();
    press(1, 50.4);
    release(1, 50.4);
    expect(menus.take(named(2, 50.4, 'pen'))).toBe(false);
    expect(menus.take(named(1, 50))).toBe(true);
    expect(menus.take(named(1, 50))).toBe(false);
  });

  it('that names no source is the press\'s near its release, and a menu elsewhere leaves it waiting', () => {
    const { menus, press, release } = setup();
    press(1, 50.4);
    release(1, 90.4);
    expect(menus.take(unnamed(300))).toBe(false);
    expect(menus.take(unnamed(90))).toBe(true);
  });

  it('belongs to no later press of the same pointer, taken or not', () => {
    const { menus, press, release } = setup();
    press(1, 50);
    release(1, 50);
    menus.forget(1);
    expect(menus.take(named(1, 50))).toBe(false);
    press(2, 50);
    release(2, 50);
    menus.forget(1);
    expect(menus.take(named(2, 50))).toBe(true);
  });

  it('still waits for its menu while another pointer makes a secondary press', () => {
    const { menus, press, release } = setup();
    press(1, 50);
    release(1, 50);
    press(2, 200);
    expect(menus.take(named(1, 50))).toBe(true);
  });

  it('waits beside another pointer\'s release, each answering for its own menu', () => {
    const { menus, press, release } = setup();
    press(1, 50);
    press(2, 200);
    release(1, 50);
    release(2, 200);
    expect(menus.take(named(1, 50))).toBe(true);
    expect(menus.take(named(1, 50))).toBe(false);
    expect(menus.take(unnamed(200))).toBe(true);
    expect(menus.take(unnamed(200))).toBe(false);
  });

  it('is awaited after a release reported as a move of the secondary button, and not after one only missed', () => {
    const { menus, press, release } = setup();
    press(1, 50);
    release(1, 50, 'pointermove', { button: 2, buttons: 1 });
    expect(menus.take(unnamed(50))).toBe(true);
    press(1, 50);
    release(1, 50, 'pointermove', { button: -1, buttons: 0 });
    expect(menus.take(unnamed(50))).toBe(false);
  });
});
