import type { ReactNode } from 'react';
import './Panel.css';

interface Props {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

/** Framed container with gold corners, like the LoL client modals. */
export default function Panel({ title, subtitle, children }: Props) {
  return (
    <section className="panel">
      <span className="panel__corner panel__corner--tl" />
      <span className="panel__corner panel__corner--tr" />
      <span className="panel__corner panel__corner--bl" />
      <span className="panel__corner panel__corner--br" />
      <header className="panel__header">
        <h2 className="panel__title">{title}</h2>
        {subtitle && <span className="panel__subtitle">{subtitle}</span>}
      </header>
      <div className="panel__body">{children}</div>
    </section>
  );
}
