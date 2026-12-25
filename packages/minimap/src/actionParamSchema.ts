/**
 * The params the minimap's actions read, merged into routing's
 * `ActionParamSchema` so their bindings and triggers are typed.
 */
import type { ImmediateParams } from '@weasel-js/routing';
import type { ZoomClampOptions } from '@weasel-js/core';

/** `minimap.zoom`'s params: the world point under the cursor, a wheel's delta or a pinch's scale, and, from its
 *  binding, the main view's zoom limits, over those the action was made with. */
export type MinimapZoomParams = Pick<ImmediateParams, 'world' | 'deltaY' | 'scale'> & { clamp?: ZoomClampOptions };

/** `minimap.touchZoom`'s binding params: the main view's zoom limits, over those the action was made with. */
export type MinimapTouchZoomParams = { clamp?: ZoomClampOptions };

declare module '@weasel-js/routing' {
  interface ActionParamSchema {
    'minimap.center': Pick<ImmediateParams, 'world'>;
    'minimap.zoom': MinimapZoomParams;
    'minimap.touchZoom': MinimapTouchZoomParams;
  }
}
