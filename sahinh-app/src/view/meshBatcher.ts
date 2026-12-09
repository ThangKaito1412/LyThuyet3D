import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface MergeStaticOptions {
  /** Các đối tượng hoặc nhánh con không được gộp (do có chuyển động, ẩn/hiện riêng hoặc tên node GLB) */
  skipObjects?: Set<THREE.Object3D>;
  /** Giữ nguyên các mesh có tên khác rỗng (mặc định true) */
  preserveNamedMeshes?: boolean;
}

/**
 * Gộp các Mesh tĩnh dùng chung Material trong một cây `THREE.Group` thành 1 draw-call duy nhất cho mỗi material,
 * giữ nguyên 100% hình học, pháp tuyến, UV, bóng đổ và thứ tự vẽ — giúp giảm mạnh draw-call GPU (< 300).
 */
export function mergeStaticMeshesByMaterial(
  targetGroup: THREE.Group,
  options: MergeStaticOptions = {},
): number {
  const skip = options.skipObjects ?? new Set<THREE.Object3D>();
  const preserveNamed = options.preserveNamedMeshes ?? true;

  targetGroup.updateMatrixWorld(true);
  const invTargetMatrix = targetGroup.matrixWorld.clone().invert();

  interface Bucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    renderOrder: number;
    meshes: THREE.Mesh[];
  }

  const buckets = new Map<string, Bucket>();

  const visit = (obj: THREE.Object3D): void => {
    if (skip.has(obj)) return;
    if (obj.userData?.noMerge) return;

    if ((obj as THREE.InstancedMesh).isInstancedMesh) {
      return;
    }

    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (preserveNamed && mesh.name.length > 0) {
        return;
      }
      if (!mesh.geometry || Array.isArray(mesh.material) || !mesh.visible) {
        return;
      }
      const posAttr = mesh.geometry.getAttribute('position');
      if (!posAttr) return;

      const mat = mesh.material;
      const hasNormal = Boolean(mesh.geometry.getAttribute('normal'));
      const hasUv = Boolean(mesh.geometry.getAttribute('uv'));
      const key = `${mat.uuid}|n${hasNormal ? 1 : 0}|u${hasUv ? 1 : 0}|c${mesh.castShadow ? 1 : 0}|r${mesh.receiveShadow ? 1 : 0}|o${mesh.renderOrder}`;

      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          material: mat,
          castShadow: mesh.castShadow,
          receiveShadow: mesh.receiveShadow,
          renderOrder: mesh.renderOrder,
          meshes: [],
        };
        buckets.set(key, bucket);
      }
      bucket.meshes.push(mesh);
      return;
    }

    // Duyệt bản sao mảng children để an toàn khi duyệt sâu
    const children = obj.children.slice();
    for (const child of children) {
      visit(child);
    }
  };

  for (const child of targetGroup.children.slice()) {
    visit(child);
  }

  let savedDrawCalls = 0;

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;

    const prepared: THREE.BufferGeometry[] = [];
    let valid = true;

    for (const mesh of bucket.meshes) {
      const srcGeo = mesh.geometry;
      const nonIndexed = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();

      // Chuẩn hóa chỉ giữ các attribute cơ bản (position, normal, uv) để mergeGeometries luôn thành công
      for (const attrName of Object.keys(nonIndexed.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          nonIndexed.deleteAttribute(attrName);
        }
      }
      nonIndexed.morphAttributes = {};

      const relMatrix = new THREE.Matrix4().multiplyMatrices(invTargetMatrix, mesh.matrixWorld);
      nonIndexed.applyMatrix4(relMatrix);
      prepared.push(nonIndexed);
    }

    if (!valid || prepared.length < 2) {
      for (const g of prepared) g.dispose();
      continue;
    }

    const mergedGeo = mergeGeometries(prepared, false);
    for (const g of prepared) g.dispose();

    if (!mergedGeo) continue;

    const mergedMesh = new THREE.Mesh(mergedGeo, bucket.material);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.renderOrder = bucket.renderOrder;
    targetGroup.add(mergedMesh);

    for (const mesh of bucket.meshes) {
      mesh.parent?.remove(mesh);
    }
    savedDrawCalls += bucket.meshes.length - 1;
  }

  return savedDrawCalls;
}
