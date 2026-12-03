import type { ReactNode } from 'react';
import './ChartTooltip.css';

interface Props {
  x: number;
  y: number;
  children: ReactNode;
}

/** Small floating card positioned (in px) relative to its chart container. */
export default function ChartTooltip({ x, y, children }: Props) {
  return (
    <div className="ctooltip" style={{ left: x, top: y }}>
      {children}
    </div>
  );
}
