import { useEffect, useEffectEvent, useRef, type ComponentProps } from "react";

type HeroImageProps = Pick<ComponentProps<"img">, "className" | "style"> & {
  src: string;
  onError: () => void;
  /** Show the first frame instead of the moving picture. */
  still: boolean;
};

/**
 * A post's picture. A GIF that should not play is drawn once, as its first frame, on a canvas. The canvas is
 * only for showing it, so a picture from another site is no problem. The moving picture is not even in the
 * page until it is wanted.
 */
export function HeroImage({ src, still, className, style, onError }: HeroImageProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const failed = useEffectEvent(onError);
  useEffect(() => {
    if (!still) return;
    const picture = new Image();
    picture.referrerPolicy = "no-referrer";
    picture.onload = () => {
      const target = canvas.current;
      if (!target) return;
      target.width = picture.naturalWidth;
      target.height = picture.naturalHeight;
      target.getContext("2d")?.drawImage(picture, 0, 0);
    };
    picture.onerror = failed;
    picture.src = src;
    return () => {
      picture.onload = null;
      picture.onerror = null;
    };
  }, [src, still]);

  if (still) return <canvas ref={canvas} aria-hidden="true" className={className} style={style} />;
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={onError}
      className={className}
      style={style}
    />
  );
}
