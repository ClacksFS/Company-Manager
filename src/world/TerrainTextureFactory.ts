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

  // 7. Urban ground (La Albuera city blocks — crisp concrete paving squares & sidewalk slabs)
  const urban = createCanvasTexture(256, (ctx, s) => {
    const rand = seededRandom(707);
    ctx.fillStyle = '#d4d3cd';
    ctx.fillRect(0, 0, s, s);

    // 8x8 concrete square slabs with subtle natural shade variation
    const tiles = 8;
    const step = s / tiles;
    for (let gy = 0; gy < tiles; gy++) {
      for (let gx = 0; gx < tiles; gx++) {
        const shade = Math.round(205 + (rand() - 0.5) * 14);
        ctx.fillStyle = `rgb(${shade}, ${shade - 1}, ${shade - 5})`;
        ctx.fillRect(gx * step + 1, gy * step + 1, step - 2, step - 2);

        // Subtle inner highlight on top-left edge of each concrete square
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(gx * step + 1, gy * step + 1, step - 2, 1.5);
        ctx.fillRect(gx * step + 1, gy * step + 1, 1.5, step - 2);
      }
    }

    // Crisp concrete expansion joint seams
    ctx.strokeStyle = 'rgba(110, 114, 120, 0.36)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= tiles; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(s, p);
      ctx.stroke();
    }

    // Fine concrete aggregate speckle
    for (let i = 0; i < 900; i++) {
      const x = rand() * s;
      const y = rand() * s;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(60,64,72,0.12)';
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  });

  // 8. Commercial area (lighter architectural concrete squares)
  const commercial = createCanvasTexture(256, (ctx, s) => {
    const rand = seededRandom(808);
    ctx.fillStyle = '#dad4ce';
    ctx.fillRect(0, 0, s, s);
    const tiles = 8;
    const step = s / tiles;
    for (let gy = 0; gy < tiles; gy++) {
      for (let gx = 0; gx < tiles; gx++) {
        const shade = Math.round(214 + (rand() - 0.5) * 12);
        ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 8})`;
        ctx.fillRect(gx * step + 1, gy * step + 1, step - 2, step - 2);
      }
    }
    ctx.strokeStyle = 'rgba(115, 108, 104, 0.34)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= tiles; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(s, p);
      ctx.stroke();
    }
  });

  // 9. Industrial area (larger heavy concrete slabs)
  const industrial = createCanvasTexture(256, (ctx, s) => {
    const rand = seededRandom(909);
    ctx.fillStyle = '#c8c9ce';
    ctx.fillRect(0, 0, s, s);
    const tiles = 4;
    const step = s / tiles;
    for (let gy = 0; gy < tiles; gy++) {
      for (let gx = 0; gx < tiles; gx++) {
        const shade = Math.round(196 + (rand() - 0.5) * 12);
        ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade + 4})`;
        ctx.fillRect(gx * step + 1, gy * step + 1, step - 2, step - 2);
      }
    }
    ctx.strokeStyle = 'rgba(92, 96, 106, 0.42)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= tiles; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(s, p);
      ctx.stroke();
    }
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

let cachedAsphaltTexture: THREE.CanvasTexture | null = null;

/**
 * Generates a lightweight, seamless procedural asphalt grain texture for all roads & highways.
 */
export function getAsphaltTexture(): THREE.CanvasTexture | null {
  if (cachedAsphaltTexture) return cachedAsphaltTexture;
  if (typeof document === 'undefined') return null;

  cachedAsphaltTexture = createCanvasTexture(256, (ctx, s) => {
    const rand = seededRandom(4242);
    // Neutral mid-light base so MeshLambertMaterial.color tints each road tier accurately
    ctx.fillStyle = '#c8cdd4';
    ctx.fillRect(0, 0, s, s);

    // Subtle dark tar patches for worn realistic road surface
    for (let i = 0; i < 45; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const r = 10 + rand() * 24;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(90, 96, 108, 0.14)' : 'rgba(225, 230, 238, 0.12)';
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          ctx.beginPath();
          ctx.arc(x + ox * s, y + oy * s, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Crisp mineral aggregate speckle grain
    for (let i = 0; i < 2400; i++) {
      const x = Math.floor(rand() * s);
      const y = Math.floor(rand() * s);
      const size = rand() > 0.82 ? 2 : 1;
      const bright = rand() > 0.5;
      ctx.fillStyle = bright
        ? `rgba(255, 255, 255, ${(0.08 + rand() * 0.14).toFixed(2)})`
        : `rgba(24, 28, 36, ${(0.12 + rand() * 0.18).toFixed(2)})`;
      ctx.fillRect(x, y, size, size);
    }

    // Subtle micro-cracks / weathered asphalt lines
    ctx.strokeStyle = 'rgba(30, 34, 42, 0.16)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      let cx = rand() * s;
      let cy = rand() * s;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let seg = 0; seg < 4; seg++) {
        cx += (rand() - 0.5) * 28;
        cy += (rand() - 0.5) * 28;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  });

  return cachedAsphaltTexture;
}

let cachedSidewalkTexture: THREE.CanvasTexture | null = null;

/**
 * Generates a crisp procedural sidewalk stone-paver texture for urban street borders.
 */
export function getSidewalkTexture(): THREE.CanvasTexture | null {
  if (cachedSidewalkTexture) return cachedSidewalkTexture;
  if (typeof document === 'undefined') return null;

  cachedSidewalkTexture = createCanvasTexture(256, (ctx, s) => {
    const rand = seededRandom(5151);
    ctx.fillStyle = '#dde1e6';
    ctx.fillRect(0, 0, s, s);

    const tiles = 16;
    const step = s / tiles;
    for (let gy = 0; gy < tiles; gy++) {
      for (let gx = 0; gx < tiles; gx++) {
        const shade = Math.round(218 + (rand() - 0.5) * 14);
        ctx.fillStyle = `rgb(${shade}, ${shade + 1}, ${shade + 3})`;
        ctx.fillRect(gx * step + 0.8, gy * step + 0.8, step - 1.6, step - 1.6);
      }
    }

    ctx.strokeStyle = 'rgba(100, 110, 122, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= tiles; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(s, p);
      ctx.stroke();
    }
  });

  return cachedSidewalkTexture;
}

let cachedStuccoTexture: THREE.CanvasTexture | null = null;

/**
 * Generates a subtle Mediterranean stucco/plaster facade texture with stone plinth band
 * so all 5 house colors gain realistic wall grain without extra draw calls.
 */
export function getStuccoWallTexture(): THREE.CanvasTexture | null {
  if (cachedStuccoTexture) return cachedStuccoTexture;
  if (typeof document === 'undefined') return null;

  cachedStuccoTexture = createCanvasTexture(256, (ctx, s) => {
    const rand = seededRandom(8844);
    ctx.fillStyle = '#f2f1ed';
    ctx.fillRect(0, 0, s, s);

    // Soft plaster trowel mottling
    for (let i = 0; i < 65; i++) {
      const x = rand() * s;
      const y = rand() * s;
      const r = 10 + rand() * 24;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(130,122,110,0.11)';
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          ctx.beginPath();
          ctx.arc(x + ox * s, y + oy * s, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Fine stucco mineral grit
    for (let i = 0; i < 1600; i++) {
      const x = rand() * s;
      const y = rand() * s;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(95,88,78,0.11)';
      ctx.fillRect(x, y, 1.5, 1.5);
    }

    // Subtle stone base plinth band near the bottom of the wall
    ctx.fillStyle = 'rgba(120, 114, 106, 0.22)';
    ctx.fillRect(0, s - 34, s, 34);
    ctx.fillStyle = 'rgba(85, 80, 74, 0.28)';
    ctx.fillRect(0, s - 35, s, 2);
  });

  return cachedStuccoTexture;
}
