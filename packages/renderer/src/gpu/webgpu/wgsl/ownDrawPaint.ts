import { PATH_FILL_LOCATIONS, pathFillCommonWgsl } from './pathFill';

export const OWN_DRAW_WGSL = /* wgsl */ `${pathFillCommonWgsl()}
@vertex fn vs(@location(0) a_position: vec2f) -> @builtin(position) vec4f {
  return clipOf(screenOf(a_position));
}

@fragment fn fs() -> WeaselOut {
  return weasel_out(vec4f(0.0), u.u_weaselId, u.u_weaselIdMap);
}
`;

export const OWN_DRAW_LOCATIONS = PATH_FILL_LOCATIONS;
