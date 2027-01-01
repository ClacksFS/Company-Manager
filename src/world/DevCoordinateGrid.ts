import * as THREE from 'three';

const CELL_SIZE_METERS = 300; // 300m x 300m per square for clear full-map readability
const GRID_CELLS = 26; // 26x26 -> A1..Z26
const GRID_SIZE_METERS = CELL_SIZE_METERS * GRID_CELLS; // 7800m x 7800m (-3900..+3900)
const COL_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/**
 * Builds a single-draw-call flat Cartesian/chessboard coordinate overlay (A1..Z26)
 * covering -3900m..+3900m (7.8km x 7.8km) in 300m x 300m squares for full-map DEV reference.
 */
export function createDevCoordinateGrid(): THREE.Mesh {
  const canvasSize = 4096;
  const canvas = document.createElement('canvas');
  canvas.width = canvasSize;
  canvas.height = canvasSize;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvasSize, canvasSize);

  const cellPx = canvasSize / GRID_CELLS;

  for (let row = 0; row < GRID_CELLS; row++) {
    for (let col = 0; col < GRID_CELLS; col++) {
      const x = col * cellPx;
      const y = row * cellPx;

      // Subtle alternating tint so adjacent squares are easy to distinguish
      ctx.fillStyle = (row + col) % 2 === 0 ? 'rgba(15, 23, 42, 0.14)' : 'rgba(56, 189, 248, 0.08)';
      ctx.fillRect(x, y, cellPx, cellPx);

      // Crisp cell border
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
      ctx.lineWidth = 5;
      ctx.strokeRect(x + 2.5, y + 2.5, cellPx - 5, cellPx - 5);

      // Cell code (e.g. A1, M14, Z26)
      const label = `${COL_LETTERS[col]}${row + 1}`;
      const cx = x + cellPx * 0.5;
      const cy = y + cellPx * 0.44;

      ctx.font = '900 54px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 9;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.94)';
      ctx.strokeText(label, cx, cy);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(label, cx, cy);

      // Subtle world-meter center hint underneath (useful for exact placement)
      const wx = -GRID_SIZE_METERS / 2 + col * CELL_SIZE_METERS + CELL_SIZE_METERS / 2;
      const wz = -GRID_SIZE_METERS / 2 + row * CELL_SIZE_METERS + CELL_SIZE_METERS / 2;
      ctx.font = '700 18px Inter, system-ui, sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeText(`(${wx}, ${wz})`, cx, cy + 42);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
      ctx.fillText(`(${wx}, ${wz})`, cx, cy + 42);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  const geom = new THREE.PlaneGeometry(GRID_SIZE_METERS, GRID_SIZE_METERS);
  geom.rotateX(-Math.PI / 2);

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.name = 'DevCoordinateGridA1Z26';
  mesh.position.set(0, 0.45, 0);
  mesh.renderOrder = 25;
  mesh.visible = false;
  return mesh;
}
