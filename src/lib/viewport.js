import { useEffect, useRef, useState } from 'react';

export function useReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mediaQuery.matches);

    const handler = (e) => setReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  return reducedMotion;
}

export function useElementVisibility(elementRef) {
  const visibilityRef = useRef(0);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!elementRef.current) return;

    const calculateVisibility = () => {
      const element = elementRef.current;
      if (!element) return 0;

      const rect = element.getBoundingClientRect();
      const viewportHeight = window.innerHeight;

      const overlapTop = Math.max(0, rect.top);
      const overlapBottom = Math.min(viewportHeight, rect.bottom);
      const overlapHeight = Math.max(0, overlapBottom - overlapTop);

      const visibility = overlapHeight / rect.height;
      visibilityRef.current = Math.max(0, Math.min(1, visibility));

      return visibilityRef.current;
    };

    const update = () => {
      calculateVisibility();
      rafRef.current = requestAnimationFrame(update);
    };

    rafRef.current = requestAnimationFrame(update);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [elementRef]);

  return visibilityRef;
}

export function lerp(start, end, t) {
  return start * (1 - t) + end * t;
}
