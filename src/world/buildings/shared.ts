import * as THREE from 'three';

export interface AnimatedTractor {
  mesh: THREE.Group;
  centerX: number;
  centerZ: number;
  halfSpan: number;
  phase: number;
  speed: number;
}

// Lazy-cached procedural textures so Node.js tests work without a browser DOM
let cachedRoofTex: THREE.CanvasTexture | null = null;
let cachedSupermarketSignTex: THREE.CanvasTexture | null = null;

function getTileRoofTexture(): THREE.CanvasTexture | null {
  if (cachedRoofTex) return cachedRoofTex;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#b84c35';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 24) {
    ctx.fillStyle = '#8f3622';
    ctx.globalAlpha = 0.28;
    ctx.fillRect(0, y, 256, 5);
    ctx.globalAlpha = 1;
    for (let x = 0; x < 256; x += 22) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 2, y + 4, 8, 18);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x + 17, y + 4, 4, 18);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedRoofTex = tex;
  return tex;
}

export function getSupermarketSignTexture(): THREE.CanvasTexture | null {
  if (cachedSupermarketSignTex) return cachedSupermarketSignTex;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0b7a54';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 106, 512, 22);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 52px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUPERMERCADO', 256, 56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSupermarketSignTex = tex;
  return tex;
}

let cachedRoofMat: THREE.MeshLambertMaterial | null = null;
const RIDGE_MAT = new THREE.MeshLambertMaterial({ color: 0x8f3622 });

export function getTileRoofMaterial(): THREE.MeshLambertMaterial {
  if (cachedRoofMat) return cachedRoofMat;
  const roofTex = getTileRoofTexture();
  cachedRoofMat = roofTex
    ? new THREE.MeshLambertMaterial({ map: roofTex })
    : new THREE.MeshLambertMaterial({ color: 0xb84c35 });
  return cachedRoofMat;
}

export function createGableRoof(width: number, depth: number, height: number): THREE.Group {
  const g = new THREE.Group();
  const mat = getTileRoofMaterial();

  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.lineTo(width * 0.5, 0);
  shape.lineTo(0, height);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geom.translate(0, 0, -depth * 0.5);
  g.add(new THREE.Mesh(geom, mat));

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, depth + 0.14), RIDGE_MAT);
  ridge.position.set(0, height, 0);
  g.add(ridge);

  return g;
}

// Shared tree geometries & materials so all yard & farm trees reuse GPU buffers
const TREE_TRUNK_GEOM = new THREE.CylinderGeometry(0.2, 0.3, 1.6, 7);
const TREE_CANOPY_1_GEOM = new THREE.DodecahedronGeometry(1.3, 1);
const TREE_CANOPY_2_GEOM = new THREE.DodecahedronGeometry(0.95, 1);
const TREE_CANOPY_3_GEOM = new THREE.DodecahedronGeometry(0.85, 1);
const TREE_TRUNK_MAT = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
const TREE_LEAF_MAT_1 = new THREE.MeshLambertMaterial({ color: 0x4b7736 });
const TREE_LEAF_MAT_2 = new THREE.MeshLambertMaterial({ color: 0x5c8c42 });
for (const g of [TREE_TRUNK_GEOM, TREE_CANOPY_1_GEOM, TREE_CANOPY_2_GEOM, TREE_CANOPY_3_GEOM]) {
  g.userData.shared = true;
}
for (const m of [TREE_TRUNK_MAT, TREE_LEAF_MAT_1, TREE_LEAF_MAT_2, RIDGE_MAT]) {
  m.userData.shared = true;
}

export function createDetailedTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(TREE_TRUNK_GEOM, TREE_TRUNK_MAT);
  trunk.position.y = 0.8;
  g.add(trunk);

  const c1 = new THREE.Mesh(TREE_CANOPY_1_GEOM, TREE_LEAF_MAT_1);
  c1.position.set(0, 2.3, 0);
  g.add(c1);

  const c2 = new THREE.Mesh(TREE_CANOPY_2_GEOM, TREE_LEAF_MAT_2);
  c2.position.set(0.58, 2.75, 0.35);
  g.add(c2);

  const c3 = new THREE.Mesh(TREE_CANOPY_3_GEOM, TREE_LEAF_MAT_1);
  c3.position.set(-0.55, 2.55, -0.35);
  g.add(c3);

  if (scale !== 1) g.scale.setScalar(scale);
  return g;
}

export function createParkedSedan(colorHex: number): THREE.Group {
  const c = new THREE.Group();
  const paint = new THREE.MeshLambertMaterial({ color: colorHex });
  const glass = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x18181b });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.6, 3.7), paint);
  lower.position.y = 0.5;
  c.add(lower);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.54, 1.9), paint);
  cabin.position.set(0, 1.02, -0.15);
  c.add(cabin);

  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.4, 1.65), glass);
  wind.position.set(0, 1.02, -0.12);
  c.add(wind);

  const wheelGeom = new THREE.CylinderGeometry(0.26, 0.26, 0.2, 8);
  wheelGeom.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-0.84, 1.15], [0.84, 1.15], [-0.84, -1.15], [0.84, -1.15]]) {
    const w = new THREE.Mesh(wheelGeom, wheelMat);
    w.position.set(wx, 0.26, wz);
    c.add(w);
  }
  return c;
}

export function createStreetLamp(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 4.8, 7), poleMat);
  pole.position.y = 2.4;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.15), poleMat);
  arm.position.set(0, 4.75, 0.5);
  g.add(arm);

  const lamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.12, 0.58),
    new THREE.MeshBasicMaterial({ color: 0xfef9c3 }),
  );
  lamp.position.set(0, 4.65, 0.95);
  g.add(lamp);
  return g;
}
