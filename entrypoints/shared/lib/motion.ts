import { useLayoutEffect } from "react";

import { usePreferences } from "./preferences";

/** Mark the page root with the motion setting, and whether motion is reduced once the system preference is applied. */
export function useMotionSync() {
  const { motion } = usePreferences();
  useLayoutEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      document.documentElement.dataset.bolerishMotion = motion;
      document.documentElement.dataset.motionReduced = String(
        motion === "off" || (motion === "system" && media.matches),
      );
    };
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [motion]);
}
