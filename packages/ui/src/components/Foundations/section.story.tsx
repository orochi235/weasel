import type { ReactElement, ReactNode } from 'react';
import s from './Foundations.module.css';

/** One titled section of the foundations gallery. */
export function Section({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return (
    <section className={s.section}>
      <h2 className={s.sectionTitle}>{title}</h2>
      {children}
    </section>
  );
}
