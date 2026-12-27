import { useEffect, useRef, useState } from "react";

/** More than a screen, so a post is complete before it is scrolled to. */
const MARGIN = "1500px 0px";

const arrivals = new WeakMap<Element, () => void>();
let observer: IntersectionObserver | undefined;

/** One observer for every post. It is made on first use, because the list is not the first thing a new tab shows. */
function getObserver() {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) if (entry.isIntersecting) arrivals.get(entry.target)?.();
    },
    // The posts are in a scroll area of their own, which has its own margin.
    { rootMargin: MARGIN, scrollMargin: MARGIN } as IntersectionObserverInit,
  );
  return observer;
}

/** Whether an element has come near the visible part of its list. Once near, it stays near. */
export function useNearView(initiallyNear: boolean) {
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(initiallyNear);
  useEffect(() => {
    const element = ref.current;
    if (near || !element) return;
    arrivals.set(element, () => setNear(true));
    getObserver().observe(element);
    return () => getObserver().unobserve(element);
  }, [near]);
  return { ref, near };
}
