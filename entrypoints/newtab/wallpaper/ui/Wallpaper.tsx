import { motionVars } from "@bolerish/tokens/semantic.stylex";
import * as stylex from "@stylexjs/stylex";
import { useState } from "react";
import { useStorageValue } from "~shared/hooks/useStorageValue";
import { usePreferences } from "~shared/lib/preferences";

import { useDailyPhoto } from "../model/useDailyPhoto";
import { customImageStorage } from "../model/wallpaper";

const styles = stylex.create({
  // Behind everything in the page, above only the page color, which `html` paints and `body` leaves see-through.
  layer: { position: "fixed", inset: 0, zIndex: -1, overflow: "hidden", pointerEvents: "none" },
  image: {
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: "center",
    opacity: 0,
    transitionProperty: "opacity",
    transitionDuration: motionVars.durationSlow,
    transitionTimingFunction: motionVars.easingEnter,
  },
  shown: (opacity: number) => ({ opacity }),
});

/** The photo behind the new tab, chosen in the settings. Nothing is drawn while it is off or has no image. */
export function Wallpaper() {
  const { wallpaper } = usePreferences();
  if (wallpaper === "daily") return <DailyWallpaper />;
  if (wallpaper === "custom") return <CustomWallpaper />;
  return null;
}

function DailyWallpaper() {
  const { photo } = useDailyPhoto();
  return photo ? <WallpaperImage src={photo.url} /> : null;
}

function CustomWallpaper() {
  const image = useStorageValue(customImageStorage, () => null);
  return image ? <WallpaperImage src={image} /> : null;
}

/**
 * The photo, faded in once it has loaded so it never draws in strips. The page color shows through it, so text
 * keeps the contrast of the theme. The app's reduced-motion rule turns the fade off.
 */
function WallpaperImage({ src }: { src: string }) {
  const { wallpaperOpacity } = usePreferences();
  const [loaded, setLoaded] = useState(false);
  return (
    <div aria-hidden="true" {...stylex.props(styles.layer)}>
      <img
        src={src}
        alt=""
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        {...stylex.props(styles.image, loaded && styles.shown(wallpaperOpacity / 100))}
      />
    </div>
  );
}
