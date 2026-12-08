// Small helpers for building the 3D scene with three.js, shared by the
// other files in this folder. No React here.
//
// three.js basics, in one paragraph: a Scene holds everything; a Mesh is a
// shape (a Geometry, like a box) painted with a Material (its color and
// shine). A Sprite is a flat picture that always faces the camera, used here
// for name labels. Geometries, materials and textures use the graphics card's
// memory, which JavaScript's garbage collector can't free by itself, so the
// kit remembers each one and dispose() frees them all when the view closes.

import * as THREE from "three";
import type { FloorPlan, FloorPlanPoint } from "../../../lib/floorPlans";

/**
 * The route line is drawn on top of everything, so it shows through floors.
 * To keep it off the guide, the guide marks the screen pixels it covers with
 * this number in the "stencil buffer" (a hidden layer of one number per
 * pixel), and the line skips the marked pixels. See guideFigure.ts and
 * routeRibbon.ts.
 */
export const GUIDE_STENCIL = 1;

export type SceneKit = {
  scene: THREE.Scene;
  /** A matte material in one color. */
  material: (color: THREE.ColorRepresentation, roughness?: number, metalness?: number) => THREE.MeshStandardMaterial;
  /** Remembers any other material so dispose() frees it. */
  track: <T extends THREE.Material>(material: T) => T;
  /** Adds a box: its size and center position, both [x, y, z]. */
  box: (
    size: [number, number, number],
    position: [number, number, number],
    material: THREE.Material,
    castsShadow?: boolean,
  ) => THREE.Mesh;
  /** Adds a rounded name tag that always faces the camera. */
  label: (text: string, position: THREE.Vector3, color: string) => void;
  /** Frees every geometry, material and texture the scene holds. */
  dispose: () => void;
};

export function createSceneKit(scene: THREE.Scene, maxAnisotropy: number): SceneKit {
  const materials = new Set<THREE.Material>();

  function track<T extends THREE.Material>(material: T): T {
    materials.add(material);
    return material;
  }

  return {
    scene,
    track,

    material: (color, roughness = 0.78, metalness = 0.02) =>
      track(new THREE.MeshStandardMaterial({ color, roughness, metalness })),

    box: (size, position, material, castsShadow = true) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(...position);
      mesh.castShadow = castsShadow;
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    },

    label: (text, position, color) => {
      // Draw the tag on a hidden canvas, then use the canvas as a picture.
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 160;
      const context = canvas.getContext("2d");
      if (!context) return;

      context.fillStyle = "rgba(255, 255, 255, 0.92)";
      context.beginPath();
      context.roundRect(18, 38, 476, 82, 28);
      context.fill();
      context.strokeStyle = color;
      context.lineWidth = 7;
      context.stroke();
      context.fillStyle = color;
      context.font = "700 54px Inter, Arial, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(text, canvas.width / 2, 80);

      const texture = new THREE.CanvasTexture(canvas);
      texture.anisotropy = maxAnisotropy; // stays sharp when seen at an angle
      // depthTest: false keeps labels readable even behind walls.
      const sprite = new THREE.Sprite(
        track(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false })),
      );
      sprite.position.copy(position);
      sprite.scale.set(4.7, 1.45, 1);
      sprite.renderOrder = 10; // drawn after everything else
      scene.add(sprite);
    },

    dispose: () => {
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
      for (const material of materials) {
        // A label's picture is a texture inside its material.
        if (material instanceof THREE.SpriteMaterial) material.map?.dispose();
        material.dispose();
      }
      materials.clear();
    },
  };
}

/**
 * Turns a spot from the data, [x, floor, z], into a 3D position. Floor 1 is
 * the ground, so floor 2 is one floor height up. "lift" raises it a little
 * above the floor, so a line or the guide doesn't sink into it.
 */
export function toScenePosition(plan: FloorPlan, [x, floor, z]: FloorPlanPoint, lift = 0) {
  return new THREE.Vector3(x, (floor - 1) * plan.floorHeight + lift, z);
}
