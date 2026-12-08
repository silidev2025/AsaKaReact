// The whole 3D floor plan in one object: renderer, camera, lights, the
// building, the walking guide, the route ribbon, mouse/touch controls and the
// animation loop. FloorPlanView.tsx creates it when the view opens and calls
// dispose() when it closes. No React here: three.js works on a plain <div>.
//
//   const scene = createFloorPlanScene(div, { plan, ... });
//   scene.moveGuideTo([-23.5, 1, 3.25]);   // the guide walks there
//   scene.recenter();                      // camera back behind the guide
//   scene.dispose();                       // stop and free everything
//
// Creating it throws if the browser can't draw 3D (no WebGL), so the view
// can show a message instead.

import * as THREE from "three";
import { FLOOR_PLAN_CONFIG } from "../../../config/floorPlan";
import type { FloorPlan, FloorPlanPoint } from "../../../lib/floorPlans";
import { buildBuilding } from "./buildBuilding";
import { createGuideFigure } from "./guideFigure";
import { type GuideModel, loadGuideModel } from "./guideModel";
import { createRouteRibbon } from "./routeRibbon";
import { createSceneKit, toScenePosition } from "./sceneKit";

export type FloorPlanSceneOptions = {
  plan: FloorPlan;
  /** The room to point out, like "GLE 201". */
  highlightRoomCode: string | null;
  /** The line through the building; empty draws no line. */
  routePath: FloorPlanPoint[];
  /** Where the guide starts. null: at the highlighted room's door. */
  guideAt: FloorPlanPoint | null;
  /** The maroon from theme.css. */
  accentColor: string;
  /** Called when the user moves the camera (true) or it's recentered (false). */
  onCameraMovedByUser: (moved: boolean) => void;
};

export type FloorPlanScene = {
  moveGuideTo: (point: FloorPlanPoint | null) => void;
  recenter: () => void;
  dispose: () => void;
};

const { camera: cameraConfig, guide: guideConfig, route: routeConfig, colors } = FLOOR_PLAN_CONFIG;

/** The camera looks at the guide from this direction (behind and to the right). */
const DEFAULT_VIEW_YAW = Math.atan2(6.5, 8.8);

const clamp = THREE.MathUtils.clamp;

export function createFloorPlanScene(container: HTMLElement, options: FloorPlanSceneOptions): FloorPlanScene {
  const { plan } = options;
  const buildingHeight = plan.floorHeight * plan.floorCount;

  // ---------- Renderer, scene and camera ----------
  // This is the line that throws when WebGL isn't available. The stencil
  // buffer keeps the route line off the guide (see GUIDE_STENCIL in sceneKit.ts).
  const renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true });
  // Sharp on high-density screens, but no more than 2x, so phones stay fast.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(colors.background);
  // Things far away fade into the background color.
  scene.fog = new THREE.Fog(colors.background, 44, 118);

  const camera = new THREE.PerspectiveCamera(cameraConfig.fieldOfViewDegrees, 1, 0.1, 160);

  // ---------- Lights: soft light from the sky, and a sun that casts shadows ----------
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9b8f82, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-18, 48, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  // The area the sun's shadows cover: the whole corridor (the default is
  // only 10 m wide).
  const shadowReach = plan.corridorLength / 2 + 6;
  sun.shadow.camera.left = -shadowReach;
  sun.shadow.camera.right = shadowReach;
  sun.shadow.camera.top = shadowReach;
  sun.shadow.camera.bottom = -shadowReach;
  sun.shadow.camera.far = 140;
  scene.add(sun);

  // ---------- The building, the route line and the guide ----------
  const kit = createSceneKit(scene, renderer.capabilities.getMaxAnisotropy());
  const roomDoor = buildBuilding(kit, plan, {
    highlightRoomCode: options.highlightRoomCode,
    accentColor: options.accentColor,
  });

  // A route needs at least two points to draw a line.
  const routePoints = options.routePath.map((point) => toScenePosition(plan, point, routeConfig.lift));
  const ribbon = routePoints.length > 1 ? createRouteRibbon(kit, routePoints, options.accentColor) : null;

  const guide = createGuideFigure(kit);
  scene.add(guide.root);
  let poseGuide = guide.pose;

  // The detailed model (public/models/guide.glb) takes the simple figure's
  // place once it has loaded. Until then, or if it can't load, the simple
  // figure walks; its shadow on the floor stays under either.
  let guideModel: GuideModel | null = null;
  let disposed = false;
  loadGuideModel()
    .then((model) => {
      if (disposed) {
        model.dispose();
        return;
      }
      guideModel = model;
      guide.figure.visible = false;
      guide.root.add(model.root);
      poseGuide = model.pose;
    })
    .catch((error: unknown) => {
      console.warn("The guide's 3D model didn't load, so the simple figure stays.", error);
    });

  // Where the guide is walking to. With no route step and no door (a room
  // that isn't in the plan) there is nowhere to stand, so it's hidden.
  const guideTarget = new THREE.Vector3();

  function setGuideTarget(point: FloorPlanPoint | null) {
    if (point) {
      guideTarget.copy(toScenePosition(plan, point, guideConfig.lift));
    } else if (roomDoor) {
      guideTarget.set(roomDoor.x, roomDoor.y + guideConfig.lift, roomDoor.z);
    }
    guide.root.visible = point !== null || roomDoor !== null;
  }

  setGuideTarget(options.guideAt);
  guide.root.position.copy(guideTarget); // starts there instead of walking in

  // ---------- Camera: circles around the guide ----------
  // viewYaw turns it around the guide, lookHeight tilts it up or down, and
  // cameraDistance moves it closer or farther.
  let viewYaw = DEFAULT_VIEW_YAW;
  let lookHeight = cameraConfig.lookHeight;
  let cameraDistance = cameraConfig.distance;
  const desiredCamera = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();

  /** Moves the camera toward its spot. jump: go straight there instead of gliding. */
  function placeCamera(jump: boolean) {
    const guidePosition = guide.root.position;
    desiredCamera.set(
      guidePosition.x + Math.sin(viewYaw) * cameraDistance,
      guidePosition.y + cameraConfig.height,
      guidePosition.z + Math.cos(viewYaw) * cameraDistance,
    );
    // lerp moves part of the way there each frame, so the camera glides.
    if (jump) camera.position.copy(desiredCamera);
    else camera.position.lerp(desiredCamera, cameraConfig.followSpeed);
    lookTarget.set(guidePosition.x, guidePosition.y + lookHeight, guidePosition.z);
    camera.lookAt(lookTarget);
  }

  // ---------- Controls: drag to turn and tilt, mouse wheel to zoom ----------
  const canvas = renderer.domElement;
  let activePointerId: number | null = null;
  let lastPointerX = 0;
  let lastPointerY = 0;

  function handlePointerDown(event: PointerEvent) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    activePointerId = event.pointerId;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    // Keeps getting this pointer's moves even if it leaves the canvas.
    canvas.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent) {
    if (activePointerId !== event.pointerId) return;
    const deltaX = event.clientX - lastPointerX;
    const deltaY = event.clientY - lastPointerY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    if (Math.abs(deltaX) > 1 || Math.abs(deltaY) > 1) options.onCameraMovedByUser(true);
    viewYaw -= deltaX * cameraConfig.dragTurnPerPixel;
    lookHeight = clamp(lookHeight - deltaY * cameraConfig.dragLiftPerPixel, 0.55, buildingHeight);
  }

  function handlePointerUp(event: PointerEvent) {
    if (activePointerId !== event.pointerId) return;
    activePointerId = null;
    canvas.releasePointerCapture(event.pointerId);
  }

  function handleWheel(event: WheelEvent) {
    event.preventDefault(); // otherwise the page behind would scroll
    if (Math.abs(event.deltaY) > 1) options.onCameraMovedByUser(true);
    cameraDistance = clamp(
      cameraDistance + event.deltaY * cameraConfig.wheelZoomPerPixel,
      cameraConfig.minDistance,
      cameraConfig.maxDistance,
    );
  }

  canvas.addEventListener("pointerdown", handlePointerDown);
  canvas.addEventListener("pointermove", handlePointerMove);
  canvas.addEventListener("pointerup", handlePointerUp);
  canvas.addEventListener("pointercancel", handlePointerUp);
  // passive: false lets handleWheel call preventDefault().
  canvas.addEventListener("wheel", handleWheel, { passive: false });

  // ---------- Size: the canvas fills its box ----------
  function resize() {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);

  // ---------- The animation loop: runs before every screen refresh ----------
  let animationFrame = 0;
  let walkTime = 0;
  let idleTime = 0;
  const previousGuidePosition = guide.root.position.clone();

  placeCamera(true);

  function animate() {
    animationFrame = requestAnimationFrame(animate);
    idleTime += 0.016; // about one frame, in seconds

    if (guide.root.visible) {
      // Walk part of the way to the target each frame.
      guide.root.position.lerp(guideTarget, guideConfig.walkSpeed);

      // Face the way the guide is walking.
      const heading = guideTarget.clone().sub(guide.root.position);
      if (heading.lengthSq() > 0.001) guide.root.rotation.y = Math.atan2(heading.x, heading.z);

      // The farther the guide moved this frame, the more it walks (0 standing,
      // 1 striding).
      const moved = guide.root.position.distanceTo(previousGuidePosition);
      previousGuidePosition.copy(guide.root.position);
      const walkingAmount = clamp(moved * 40, 0, 1);
      // The steps keep pace with the floor: one walking cycle (two steps)
      // covers about 0.7 of the guide's height. They never get quicker than
      // two cycles a second; when the guide moves faster, it glides.
      walkTime += Math.min((moved / (guideConfig.height * 0.7)) * Math.PI * 2, 0.21);
      poseGuide(walkTime, idleTime, walkingAmount);

      ribbon?.fadeBehind(guide.root.position);
    }

    placeCamera(false);
    renderer.render(scene, camera);
  }
  animate();

  return {
    moveGuideTo: setGuideTarget,

    recenter: () => {
      viewYaw = DEFAULT_VIEW_YAW;
      lookHeight = cameraConfig.lookHeight;
      cameraDistance = cameraConfig.distance;
      options.onCameraMovedByUser(false);
      placeCamera(true);
    },

    dispose: () => {
      disposed = true;
      cancelAnimationFrame(animationFrame);
      guideModel?.dispose();
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerup", handlePointerUp);
      canvas.removeEventListener("pointercancel", handlePointerUp);
      canvas.removeEventListener("wheel", handleWheel);
      kit.dispose();
      sun.shadow.dispose(); // the sun's shadow picture
      renderer.dispose();
      canvas.remove();
    },
  };
}
