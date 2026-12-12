/** The longest edge, in pixels, of an image the user picks. Larger images are scaled down to it. */
export const MAX_IMAGE_EDGE = 2560;
const JPEG_QUALITY = 0.85;

/**
 * Scale an image the user picked down to the wallpaper size and encode it as a JPEG data URL. This is the only
 * part that needs a real canvas.
 *
 * @param file - An image file.
 * @returns A `data:image/jpeg` URL at most `MAX_IMAGE_EDGE` pixels on its long edge.
 * @throws {Error} When the browser cannot decode the file as an image.
 * @example
 * const dataUrl = await encodeWallpaper(input.files[0]);
 */
export async function encodeWallpaper(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height, MAX_IMAGE_EDGE);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is not available");
    context.drawImage(bitmap, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  } finally {
    bitmap.close();
  }
}

/**
 * The size of an image scaled down, keeping its proportions, so its long edge is at most `maxEdge`. A smaller
 * image keeps its size.
 *
 * @param width - The image width in pixels.
 * @param height - The image height in pixels.
 * @param maxEdge - The longest edge allowed, in pixels.
 * @returns Whole pixel sizes, each at least 1.
 * @example
 * fitWithin(5120, 2880, 2560); // { width: 2560, height: 1440 }
 */
export function fitWithin(width: number, height: number, maxEdge: number) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
