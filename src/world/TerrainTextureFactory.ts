import * as THREE from 'three';

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function paintOrganicNoise(
  ctx: CanvasRenderingContext2D,
  size: number,
  baseColor: string,
  blotches: Array<{ color: string; count: number; minR: number; maxR: number; alpha: number }>,
  seed: number,
): void {
  const rand = seededRandom(seed);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  for (const layer of blotches) {
    ctx.fillStyle = layer.color;
    ctx.globalAlpha = layer.alpha;
    for (let i = 0; i < layer.count; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = layer.minR + rand() * (layer.maxR - layer.minR);
      // Wrap across edges for seamless tiling
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          ctx.beginPath();
          ctx.arc(x + ox * size, y + oy * size, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  ctx.globalAlpha = 1;
}

export interface TerrainTextures {
  basePlain: THREE.CanvasTexture;
  orchard: THREE.CanvasTexture;
  farmland: THREE.CanvasTexture;
  meadow: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  scrub: THREE.CanvasTexture;
  urban: THREE.CanvasTexture;
  commercial: THREE.CanvasTexture;
  industrial: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
}

export function createTerrainTextures(): TerrainTextures {
  // 1. Warm Extremadura plain (base ground outside specific polygons)
  const basePlain = createCanvasTexture(256, (ctx, s) => {
    paintOrganicNoise(
      ctx,
      s,
      '#dfd9c3',
      [
        { color: '#d4cdb2', count: 55, minR: 12, maxR: 34, alpha: 0.35 },
        { color: '#e8e3cf', count: 45, minR: 10, maxR: 28, alpha: 0.32 },
        { color: '#c8c4a6', count: 80, minR: 3, maxR: 10, alpha: 0.22 },
      ],
      101,
    );
  });

  // 2. Olive groves / orchards (characteristic of La Albuera!)
  const orchard = createCanvasTexture(256, (ctx, s) => {
    paintOrganicNoise(
      ctx,
      s,
      '#c7d3a6',
      [
        { color: '#bcc998', count: 40, minR: 12, maxR: 28, alpha: 0.3 },
        { color: '#d4dcb7', count: 35, minR: 8, maxR: 22, alpha: 0.25 },
      ],
      202,
    );
    // Subtle rows of olive tree canopies
    const rand = seededRandom(203);
    const step = 25.6;
    for (let gy = 0; gy < 10; gy++) {
      for (let gx = 0; gx < 10; gx++) {
        const cx = (gx + 0.5) * step + (rand() - 0.5) * 3.5;
        const cy = (gy + 0.5) * step + (rand() - 0.5) * 3.5;
        const r = 4.2 + rand() * 2.2;
        // Soft shadow
        ctx.fillStyle = 'rgba(72, 92, 54, 0.22)';
        ctx.beginPath();
        ctx.arc(cx + 1.8, cy + 1.8, r, 0, Math.PI * 2);
        ctx.fill();
        // Olive canopy dot
        ctx.fillStyle = rand() > 0.4 ? '#8ca66b' : '#7d985d';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });

  // 3. Farmland (plowed soil / wheat fields)
  const farmland = createCanvasTexture(256, (ctx, s) => {
    paintOrganicNoise(
      ctx,
      s,
      '#ddd3b0',
      [
        { color: '#d1c49c', count: 40, minR: 14, maxR: 34, alpha: 0.3 },
        { color: '#e6dec0', count: 30, minR: 10, maxR: 26, alpha: 0.25 },
      ],
      303,
    );
    // Subtle agricultural furrow stripes
    ctx.strokeStyle = 'rgba(166, 150, 108, 0.22)';
    ctx.lineWidth = 2;
    for (let y = 4; y < s; y += 12) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y);
      ctx.stroke();
    }
  });

  // 4. Meadow / grass
  const meadow = createCanvasTexture(256, (ctx, s) => {
    paintOrganicNoise(
      ctx,
      s,
      '#c5d6a4',
      [
        { color: '#b4c98e', count: 60, minR: 10, maxR: 28, alpha: 0.32 },
        { color: '#d4e2b8', count: 50, minR: 8, maxR: 22, alpha: 0.28 },
        { color: '#9fb879', count: 70, minR: 2, maxR: 6, alpha: 0.2 },
      ],
      404,
    );
  });

  // 5. Wood / forest
  const wood = createCanvasTexture(256, (ctx, s) => {
    paintOrganicNoise(
      ctx,
      s,
      '#99b57c',
      [
        { color: '#83a166', count: 70, minR: 8, maxR: 20, alpha: 0.4 },
        { color: '#adc492', count: 50, minR: 6, maxR: 16, alpha: 0.3 },
        { color: '#6f8c55', count: 90, minR: 3, maxR: 8, alpha: 0.32 },
      ],
      505,
    );
  });

  // 6. Scrub / dry bush
  const scrub = createCanvasTexture(256, (ctx, s) => {
    paintOrganicNoise(
      ctx,
      s,
      '#c9cea8',
      [
        { color: '#aeb988', count: 65, minR: 5, maxR: 14, alpha: 0.36 },
        { color: '#d9d8b8', count: 45, minR: 8, maxR: 22, alpha: 0.3 },
      ],
      606,
    );
  });

  // 7. Urban ground (La Albuera town footprint — clean warm light pavement)
  const urban = createCanvasTexture(256, (ctx, s) => {
    paintOrganicNoise(
      ctx,
      s,
      '#d9d6cf',
      [
        { color: '#cfccc3', count: 65, minR: 6, maxR: 18, alpha: 0.3 },
        { color: '#e3e0da', count: 55, minR: 5, maxR: 14, alpha: 0.28 },
      ],
      707,
    );
  });

  // 8. Commercial area
  const commercial = createCanvasTexture(256, (ctx, s) => {
    paintOrganicNoise(
      ctx,
      s,
      '#dfd5cf',
      [
        { color: '#d4c6be', count: 50, minR: 6, maxR: 16, alpha: 0.28 },
        { color: '#eae2dc', count: 40, minR: 5, maxR: 14, alpha: 0.24 },
      ],
      808,
    );
  });

  // 9. Industrial area
  const industrial = createCanvasTexture(256, (ctx, s) => {
    paintOrganicNoise(
      ctx,
      s,
      '#d2d0d4',
      [
        { color: '#c4c1c8', count: 55, minR: 6, maxR: 16, alpha: 0.32 },
        { color: '#dfdde2', count: 45, minR: 5, maxR: 14, alpha: 0.26 },
      ],
      909,
    );
  });

  // 10. Water (Ribera de La Albuera & ponds)
  const water = createCanvasTexture(256, (ctx, s) => {
    paintOrganicNoise(
      ctx,
      s,
      '#7cb4cf',
      [
        { color: '#6ca6c2', count: 45, minR: 10, maxR: 28, alpha: 0.3 },
        { color: '#95c7df', count: 40, minR: 8, maxR: 22, alpha: 0.28 },
      ],
      1010,
    );
  });

  return {
    basePlain,
    orchard,
    farmland,
    meadow,
    wood,
    scrub,
    urban,
    commercial,
    industrial,
    water,
  };
}
