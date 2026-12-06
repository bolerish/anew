import { z } from "zod";
import { useStorageValue } from "~shared/hooks/useStorageValue";
import { notifyError } from "~shared/lib/notify-error";
import { validateStorage } from "~shared/lib/validated-storage";
import { updateStoredValue } from "~shared/lib/write-lock";

import { storage } from "#imports";

/** The folder shown on the right of the sources panel when it was last closed. */
export const viewedFolderStorage = validateStorage(
  storage.defineItem<string | null>("local:newtab:feed:viewed-folder:v1", { fallback: null }),
  z.string().nullable().catch(null),
);

export function useViewedFolder(): string | null {
  return useStorageValue(viewedFolderStorage, () => null);
}

export async function setViewedFolder(id: string) {
  try {
    await updateStoredValue(viewedFolderStorage, () => id);
  } catch (error) {
    await notifyError(error);
  }
}
