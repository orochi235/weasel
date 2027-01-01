import type { CSSProperties } from 'react';
import s from './BandEditor.module.css';

/** Reach into each neighbor by a quarter of its span, capped by the normal seam slop. */
export function SeamHit({ left, right }: { left: number; right: number }) {
  return <span aria-hidden="true" className={s.seamHit} style={{
    '--be-hit-left': `${left * 25}cqw`,
    '--be-hit-right': `${right * 25}cqw`,
  } as CSSProperties} />;
}
