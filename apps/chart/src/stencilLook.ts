import { rendererMeasure, roleStyle, themeFont, type DiagramTheme } from '@weasel-js/diagram';

/** What `theme` draws a new stencil in, for the insert and the ghost that previews it. */
export const stencilLook = (theme: DiagramTheme) => ({
  style: roleStyle(theme), theme, font: themeFont(theme), measure: rendererMeasure, containerStyle: theme.container, laneStyles: theme.lane,
});
