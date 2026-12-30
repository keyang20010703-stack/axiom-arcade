import { useEffect, useState } from 'react';

export type SpriteSet = Record<string, HTMLImageElement>;

// Keep simulation clocks stopped until every gameplay sprite can be drawn.
export function useSprites(keys: readonly string[]) {
  const [art, setArt] = useState<SpriteSet | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const images: SpriteSet = {};
    Promise.all(keys.map(async key => {
      const image = new Image();
      image.src = `/art/${key}.webp`;
      await image.decode();
      images[key] = image;
    })).then(() => {
      if (active) setArt(images);
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [keys, attempt]);

  const loading = (
    <div className="container" role="status">
      {failed ? <button className="btn" onClick={() => {
        setFailed(false);
        setAttempt(v => v + 1);
      }}>Artwork unavailable. Retry loading</button> : 'Loading artwork…'}
    </div>
  );
  return { art, loading };
}

export function sprite(ctx: CanvasRenderingContext2D, image: HTMLImageElement | HTMLCanvasElement, x: number, y: number, size: number) {
  const scale = size / Math.max(image.width, image.height);
  const w = scale * image.width, h = scale * image.height;
  ctx.drawImage(image, x - w / 2, y - h / 2, w, h);
}

export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, colour: string) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
  light.addColorStop(0, colour);
  light.addColorStop(1, 'transparent');
  ctx.fillStyle = light;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
