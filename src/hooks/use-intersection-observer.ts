'use client';

import { useEffect, useEffectEvent, useRef } from 'react';

type UseIntersectionObserverOptions = {
  enabled?: boolean;
  onIntersect: () => void;
  rootMargin?: string;
  threshold?: number;
};

export const useIntersectionObserver = <
  T extends HTMLElement = HTMLDivElement,
>({
  enabled = true,
  rootMargin = '0px',
  threshold = 0.5,
  onIntersect,
}: UseIntersectionObserverOptions) => {
  const targetRef = useRef<T>(null);
  const handleIntersect = useEffectEvent(onIntersect);

  useEffect(() => {
    const target = targetRef.current;
    if (!enabled || !target) return;

    let frameId: number | null = null;
    let inFlight = false;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry?.isIntersecting && !inFlight) {
          inFlight = true;
          handleIntersect();

          frameId = requestAnimationFrame(() => {
            inFlight = false;
            frameId = null;
          });
        }
      },
      { rootMargin, threshold },
    );

    observer.observe(target);

    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [enabled, rootMargin, threshold]);

  return targetRef;
};
