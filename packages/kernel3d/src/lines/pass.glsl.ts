import { LOG_DEPTH_GLSL } from '../logDepth';
import { HEAD_MIN_PX, HEAD_OVERDRAW } from './head';
import { ROLE_JOIN, ROLE_SHAFT_END, ROLE_TIP } from './pack';

/**
 * A line is expanded in screen space after projection: its width and its head
 * are pixels, so a line across the whole scene is as legible as one beside the
 * camera. Every vertex carries both ends of its segment, which is what gives
 * it a direction on screen.
 *
 * The shaft stops under the head at a length along the run, so it is cut where
 * it lies. The head is aimed at the tip from the point a head's length back
 * along the run, so it covers a bend and meets its shaft; that point is found
 * by the segment holding it, each segment carrying the head's vertices, so no
 * vertex interpolates past its own segment's ends. The scale a head is sized
 * by is read from the run's last segment, which every vertex of the run
 * carries, so every segment cuts its shaft at the same place.
 */
export const LINE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 a_from;
layout(location = 1) in vec3 a_to;
layout(location = 2) in vec3 a_adj;
layout(location = 3) in vec2 a_corner;
layout(location = 4) in vec3 a_along;
layout(location = 5) in vec4 a_shape;
layout(location = 6) in vec3 a_apex;
layout(location = 7) in vec4 a_apexBack;
layout(location = 8) in vec4 a_color;
uniform mat4 u_viewProjection;
/* Half the viewport in CSS pixels: ndc times this is pixels. */
uniform vec2 u_halfViewport;
out vec4 v_color;
const float OVERDRAW = ${HEAD_OVERDRAW.toFixed(3)};
const float MIN_HEAD = ${HEAD_MIN_PX.toFixed(3)};
/* How far a bisector may stretch before the corner is let go for a bevel; a hairpin would run to infinity. */
const float MITER_LIMIT = 4.0;
const vec4 CULLED = vec4(0.0, 0.0, 2.0, 1.0);

vec2 screenOf(vec4 c) { return c.xy / c.w * u_halfViewport; }

/* backFromTip in head.ts, repeated: how far back along the run from the tip a point d pixels back on screen lies.
   On the last segment perspective is inverted exactly, from the clip w at its two ends; past it, at the tip's scale. */
float backFromTip(float d, float tipPx, float reach, float wTip, float wBack) {
  if (d <= tipPx) {
    float s = d / tipPx;
    return reach * s * wTip / (wBack * (1.0 - s) + s * wTip);
  }
  return d * reach / tipPx;
}

/* How a run splits between shaft and head on screen: the same for every vertex of the run, since each reads it from
   the run's last segment alone, clipped to the near plane. Where that segment shows no length there is no head. */
struct Layout {
  vec4 tip;
  /* The last segment's start, or where it crosses the near plane. */
  vec4 tipBack;
  float tipPx;
  float reach;
  float headPx;
  float headHalf;
  float shaft;
  /* How far back from the tip the shaft stops, in the line's own units. */
  float cut;
};

Layout layoutOf() {
  Layout l;
  l.tip = u_viewProjection * vec4(a_apex, 1.0);
  l.tipBack = u_viewProjection * vec4(a_apexBack.xyz, 1.0);
  l.reach = a_apexBack.w;
  float np = l.tip.z + l.tip.w;
  float nq = l.tipBack.z + l.tipBack.w;
  /* A tip past the near plane has no head, and its shaft runs to the cut. */
  bool tipSeen = np >= 0.0 && l.tip.w > 0.0;
  if (tipSeen && nq < 0.0) {
    float t = np / (np - nq);
    l.tipBack = mix(l.tip, l.tipBack, t);
    l.reach *= t;
  }
  l.tipPx = tipSeen && l.reach > 0.0 && l.tipBack.w > 0.0 ? length(screenOf(l.tip) - screenOf(l.tipBack)) : 0.0;
  float density = l.tipPx > 0.0 ? l.tipPx / l.reach : 0.0;
  /* layoutLine in head.ts, repeated. */
  float shaftHalf = a_shape.x;
  float wanted = shaftHalf * a_shape.y;
  l.headPx = 0.0;
  l.headHalf = 0.0;
  l.shaft = shaftHalf;
  l.cut = 0.0;
  float capped = wanted > 0.0 && density > 0.0 ? min(wanted, a_shape.z * density * a_along.z) : 0.0;
  if (capped >= MIN_HEAD) {
    l.headPx = capped;
    l.headHalf = l.headPx * a_shape.w;
    l.shaft = min(shaftHalf * (l.headPx / wanted), l.headHalf * (1.0 - OVERDRAW));
    l.cut = backFromTip(l.headPx * (1.0 - OVERDRAW), l.tipPx, l.reach, l.tip.w, l.tipBack.w);
  }
  return l;
}

/* A head vertex. Every segment of a headed run carries the head's three; the one holding the point a head's length
   back along the run draws them, aimed from that point at the tip, so a head covers a bend and meets its shaft. */
vec4 headVertex(Layout l, vec4 ca0, vec4 cb0, float segLen, float toEnd, bool isTip, float side) {
  if (l.headPx <= 0.0) return CULLED;
  float back = min(backFromTip(l.headPx, l.tipPx, l.reach, l.tip.w, l.tipBack.w), a_along.z);
  bool first = toEnd + segLen >= a_along.z * (1.0 - 1e-6);
  if (!(toEnd < back && (back <= toEnd + segLen || first))) return CULLED;
  if (isTip) return l.tip;
  vec2 st = screenOf(l.tip);
  vec2 aim = normalize(st - screenOf(l.tipBack));
  /* The base takes the depth of the run where it stands, so the head is hidden only where the arrow is. */
  vec4 depth = l.tip;
  vec4 cBack = mix(ca0, cb0, max(0.0, 1.0 - (back - toEnd) / segLen));
  if (cBack.z + cBack.w >= 0.0 && cBack.w > 0.0) {
    vec2 v = st - screenOf(cBack);
    if (length(v) > 0.0) aim = normalize(v);
    depth = cBack;
  }
  vec2 base = st - aim * l.headPx + vec2(-aim.y, aim.x) * side * l.headHalf;
  return vec4(base / u_halfViewport * depth.w, depth.z, depth.w);
}

/* A shaft vertex: a corner of its segment's quad, cut at the near plane and under the head. */
vec4 shaftVertex(Layout l, vec4 ca0, vec4 cb0, float segLen, float toEnd, bool atEnd, float side) {
  /* An end past the near plane projects through the eye, so a segment straddling it is clipped there, as
     projectAabbToScreen clips a box's edges; one wholly past it is dropped. Clip space is linear in the
     world, so the cut's fraction of the segment is its fraction of the segment's length too. */
  float na = ca0.z + ca0.w;
  float nb = cb0.z + cb0.w;
  if (na < 0.0 && nb < 0.0) return CULLED;
  bool cutFrom = na < 0.0;
  bool cutTo = nb < 0.0;
  float tA = cutFrom ? na / (na - nb) : 0.0;
  float tB = cutTo ? na / (na - nb) : 1.0;
  /* An uncut end keeps its own clip position bit for bit, so the bevel at it, which reads the same point, agrees. */
  vec4 ca = cutFrom ? mix(ca0, cb0, tA) : ca0;
  vec4 cb = cutTo ? mix(ca0, cb0, tB) : cb0;
  if (ca.w <= 0.0 || cb.w <= 0.0) return CULLED;
  vec2 sa = screenOf(ca);
  vec2 sb = screenOf(cb);
  vec2 d = sb - sa;
  float L = length(d);
  vec2 dir = L > 0.0 ? d / L : vec2(1.0, 0.0);
  vec2 perp = vec2(-dir.y, dir.x);

  /* The fraction of the segment, from its start, where the shaft stops. */
  float fCut = l.cut > toEnd ? 1.0 - (l.cut - toEnd) / segLen : 1.0;
  float fEnd = min(tB, fCut);
  if (fEnd <= tA || segLen <= 0.0) return CULLED;
  /* Clip space is linear in the world, so a fraction of the segment lands at its true depth. */
  vec4 c = mix(ca0, cb0, atEnd ? fEnd : tA);
  vec2 miter = perp;
  float stretch = 1.0;
  /* Only an end that meets its neighbor miters; a shaft cut short under the head, or at the near plane, stays square,
     as does one past the miter limit, where the joint's bevel fills the outside of the turn. */
  /* A free end packs itself as its neighbor; that is read before projection, where the copies are equal bit for bit. */
  bool free = a_adj == (atEnd ? a_to : a_from);
  if (!free && (atEnd ? l.cut <= toEnd && !cutTo : !cutFrom)) {
    vec4 cc = atEnd ? cb0 : ca0;
    vec4 cj = u_viewProjection * vec4(a_adj, 1.0);
    float nc = cc.z + cc.w;
    float nj = cj.z + cj.w;
    /* A neighbor past the near plane is taken where its segment crosses it, by the same sum that segment cuts itself
       with, so both sides of the corner meet on one cross section. */
    if (nj < 0.0) cj = atEnd ? mix(cc, cj, nc / (nc - nj)) : mix(cj, cc, nj / (nj - nc));
    if (cj.w > 0.0) {
      vec2 sj = screenOf(cj);
      vec2 e = atEnd ? sj - sb : sa - sj;
      float eL = length(e);
      if (eL > 0.0) {
        vec2 o = e / eL;
        vec2 bisect = perp + vec2(-o.y, o.x);
        float bL = length(bisect);
        if (bL > 0.0001) {
          /* Half the bisector's length is the cosine of half the turn, the same sum from either side of it. */
          float cosHalf = 0.5 * bL;
          if (cosHalf > 1.0 / MITER_LIMIT) { miter = bisect / bL; stretch = 1.0 / cosHalf; }
        }
      }
    }
  }
  c.xy += miter * side * l.shaft * stretch / u_halfViewport * c.w;
  return c;
}

/* A bevel vertex at the joint between this segment, from a_from, and the next, to a_adj. It fills the outside of the
   turn where the miter is let go, so it reads the corner exactly as the two shaft ends there do, and is dropped
   wherever they miter or either stops short of the joint. */
vec4 joinVertex(Layout l, vec4 cp, vec4 cj, float toEnd, float side) {
  vec4 cn = u_viewProjection * vec4(a_adj, 1.0);
  float np = cp.z + cp.w;
  float nj = cj.z + cj.w;
  float nn = cn.z + cn.w;
  if (nj < 0.0 || l.cut > toEnd) return CULLED;
  if (np < 0.0) cp = mix(cp, cj, np / (np - nj));
  if (nn < 0.0) cn = mix(cj, cn, nj / (nj - nn));
  if (cp.w <= 0.0 || cj.w <= 0.0 || cn.w <= 0.0) return CULLED;
  vec2 sj = screenOf(cj);
  vec2 dIn = sj - screenOf(cp);
  vec2 dOut = screenOf(cn) - sj;
  float lIn = length(dIn);
  float lOut = length(dOut);
  if (lIn <= 0.0 || lOut <= 0.0) return CULLED;
  dIn = dIn / lIn;
  dOut = dOut / lOut;
  vec2 pIn = vec2(-dIn.y, dIn.x);
  vec2 pOut = vec2(-dOut.y, dOut.x);
  float bL = length(pIn + pOut);
  if (bL > 0.0001 && 0.5 * bL > 1.0 / MITER_LIMIT) return CULLED;
  /* The outside of a turn to the left is to the right. */
  float outer = dIn.x * dOut.y - dIn.y * dOut.x > 0.0 ? -1.0 : 1.0;
  vec2 off = side < -0.5 ? pIn : side > 0.5 ? pOut : vec2(0.0);
  cj.xy += off * outer * l.shaft / u_halfViewport * cj.w;
  return cj;
}

void main() {
  v_color = a_color;
  vec4 ca0 = u_viewProjection * vec4(a_from, 1.0);
  vec4 cb0 = u_viewProjection * vec4(a_to, 1.0);
  /* Lengths are measured back from the run's tip, so the stretch near it, where the head is cut, keeps its digits
     however long the run. */
  float segLen = a_along.x;
  float toEnd = a_along.y;
  float role = a_corner.x;
  float side = a_corner.y;
  Layout l = layoutOf();
  if (role > ${(ROLE_JOIN - 0.5).toFixed(1)}) {
    gl_Position = joinVertex(l, ca0, cb0, toEnd, side);
  } else if (role > ${(ROLE_SHAFT_END + 0.5).toFixed(1)}) {
    gl_Position = headVertex(l, ca0, cb0, segLen, toEnd, role > ${(ROLE_TIP - 0.5).toFixed(1)}, side);
  } else {
    gl_Position = shaftVertex(l, ca0, cb0, segLen, toEnd, role > 0.5, side);
  }
}`;

/** Flat color, straight alpha. */
export const LINE_FS = `#version 300 es
precision mediump float;
in vec4 v_color;
out vec4 fragColor;
void main() {
  fragColor = v_color;
}`;

/** {@link LINE_FS}, writing log depth. */
export const LINE_FS_LOG_DEPTH = `#version 300 es
precision highp float;
in vec4 v_color;
uniform vec3 u_logDepth;
out vec4 fragColor;
${LOG_DEPTH_GLSL}
void main() {
  fragColor = v_color;
  gl_FragDepth = weaselLogDepth(u_logDepth);
}`;
