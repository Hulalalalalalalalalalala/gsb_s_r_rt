import { useEffect, useRef, useCallback } from "react";
import { useLenis } from "lenis/react";

export const useScrollVisibility = (onVisibilityChange) => {
  const elementRef = useRef(null);
  const lenis = useLenis();
  const animationFrameRef = useRef(null);

  const calculateVisibility = useCallback(() => {
    if (!elementRef.current) return;

    const rect = elementRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;

    if (rect.bottom <= 0 || rect.top >= viewportHeight) {
      onVisibilityChange(0);
      return;
    }

    let visibleHeight;
    if (rect.top <= 0 && rect.bottom >= viewportHeight) {
      visibleHeight = viewportHeight;
    } else if (rect.top >= 0 && rect.bottom <= viewportHeight) {
      visibleHeight = rect.height;
    } else if (rect.top <= 0 && rect.bottom <= viewportHeight) {
      visibleHeight = rect.bottom;
    } else {
      visibleHeight = viewportHeight - rect.top;
    }

    const visibilityRatio = Math.max(0, Math.min(1, visibleHeight / rect.height));
    onVisibilityChange(visibilityRatio);
  }, [onVisibilityChange]);

  useEffect(() => {
    const update = () => {
      calculateVisibility();
      animationFrameRef.current = requestAnimationFrame(update);
    };

    animationFrameRef.current = requestAnimationFrame(update);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [calculateVisibility]);

  useEffect(() => {
    if (!lenis) return;

    const onScroll = () => {
      calculateVisibility();
    };

    lenis.on("scroll", onScroll);
    return () => {
      lenis.off("scroll", onScroll);
    };
  }, [lenis, calculateVisibility]);

  return elementRef;
};
