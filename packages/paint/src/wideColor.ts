import { getOwn } from '@weasel-js/registry';
import { linearSrgbToOklab, oklabToSrgbClipped, srgbToLinear } from './colorSpaces';

type Triplet = [number, number, number];
type Matrix = readonly [Triplet, Triplet, Triplet];

// CSS Color 4, section 19 (https://www.w3.org/TR/css-color-4/#color-conversion-code).
const XYZ_TO_LINEAR_SRGB: Matrix = [
  [12831 / 3959, -329 / 214, -1974 / 3959],
  [-851781 / 878810, 1648619 / 878810, 36519 / 878810],
  [705 / 12673, -2585 / 12673, 705 / 667],
];

const D50_TO_D65: Matrix = [
  [0.955473421488075, -0.02309845494876471, 0.06325924320057072],
  [-0.0283697093338637, 1.0099953980813041, 0.021041441191917323],
  [0.012314014864481998, -0.020507649298898964, 1.330365926242124],
];

const P3: Matrix = [
  [608311 / 1250200, 189793 / 714400, 198249 / 1000160],
  [35783 / 156275, 247089 / 357200, 198249 / 2500400],
  [0, 32229 / 714400, 5220557 / 5000800],
];

const signedPower = (value: number, exponent: number) => Math.sign(value) * Math.abs(value) ** exponent;

interface Profile {
  matrix: Matrix;
  linearize?: (value: number) => number;
  d50?: true;
}

const profiles: Readonly<Record<string, Profile>> = {
  'display-p3': { matrix: P3, linearize: srgbToLinear },
  'display-p3-linear': { matrix: P3 },
  'a98-rgb': {
    matrix: [
      [573536 / 994567, 263643 / 1420810, 187206 / 994567],
      [591459 / 1989134, 6239551 / 9945670, 374412 / 4972835],
      [53769 / 1989134, 351524 / 4972835, 4929758 / 4972835],
    ],
    linearize: (value) => signedPower(value, 563 / 256),
  },
  'prophoto-rgb': {
    matrix: [
      [0.7977666449006423, 0.13518129740053308, 0.0313477341283922],
      [0.2880748288194013, 0.711835234241873, 0.00008993693872564],
      [0, 0, 0.8251046025104602],
    ],
    linearize: (value) => Math.abs(value) <= 1 / 32 ? value / 16 : signedPower(value, 1.8),
    d50: true,
  },
  rec2020: {
    matrix: [
      [63426534 / 99577255, 20160776 / 139408157, 47086771 / 278816314],
      [26158966 / 99577255, 472592308 / 697040785, 8267143 / 139408157],
      [0, 19567812 / 697040785, 295819943 / 278816314],
    ],
    linearize: (value) => signedPower(value, 2.4),
  },
};

function transform(matrix: Matrix, [x, y, z]: Triplet): Triplet {
  const dot = ([a, b, c]: Triplet) => a * x + b * y + c * z;
  return [dot(matrix[0]), dot(matrix[1]), dot(matrix[2])];
}

function xyzToSrgb(xyz: Triplet, d50 = false): Triplet | null {
  const linear = transform(XYZ_TO_LINEAR_SRGB, d50 ? transform(D50_TO_D65, xyz) : xyz);
  const lab = linearSrgbToOklab(...linear);
  return lab.every(Number.isFinite) ? oklabToSrgbClipped(...lab) : null;
}

export function wideRgbToSrgb(space: string, rgb: Triplet): Triplet | null {
  if (space === 'xyz' || space === 'xyz-d65' || space === 'xyz-d50') return xyzToSrgb(rgb, space === 'xyz-d50');
  const profile = getOwn(profiles, space);
  if (!profile) return null;
  const { linearize } = profile;
  const [r, g, b] = rgb;
  const linear: Triplet = linearize ? [linearize(r), linearize(g), linearize(b)] : rgb;
  return xyzToSrgb(transform(profile.matrix, linear), profile.d50);
}

export function labToSrgb(lightness: number, a: number, b: number): Triplet | null {
  const y = (lightness + 16) / 116;
  const undistort = (value: number) => value > 6 / 29 ? value ** 3 : (116 * value - 16) / (24389 / 27);
  return xyzToSrgb([
    undistort(y + a / 500) * (0.3457 / 0.3585),
    undistort(y),
    undistort(y - b / 200) * ((1 - 0.3457 - 0.3585) / 0.3585),
  ], true);
}
