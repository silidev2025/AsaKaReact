// The walking guide's detailed model: public/models/guide.glb, a student in
// the uniform, made in Blender by the scripts in art/guide/ (see
// docs/GUIDE.md). It's a skinned mesh: a skeleton of 21 bones moves the
// skin and clothes, and the file has two animations made for it, "Walk" (one
// cycle of two steps) and "Idle" (standing, breathing, glancing around).
//
// floorPlanScene.ts shows the simple figure from guideFigure.ts until this
// file has loaded (and keeps it if loading fails), then swaps this one in.
//
//   const model = await loadGuideModel();
//   guide.root.add(model.root);
//   model.pose(walkTime, idleTime, walking);   // every frame
//   model.dispose();                           // when the view closes

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { FLOOR_PLAN_CONFIG } from "../../../config/floorPlan";
import { GUIDE_STENCIL } from "./sceneKit";

/** Served from public/, and saved for offline use with the app (vite.config.ts). */
const MODEL_URL = `${import.meta.env.BASE_URL}models/guide.glb`;

export type GuideModel = {
  /** The model, scaled to guide.height, standing at its origin and facing +z. */
  root: THREE.Object3D;
  /** Same as GuideFigure.pose: walkTime in radians per cycle, idleTime in seconds, walking 0 to 1. */
  pose: (walkTime: number, idleTime: number, walking: number) => void;
  /** Frees its geometries, materials and textures. */
  dispose: () => void;
};

export async function loadGuideModel(): Promise<GuideModel> {
  const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
  const root = gltf.scene;

  const materials = new Set<THREE.Material>();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.castShadow = true;
    object.receiveShadow = true;
    // The skeleton moves the parts away from where they rest, so three.js's
    // check for "is this on screen?" would sometimes hide them by mistake.
    // The guide is always on screen anyway.
    if (object instanceof THREE.SkinnedMesh) object.frustumCulled = false;
    const list: THREE.Material[] = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) materials.add(material);
  });
  // Every part marks the pixels it covers, so the route line isn't drawn over
  // the guide. See GUIDE_STENCIL in sceneKit.ts.
  for (const material of materials) {
    material.stencilWrite = true;
    material.stencilRef = GUIDE_STENCIL;
    material.stencilFunc = THREE.AlwaysStencilFunc;
    material.stencilZPass = THREE.ReplaceStencilOp;
  }

  // Scale to the guide's height (the model is a real person's size).
  root.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  root.scale.setScalar(FLOOR_PLAN_CONFIG.guide.height / size.y);

  const walkClip = THREE.AnimationClip.findByName(gltf.animations, "Walk");
  const idleClip = THREE.AnimationClip.findByName(gltf.animations, "Idle");
  if (!walkClip || !idleClip) throw new Error("guide.glb has no Walk or Idle animation");
  const walkLength = walkClip.duration;
  const idleLength = idleClip.duration;

  // Both animations play at once and are mixed by weight: all walking, all
  // standing, or in between while the guide slows down. Their times are set
  // each frame, so the steps keep pace with how far the guide moves.
  const mixer = new THREE.AnimationMixer(root);
  const walk = mixer.clipAction(walkClip).play();
  const idle = mixer.clipAction(idleClip).play();

  function pose(walkTime: number, idleTime: number, walking: number) {
    const cycles = walkTime / (Math.PI * 2);
    walk.time = (cycles - Math.floor(cycles)) * walkLength;
    idle.time = idleTime % idleLength;
    walk.setEffectiveWeight(walking);
    idle.setEffectiveWeight(1 - walking);
    mixer.update(0); // applies the times and weights set above
  }

  pose(0, 0, 0);

  return {
    root,
    pose,
    dispose: () => {
      mixer.stopAllAction();
      root.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
        if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose();
      });
      for (const material of materials) {
        // The ID card's picture is a texture inside its material.
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) value.dispose();
        }
        material.dispose();
      }
    },
  };
}
