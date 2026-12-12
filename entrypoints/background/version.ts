/**
 * Whether a released version comes before a major.minor release.
 *
 * @param version - A version such as "1.2.1".
 * @param major - The major number to compare with.
 * @param minor - The minor number to compare with.
 * @returns `true` when `version` is older than `major.minor.0`.
 * @example
 * isBefore("1.3.1", 1, 4); // true
 */
export function isBefore(version: string, major: number, minor: number): boolean {
  const [currentMajor = 0, currentMinor = 0] = version.split(".").map(Number);
  return currentMajor < major || (currentMajor === major && currentMinor < minor);
}
