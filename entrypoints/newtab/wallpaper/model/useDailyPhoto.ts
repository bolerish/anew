import { useEffect, useState } from "react";

import type { Photo } from "../api/list";
import { pickPhotoOfTheDay } from "../lib/photo-of-the-day";
import { loadWallpaperList } from "./wallpaper";

/**
 * Today's curated photo, picked by the user's local date when the page opens.
 *
 * @returns `loading` until the list is read, then `photo`, which is `null` when no list could be loaded.
 * @example
 * const { photo } = useDailyPhoto();
 */
export function useDailyPhoto() {
  const [state, setState] = useState<{ photo: Photo | null; loading: boolean }>({ photo: null, loading: true });
  useEffect(() => {
    let active = true;
    void loadWallpaperList().then(
      (photos) => {
        if (active) setState({ photo: pickPhotoOfTheDay(photos, new Date()), loading: false });
      },
      () => {
        if (active) setState({ photo: null, loading: false });
      },
    );
    return () => {
      active = false;
    };
  }, []);
  return state;
}
