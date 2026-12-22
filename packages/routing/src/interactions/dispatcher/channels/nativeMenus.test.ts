import { expect, it } from 'vitest';
import { nativeMenus } from './nativeMenus';

it('matches a post-release native menu to the pointer that released', () => {
  const menus = nativeMenus();
  menus.pressed(1);
  menus.ended(1, new PointerEvent('pointerup', { pointerId: 1, pointerType: 'mouse' }));
  expect(menus.take(new PointerEvent('contextmenu', { pointerId: 2, pointerType: 'pen' }))).toBe(false);
  expect(menus.take(new PointerEvent('contextmenu', { pointerId: 1, pointerType: 'mouse' }))).toBe(true);
});
