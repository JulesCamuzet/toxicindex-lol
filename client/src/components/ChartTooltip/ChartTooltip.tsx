import type { ReactNode } from 'react';
import './ChartTooltip.css';

interface Props {
  x: number;
  y: number;
  /** Chart width, to keep the card inside the chart near its edges (phones). */
  containerWidth: number;
  children: ReactNode;
}

const HALF_CARD = 80; // about half the card width

/** Small floating card positioned (in px) relative to its chart container. */
export default function ChartTooltip({ x, y, containerWidth, children }: Props) {
  const left = Math.min(Math.max(x, HALF_CARD), Math.max(containerWidth - HALF_CARD, HALF_CARD));
  return (
    <div className="ctooltip" style={{ left, top: y }}>
      {children}
    </div>
  );
}
