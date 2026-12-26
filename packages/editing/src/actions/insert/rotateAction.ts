import { defineAction } from '@weasel-js/routing';
import type { InsertLiveGesture } from './live';
import type {} from '@weasel-js/core';
import { INSERT_GROUP } from '../../actionGroups';

/** Radians per unit of wheel deltaY. Tuned so a typical mouse-wheel click
 *  (deltaY ≈ 100) yields ~25°, while a trackpad event (deltaY ≈ 1–10)
 *  yields a smooth 0.25–2.5° increment. */
const ROTATION_SENSITIVITY = Math.PI / 720;

/**
 * Companion to `insertAction` — adjusts the live insert gesture's
 * `userRotation` by the wheel's deltaY, or its deltaX when deltaY is 0. Intended to be bound to
 * Shift+wheel during the insert tool's engaged phase. No-op when no
 * insert is in flight.
 */
export const insertRotateAction = defineAction({
  id: 'insert.rotate',
  label: 'Insert — rotate',
  group: INSERT_GROUP,
  eligible: { capability: 'shape.create' },
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      const gesture = deps.insertLive?.gesture as InsertLiveGesture | null | undefined;
      if (!gesture || !gesture.open) return;
      // Shift+wheel arrives as deltaX on macOS and some Windows browsers.
      const deltaY = params?.deltaY ?? 0;
      const delta = deltaY !== 0 ? deltaY : params?.deltaX ?? 0;
      if (delta === 0) return;
      gesture.userRotation += delta * ROTATION_SENSITIVITY;
      gesture.refresh?.();
    },
  },
  requires: ['insertLive'],
});
