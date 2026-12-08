// The route drawn through the building: a flat maroon ribbon that follows
// the route's floorPlanPath, up the stairs and along the corridor. The part
// the guide has already walked fades away, so what's left is the way ahead.
//
// The ribbon is cut into short pieces, each with its own material, so each
// piece can fade on its own.

import * as THREE from "three";
import { FLOOR_PLAN_CONFIG } from "../../../config/floorPlan";
import { GUIDE_STENCIL, type SceneKit } from "./sceneKit";

const PIECE_LENGTH = 1.15; // meters
const MAX_OPACITY = 0.92;

type Piece = { material: THREE.MeshBasicMaterial; endDistance: number };

export type RouteRibbon = {
  /** Fades the pieces behind this point (the guide's position). */
  fadeBehind: (position: THREE.Vector3) => void;
};

export function createRouteRibbon(kit: SceneKit, points: THREE.Vector3[], color: string): RouteRibbon {
  const { width, fadeDistance } = FLOOR_PLAN_CONFIG.route;
  const pieces: Piece[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  let distanceSoFar = 0;

  points.slice(0, -1).forEach((from, index) => {
    const to = points[index + 1];
    if (!to) return;
    const segmentLength = from.distanceTo(to);
    if (segmentLength === 0) return;

    const pieceCount = Math.max(1, Math.ceil(segmentLength / PIECE_LENGTH));
    for (let piece = 0; piece < pieceCount; piece += 1) {
      const start = from.clone().lerp(to, piece / pieceCount);
      const end = from.clone().lerp(to, (piece + 1) / pieceCount);
      const direction = end.clone().sub(start);
      const pieceLength = direction.length();
      if (pieceLength === 0) continue;

      // "side" points sideways from the line, half the ribbon's width long.
      // The four corners are start and end, each moved left and right.
      direction.normalize();
      const side = new THREE.Vector3().crossVectors(direction, up);
      if (side.lengthSq() < 0.0001) side.set(1, 0, 0); // going straight up
      side.normalize().multiplyScalar(width / 2);

      const corners = [
        start.clone().sub(side),
        start.clone().add(side),
        end.clone().sub(side),
        end.clone().add(side),
      ];
      const geometry = new THREE.BufferGeometry().setFromPoints(corners);
      geometry.setIndex([0, 1, 2, 2, 1, 3]); // two triangles make the rectangle

      const material = kit.track(
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: MAX_OPACITY,
          side: THREE.DoubleSide,
          depthTest: false, // stays visible through floors and railings
          // ...but never covers the guide. stencilWrite turns on the stencil
          // test; the line is only drawn where the guide hasn't marked the pixel.
          stencilWrite: true,
          stencilRef: GUIDE_STENCIL,
          stencilFunc: THREE.NotEqualStencilFunc,
        }),
      );
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = 4;
      kit.scene.add(mesh);

      distanceSoFar += pieceLength;
      pieces.push({ material, endDistance: distanceSoFar });
    }
  });

  // Reused every frame instead of making new vectors 60 times a second.
  const segment = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const projected = new THREE.Vector3();

  /** How far along the route (in meters) the point nearest to position is. */
  function progressAt(position: THREE.Vector3) {
    let walked = 0;
    let bestProgress = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < points.length - 1; index += 1) {
      const start = points[index];
      const end = points[index + 1];
      if (!start || !end) continue;
      segment.copy(end).sub(start);
      const lengthSquared = segment.lengthSq();
      if (lengthSquared === 0) continue;

      // How far along this segment the position sits, from 0 to 1.
      offset.copy(position).sub(start);
      const t = THREE.MathUtils.clamp(offset.dot(segment) / lengthSquared, 0, 1);
      projected.copy(start).addScaledVector(segment, t);

      const distance = projected.distanceToSquared(position);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestProgress = walked + Math.sqrt(lengthSquared) * t;
      }
      walked += Math.sqrt(lengthSquared);
    }
    return bestProgress;
  }

  return {
    fadeBehind: (position) => {
      const progress = progressAt(position);
      for (const piece of pieces) {
        const metersBehind = progress - piece.endDistance;
        const opacity =
          metersBehind <= 0
            ? MAX_OPACITY
            : MAX_OPACITY * THREE.MathUtils.clamp(1 - metersBehind / fadeDistance, 0, 1);
        piece.material.opacity = opacity;
        piece.material.visible = opacity > 0.025;
      }
    },
  };
}
