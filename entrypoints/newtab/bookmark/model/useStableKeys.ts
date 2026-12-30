import { useState } from "react";

type KeyedGroup = { key: number; ids: readonly string[] };

/**
 * React keys for rows or columns of folders. A group keeps its key while it holds most of the folders it had, so that
 * adding, deleting, or moving one folder does not build all the others again.
 *
 * Neither the folders nor the position can be the key: the folders are what changes, and a new or emptied group moves
 * the position of those after it.
 *
 * @param groups The folder ids of each group, in the order on the page.
 * @returns One key for each group, unique among them.
 * @example
 * const columnKeys = useStableKeys(layout.columns);
 */
export function useStableKeys(groups: readonly (readonly string[])[]): number[] {
  const [shown, setShown] = useState(() => matchGroups([], groups));
  const isSame =
    shown.length === groups.length && shown.every(({ ids }, index) => ids.join("|") === groups[index].join("|"));
  if (isSame) return shown.map(({ key }) => key);

  const next = matchGroups(shown, groups);
  setShown(next);
  return next.map(({ key }) => key);
}

/** Gives each group the key of the earlier group it shares the most folders with. The largest share picks first. */
function matchGroups(previous: readonly KeyedGroup[], groups: readonly (readonly string[])[]): KeyedGroup[] {
  const matches = groups
    .flatMap((ids, index) =>
      previous.map((group) => ({ index, key: group.key, shared: ids.filter((id) => group.ids.includes(id)).length })),
    )
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared);
  const keys = new Map<number, number>();
  const taken = new Set<number>();
  for (const { index, key } of matches) {
    if (keys.has(index) || taken.has(key)) continue;
    keys.set(index, key);
    taken.add(key);
  }

  let nextKey = Math.max(-1, ...previous.map(({ key }) => key)) + 1;
  return groups.map((ids, index) => ({ key: keys.get(index) ?? nextKey++, ids }));
}
