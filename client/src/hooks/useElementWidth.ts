import { useCallback, useRef, useState } from 'react';

/**
 * Tracks the rendered width of an element, so SVG charts can draw at native size.
 * Uses a callback ref so it also works when the element mounts after a loading state.
 */
export function useElementWidth<T extends HTMLElement>(fallback = 600) {
  const [width, setWidth] = useState(fallback);
  const observer = useRef<ResizeObserver | null>(null);

  const ref = useCallback((node: T | null) => {
    observer.current?.disconnect();
    if (!node) return;
    // Measure right away so the first paint already uses the real width (not the fallback).
    setWidth(node.getBoundingClientRect().width);
    observer.current = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.current.observe(node);
  }, []);

  return { ref, width };
}
