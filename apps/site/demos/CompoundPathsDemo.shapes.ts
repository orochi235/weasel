/** The compound paths demo's cast: each one a single `Path`, placed where it opens. */
import { asPolygonPath, composePath, joinPaths, PathBuilder, polygonFromPoints, translatePath, type Path } from '@weasel-js/geom';

function ghost(): Path {
  const b = new PathBuilder().setFillRule('evenodd');
  // Body outline: rounded dome with wavy bottom (Q segments for curls).
  b.moveTo(60, 110);
  b.quadTo(60, 40, 140, 40);
  b.quadTo(220, 40, 220, 110);
  b.lineTo(220, 200);
  b.quadTo(205, 230, 190, 200);
  b.quadTo(175, 170, 160, 200);
  b.quadTo(145, 230, 130, 200);
  b.quadTo(115, 170, 100, 200);
  b.quadTo(85, 230, 70, 200);
  b.quadTo(60, 180, 60, 160);
  b.close();
  // Eye holes — inner subpaths, which even-odd filling punches out.
  b.moveTo(105, 110); b.lineTo(120, 110); b.lineTo(120, 135); b.lineTo(105, 135); b.close();
  b.moveTo(160, 110); b.lineTo(175, 110); b.lineTo(175, 135); b.lineTo(160, 135); b.close();
  return b.build();
}

function duck(): Path {
  // Body is the "parent" frame; head/beak/eye are authored in the body's
  // local space (origin at body's top-left) and lifted via composePath. Eye
  // is a small inner subpath rather than a separate shape so the duck stays
  // one selectable/draggable unit. Body, head and beak wind one way and the
  // eye the other, so the joined path's nonzero fill punches out only the eye.
  const body = polygonFromPoints([
    { x: 90, y: 60 }, { x: 150, y: 70 }, { x: 160, y: 100 },
    { x: 130, y: 130 }, { x: 30, y: 130 }, { x: 0, y: 95 },
    { x: 20, y: 60 },
  ]);
  // Head/beak/eye in body's local frame (origin at body AABB top-left = (0, 60)).
  const headLocal = polygonFromPoints([
    { x: 70, y: -50 }, { x: 110, y: -55 }, { x: 130, y: -30 },
    { x: 125, y: 0 }, { x: 90, y: 5 }, { x: 70, y: -20 },
  ]);
  const beakLocal = polygonFromPoints([
    { x: 130, y: -35 }, { x: 165, y: -30 }, { x: 165, y: -18 }, { x: 130, y: -22 },
  ]);
  const eyeLocal = polygonFromPoints([
    { x: 95, y: -35 }, { x: 95, y: -28 }, { x: 102, y: -28 }, { x: 102, y: -35 },
  ]);
  return joinPaths([body, ...[headLocal, beakLocal, eyeLocal].map((p) => asPolygonPath(composePath(body, p)))]);
}

function pilferer(): Path {
  // Disjoint subpaths under one pose: hat + cape, no touching.
  const b = new PathBuilder();
  // Hat brim + crown.
  b.moveTo(0, 30); b.lineTo(90, 30); b.lineTo(90, 40); b.lineTo(0, 40); b.close();
  b.moveTo(20, 0); b.lineTo(70, 0); b.lineTo(70, 30); b.lineTo(20, 30); b.close();
  // Cape (separate subpath, gap above).
  b.moveTo(0, 70); b.lineTo(90, 70); b.lineTo(110, 130); b.lineTo(-20, 130); b.close();
  return b.build();
}

function goose(): Path {
  // Tall, narrow — long neck up, plump body at bottom. Single non-self-
  // intersecting outline so winding-fill matches the visual silhouette.
  return polygonFromPoints([
    { x: 35, y: 0 },   // beak top
    { x: 55, y: 5 },
    { x: 50, y: 18 },
    { x: 45, y: 30 },  // neck top right
    { x: 45, y: 180 },
    { x: 75, y: 195 },
    { x: 80, y: 230 },
    { x: 60, y: 250 },
    { x: 20, y: 250 },
    { x: 0, y: 230 },
    { x: 5, y: 195 },
    { x: 35, y: 180 }, // neck bottom left
    { x: 35, y: 30 },  // neck top left
    { x: 30, y: 18 },
    { x: 25, y: 5 },
  ]);
}

function octopus(): Path {
  const b = new PathBuilder();
  // Central body: closed blob.
  const cx = 100, cy = 100, r = 35;
  b.moveTo(cx + r, cy);
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  b.close();
  // Eight tentacles as open polylines (no close).
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sx = cx + Math.cos(a) * r;
    const sy = cy + Math.sin(a) * r;
    b.moveTo(sx, sy);
    for (let k = 1; k <= 6; k++) {
      const t = k / 6;
      const wob = Math.sin(t * Math.PI * 2 + i) * 12;
      const ex = sx + Math.cos(a) * 70 * t + Math.cos(a + Math.PI / 2) * wob;
      const ey = sy + Math.sin(a) * 70 * t + Math.sin(a + Math.PI / 2) * wob;
      b.lineTo(ex, ey);
    }
  }
  return b.build();
}

export const CAST: { id: string; pose: Path; fill: string; stroke: string }[] = [
  { id: 'ghost',    pose: translatePath(ghost(), 40, 40),     fill: '#e8e8f0', stroke: '#1a130d' },
  { id: 'duck',     pose: translatePath(duck(), 330, 60),     fill: '#f5c542', stroke: '#7a5b10' },
  { id: 'pilferer', pose: translatePath(pilferer(), 540, 60), fill: '#2a2a32', stroke: '#000' },
  { id: 'goose',    pose: translatePath(goose(), 620, 200),   fill: '#fafafa', stroke: '#1a130d' },
  { id: 'octopus',  pose: translatePath(octopus(), 50, 240),  fill: '#c47ad4', stroke: '#5a2e6a' },
];
