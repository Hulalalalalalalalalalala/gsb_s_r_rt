import { useRef, useEffect } from 'react';
import * as THREE from 'three';

export function useIntersectionProgress(elementRef) {
  const progressRef = useRef(0);
  const rafRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    const calculateVisibility = () => {
      const rect = element.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      
      const visibleTop = Math.max(0, rect.top);
      const visibleBottom = Math.min(viewportHeight, rect.bottom);
      const visibleHeight = Math.max(0, visibleBottom - visibleTop);
      
      const elementHeight = rect.height;
      progressRef.current = elementHeight > 0 ? visibleHeight / elementHeight : 0;
    };

    const update = () => {
      calculateVisibility();
      rafRef.current = requestAnimationFrame(update);
    };

    rafRef.current = requestAnimationFrame(update);
    window.addEventListener('resize', calculateVisibility);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
      window.removeEventListener('resize', calculateVisibility);
    };
  }, [elementRef]);

  return progressRef;
}

export function useReducedMotion() {
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mediaQuery.matches;

    const handler = (e) => {
      reducedMotionRef.current = e.matches;
    };

    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  return reducedMotionRef;
}

export function damp(current, target, factor, delta) {
  const lerpFactor = 1 - Math.exp(-factor * delta);
  return THREE.MathUtils.lerp(current, target, lerpFactor);
}
