import * as THREE from 'three';

/**
 * Recursively disposes geometries, materials, and non-shared textures of a removed Object3D
 * to prevent GPU memory leaks when rebuilding vehicles, garages, or Base HQ.
 */
export function disposeObject3D(
  root: THREE.Object3D,
  sharedTextures?: Set<THREE.Texture | null>,
): void {
  const disposedGeoms = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points)) {
      return;
    }

    if (obj.geometry && !obj.geometry.userData?.shared && !disposedGeoms.has(obj.geometry)) {
      disposedGeoms.add(obj.geometry);
      obj.geometry.dispose();
    }

    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of materials) {
      if (!mat || mat.userData?.shared || disposedMats.has(mat)) continue;
      disposedMats.add(mat);

      const textured = mat as THREE.MeshLambertMaterial | THREE.MeshBasicMaterial;
      if (textured.map && !sharedTextures?.has(textured.map)) {
        textured.map.dispose();
      }
      mat.dispose();
    }
  });
}
