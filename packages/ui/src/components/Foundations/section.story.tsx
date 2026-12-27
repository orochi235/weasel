import type { ReactElement, ReactNode, Ref } from 'react';
import s from './Foundations.module.css';

/** One titled section of the foundations gallery. */
export function Section({ title, children, ref }: { title: string; children: ReactNode; ref?: Ref<HTMLElement> }): ReactElement {
  return (
    <section ref={ref} className={s.section}>
      <h2 className={s.sectionTitle}>{title}</h2>
      {children}
    </section>
  );
}
