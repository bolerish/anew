import { useEffect, useRef, useState, type FocusEvent, type RefObject } from "react";

/** More than a screen, so a post is complete before it is scrolled to. */
const MARGIN = "1500px 0px";

const arrivals = new WeakMap<Element, () => void>();
/** One observer for all the posts of a scroll area. */
const observers = new WeakMap<Element, IntersectionObserver>();

function getObserver(scrollArea: Element) {
  let observer = observers.get(scrollArea);
  if (!observer) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) arrivals.get(entry.target)?.();
      },
      // With `scrollMargin`, no root is needed, and Chrome then does less work for each frame of a scroll. A browser
      // without it needs the scroll area as the root, or a post is completed only when it is already visible.
      {
        root: "scrollMargin" in IntersectionObserver.prototype ? null : scrollArea,
        rootMargin: MARGIN,
        scrollMargin: MARGIN,
      } as IntersectionObserverInit,
    );
    observers.set(scrollArea, observer);
  }
  return observer;
}

/** Whether an article has come near the visible part of its scroll area. Once near, it stays near. */
export function useNearView(scrollArea: RefObject<Element | null>, isKnownNear: boolean) {
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(isKnownNear);
  if (isKnownNear && !near) setNear(true);
  useEffect(() => {
    const element = ref.current;
    if (near || !element || !scrollArea.current) return;
    const observer = getObserver(scrollArea.current);
    arrivals.set(element, () => setNear(true));
    observer.observe(element);
    return () => {
      arrivals.delete(element);
      observer.unobserve(element);
    };
  }, [near, scrollArea]);
  return { ref, near };
}

/**
 * For the list's `onFocus`: the focused article and the ones beside it are near at once. The observer reports a moment
 * later, and the next Tab must already find their controls.
 */
export function bringNearOnFocus(e: FocusEvent<HTMLElement>) {
  const articles = [...e.currentTarget.querySelectorAll("article")];
  const index = articles.findIndex((article) => article.contains(e.target));
  if (index < 0) return;
  for (const article of articles.slice(Math.max(0, index - 1), index + 2)) arrivals.get(article)?.();
}
