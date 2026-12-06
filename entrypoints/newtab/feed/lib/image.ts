/** Whether an image address points at a GIF, which can move. */
export function isGif(url: string): boolean {
  try {
    return new URL(url).pathname.toLowerCase().endsWith(".gif");
  } catch {
    return false;
  }
}
