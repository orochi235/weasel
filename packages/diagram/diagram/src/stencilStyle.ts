/** What a stencil is inserted in, by one rule for the insert and for whatever previews it. */
import { regionStyleOf, type ContainerStencil } from './containers/containerStencils';
import { DEFAULT_NODE_STYLE, type NodeStyle } from './dataTypes';
import type { DiagramStencil } from './stencil';
import { roleStyle } from './theme/resolve';
import type { DiagramTheme } from './theme/types';

/** The colors stencils are inserted in. */
export interface StencilLook {
  /** A shape's fill, stroke and text colors. Default `diagramScene`'s node style. */
  style?: NodeStyle;
  /** Container stencils' box and title colors. Default `style`. */
  containerStyle?: NodeStyle;
  /** A new pool's header colors and its lanes' bodies in turn. Default `containerStyle`. */
  laneStyles?: { header: NodeStyle; bodies: readonly NodeStyle[] };
  /** Resolves the role a stencil names (`DiagramStencil.themeRole`); one naming a role is drawn in `style` without it. */
  theme?: DiagramTheme;
}

/** The style `look` inserts `stencil` in: a pool's its lanes' header style, another container's `containerStyle`, a
 *  shape's its theme role's or `style`. A shape's own `style` is laid over it. */
export function stencilStyleOf(stencil: DiagramStencil | ContainerStencil, look: StencilLook): NodeStyle {
  if ('role' in stencil) {
    const style = look.containerStyle ?? look.style;
    return regionStyleOf(stencil, { ...(style ? { style } : {}), ...(look.laneStyles ? { laneStyles: look.laneStyles } : {}) }) ?? DEFAULT_NODE_STYLE;
  }
  const { themeRole } = stencil;
  return (themeRole !== undefined && look.theme !== undefined ? roleStyle(look.theme, themeRole) : look.style) ?? DEFAULT_NODE_STYLE;
}
