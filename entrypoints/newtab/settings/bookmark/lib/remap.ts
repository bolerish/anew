/**
 * Moves the settings of folders created in an edit session from their temporary ids to the browser's ids.
 *
 * @template T - The bookmark settings. Only their folder-keyed records and layout columns are read.
 * @param settings - The settings that still hold temporary ids. They are not mutated.
 * @param createdIds - Each temporary id mapped to the browser's id.
 * @returns A copy of the settings keyed and laid out by the browser's ids.
 */
export function remapCreatedIds<
  T extends {
    folderDisplays?: Record<string, unknown>;
    folderViews: Record<string, unknown>;
    layouts: Record<string, { columns: string[][] }>;
  },
>(settings: T, createdIds: ReadonlyMap<string, string>): T {
  const remapped = structuredClone(settings);
  for (const [temporary, real] of createdIds) {
    if (remapped.folderDisplays?.[temporary]) {
      remapped.folderDisplays[real] = remapped.folderDisplays[temporary];
      delete remapped.folderDisplays[temporary];
    }
    if (remapped.folderViews[temporary]) {
      remapped.folderViews[real] = remapped.folderViews[temporary];
      delete remapped.folderViews[temporary];
    }
    for (const layout of Object.values(remapped.layouts))
      layout.columns = layout.columns.map((column) => column.map((id) => (id === temporary ? real : id)));
    if (remapped.layouts[temporary]) {
      remapped.layouts[real] = remapped.layouts[temporary];
      delete remapped.layouts[temporary];
    }
  }
  return remapped;
}
