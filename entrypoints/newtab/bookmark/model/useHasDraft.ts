import { useEffect, useState } from "react";

/** Whether an add or rename form is open anywhere on the page, watched through its `data-bookmark-draft` mark. */
export function useHasDraft(): boolean {
  const [hasDraft, setHasDraft] = useState(false);
  useEffect(() => {
    const update = () => setHasDraft(Boolean(document.querySelector("[data-bookmark-draft]")));
    const observer = new MutationObserver(update);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-bookmark-draft"],
    });
    update();
    return () => observer.disconnect();
  }, []);
  return hasDraft;
}
