// The walking guide: a student in the CIT-U uniform (light blue short-sleeved
// shirt with the maroon and gold stripe, necktie, lanyard and ID card,
// wristwatch, dark grey trousers, black shoes), who swings their arms and
// legs while walking. It's built from simple three.js shapes, so it needs no
// file and shows at once: floorPlanScene.ts shows it while the detailed model
// (guideModel.ts) loads, and keeps it if the model can't load. The colors are
// in src/config/floorPlan.ts (colors.guide), and so is its height (guide.height).
//
// The body is a tree of "Groups": invisible handles that the visible parts
// hang from, like a puppet's joints. Turning a hip group swings the whole
// leg; the shin group inside it bends the knee.
//
//   root          where the guide stands, and the way it faces (+z is forward)
//   └ body        sizes the figure to guide.height
//     └ pelvis    bobs and twists while walking
//       ├ hip ×2 → shin → foot
//       └ chest   leans, and twists against the hips
//         ├ shoulder ×2 → elbow
//         └ neck (with the head)
//
// Measurements are in meters, for a person 1.75 m tall with their soles at
// y = 0. The person's left is +x.

import * as THREE from "three";
import { FLOOR_PLAN_CONFIG } from "../../../config/floorPlan";
import { GUIDE_STENCIL, type SceneKit } from "./sceneKit";

export type GuideFigure = {
  /** Move and turn this to move the guide. */
  root: THREE.Group;
  /** The figure itself, without its shadow on the floor: hidden when the detailed model takes over. */
  figure: THREE.Object3D;
  /**
   * Poses the body for one frame.
   * walkTime: how far through the walking cycle (grows while walking)
   * idleTime: seconds since the view opened (for breathing and blinking)
   * walking: 0 standing still, 1 walking at full stride
   */
  pose: (walkTime: number, idleTime: number, walking: number) => void;
};

/** [x, y, z], or for a strip on the shirt [x, y, half width]. */
type Triple = [number, number, number];

/** The height the measurements are for; the body is scaled to guide.height. */
const DESIGN_HEIGHT = 1.75;

// Joints: their heights, and the lengths between them.
const HIP_Y = 0.89;
const WAIST_Y = 1;
const SHOULDER_Y = 1.405;
const NECK_Y = 1.47;
const THIGH = 0.41;
const SHIN = 0.395;
const UPPER_ARM = 0.285;
const FOREARM = 0.245;

/** How far each leg swings forward and back at full stride, in radians. */
const STRIDE = 0.38;
/** How far each arm swings, in radians. */
const ARM_SWING = 0.34;

/**
 * The shirt's outline from the hem up to the collar: [half width, height].
 * Turned around the up axis and flattened front to back, it makes the torso.
 */
const SHIRT_OUTLINE: Array<[number, number]> = [
  [0.176, 0.85],
  [0.178, 0.9],
  [0.173, 1],
  [0.168, 1.08],
  [0.17, 1.16],
  [0.178, 1.24],
  [0.186, 1.31],
  [0.19, 1.37],
  [0.188, 1.415],
  [0.172, 1.445],
  [0.14, 1.468],
  [0.1, 1.484],
  [0.066, 1.495],
];
/** The torso's depth, front to back, as a share of its width. */
const TORSO_DEPTH = 0.66;

/** A smooth curve through the outline's points. */
const SHIRT_CURVE = new THREE.SplineCurve(SHIRT_OUTLINE.map(([halfWidth, y]) => new THREE.Vector2(halfWidth, y))).getPoints(
  64,
);

/** The shirt's half width at a height, read off its outline. */
function shirtHalfWidth(y: number) {
  let below = SHIRT_CURVE[0];
  for (const point of SHIRT_CURVE) {
    if (below && point.y >= y) {
      const t = point.y === below.y ? 0 : (y - below.y) / (point.y - below.y);
      return THREE.MathUtils.lerp(below.x, point.x, THREE.MathUtils.clamp(t, 0, 1));
    }
    below = point;
  }
  return below?.x ?? 0;
}

/** How far forward the front of the shirt is at a spot (x, y) on the chest. */
function shirtFront(x: number, y: number) {
  const halfWidth = shirtHalfWidth(y);
  return TORSO_DEPTH * Math.sqrt(Math.max(halfWidth * halfWidth - x * x, 0));
}

/**
 * A limb: a rounded tube from a joint (at y = 0) down to the next joint (at
 * y = -length), like a capsule that is thinner at the bottom.
 */
function limbGeometry(topRadius: number, bottomRadius: number, length: number) {
  // The side outline, from the bottom tip up to the top tip; LatheGeometry
  // turns it around the up axis, like clay on a potter's wheel.
  const outline: THREE.Vector2[] = [];
  const steps = 8;
  for (let i = 0; i <= steps; i += 1) {
    const angle = -Math.PI / 2 + (i / steps) * (Math.PI / 2);
    outline.push(new THREE.Vector2(Math.cos(angle) * bottomRadius, -length + Math.sin(angle) * bottomRadius));
  }
  for (let i = 0; i <= steps; i += 1) {
    const angle = (i / steps) * (Math.PI / 2);
    outline.push(new THREE.Vector2(Math.cos(angle) * topRadius, Math.sin(angle) * topRadius));
  }
  return new THREE.LatheGeometry(outline, 24);
}

/** The same path with a spot every centimeter, so a strip can bend with the chest. */
function densify(spots: Triple[]): Triple[] {
  const result: Triple[] = [];
  for (let i = 0; i < spots.length - 1; i += 1) {
    const from = spots[i];
    const to = spots[i + 1];
    if (!from || !to) continue;
    const count = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.01));
    for (let k = 0; k < count; k += 1) {
      const t = k / count;
      result.push([
        THREE.MathUtils.lerp(from[0], to[0], t),
        THREE.MathUtils.lerp(from[1], to[1], t),
        THREE.MathUtils.lerp(from[2], to[2], t),
      ]);
    }
  }
  const last = spots[spots.length - 1];
  if (last) result.push(last);
  return result;
}

/**
 * A thin strip lying on the front of the shirt, like the tie or the chest
 * stripe. It runs through the given [x, y, half width] spots, lifted a little
 * off the shirt so the two don't flicker into each other.
 */
function shirtStripGeometry(spots: Triple[], lift: number) {
  const path = densify(spots);
  const positions: number[] = [];
  const indices: number[] = [];
  path.forEach(([x, y, halfWidth], row) => {
    // "Across" is at right angles to the way the strip runs.
    const next: Triple = path[row + 1] ?? [x, y, 0];
    const previous: Triple = path[row - 1] ?? [x, y, 0];
    const length = Math.hypot(next[0] - previous[0], next[1] - previous[1]) || 1;
    const acrossX = -(next[1] - previous[1]) / length;
    const acrossY = (next[0] - previous[0]) / length;
    for (const side of [-1, 0, 1]) {
      const pointX = x + side * halfWidth * acrossX;
      const pointY = y + side * halfWidth * acrossY;
      positions.push(pointX, pointY, shirtFront(pointX, pointY) + lift);
    }
    // Four triangles join this row of three points to the row before.
    if (row > 0) {
      const before = (row - 1) * 3;
      const here = row * 3;
      indices.push(before, here, before + 1, before + 1, here, here + 1);
      indices.push(before + 1, here + 1, before + 2, before + 2, here + 1, here + 2);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createGuideFigure(kit: SceneKit): GuideFigure {
  const colors = FLOOR_PLAN_CONFIG.colors.guide;
  const skin = kit.material(colors.skin, 0.62, 0);
  const hair = kit.material(colors.hair, 0.5, 0);
  const shirt = kit.material(colors.shirt, 0.85, 0);
  const stripeTop = kit.material(colors.stripeTop, 0.7, 0);
  const stripeBottom = kit.material(colors.stripeBottom, 0.55, 0.1);
  const tie = kit.material(colors.tie, 0.6, 0);
  const lanyard = kit.material(colors.lanyard, 0.7, 0);
  const idCard = kit.material(colors.idCard, 0.35, 0);
  const trousers = kit.material(colors.trousers, 0.85, 0);
  const shoes = kit.material(colors.shoes, 0.32, 0.05);
  const watch = kit.material(colors.watch, 0.3, 0.3);
  const eyeColor = kit.material(0x2b1e17, 0.25, 0);
  const lips = kit.material(new THREE.Color(colors.skin).multiplyScalar(0.72), 0.6, 0);
  const shadowMaterial = kit.track(
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  // The hair and the sleeves are thin shells: drawing their insides too gives
  // their open edges some thickness.
  hair.side = THREE.DoubleSide;
  shirt.side = THREE.DoubleSide;
  // Every part of the guide (but not its shadow) marks the pixels it covers,
  // so the route line isn't drawn over it. See GUIDE_STENCIL in sceneKit.ts.
  const guideMaterials = [skin, hair, shirt, stripeTop, stripeBottom, tie, lanyard, idCard, trousers, shoes, watch, eyeColor, lips];
  for (const material of guideMaterials) {
    material.stencilWrite = true;
    material.stencilRef = GUIDE_STENCIL;
    material.stencilFunc = THREE.AlwaysStencilFunc;
    material.stencilZPass = THREE.ReplaceStencilOp;
  }

  function group(parent: THREE.Object3D, position: Triple = [0, 0, 0]) {
    const handle = new THREE.Group();
    handle.position.set(...position);
    parent.add(handle);
    return handle;
  }

  /** Adds a shape to a group, at a position, stretched by [x, y, z]. */
  function add(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position: Triple = [0, 0, 0],
    stretch: Triple = [1, 1, 1],
  ) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...stretch);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  /** A ball of radius 1: stretch it to the size wanted. */
  const ball = () => new THREE.SphereGeometry(1, 32, 20);

  const root = new THREE.Group();
  const body = group(root);
  body.scale.setScalar(FLOOR_PLAN_CONFIG.guide.height / DESIGN_HEIGHT);

  // A soft dark oval on the floor under the guide.
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40), shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  shadow.scale.set(0.42, 0.3, 1);
  body.add(shadow);

  // The joints. A "content" group inside a joint cancels the joint's own
  // position, so the parts in it can use the body measurements directly.
  const pelvis = group(body, [0, HIP_Y, 0]);
  const pelvisContent = group(pelvis, [0, -HIP_Y, 0]);
  const chest = group(pelvis, [0, WAIST_Y - HIP_Y, 0]);
  const chestContent = group(chest, [0, -WAIST_Y, 0]);
  const neck = group(chest, [0, NECK_Y - WAIST_Y, 0]);
  const headContent = group(neck, [0, -NECK_Y, 0]);

  // ---------- Trousers and shoes ----------
  add(pelvisContent, ball(), trousers, [0, HIP_Y, 0], [0.166, 0.1, 0.106]);

  function createLeg(side: 1 | -1) {
    const hip = group(pelvis, [side * 0.09, 0, 0]);
    add(hip, limbGeometry(0.085, 0.066, THIGH), trousers);
    const shin = group(hip, [0, -THIGH, 0]);
    add(shin, limbGeometry(0.066, 0.061, SHIN), trousers);
    const foot = group(shin, [0, -SHIN, 0]);
    // A black leather shoe: a long rounded shape, toe forward, with the
    // instep rising toward the ankle.
    add(foot, new THREE.CapsuleGeometry(0.048, 0.19, 8, 20).rotateX(Math.PI / 2), shoes, [0, -0.043, 0.068], [1, 0.9, 1]);
    add(foot, ball(), shoes, [0, -0.025, 0.02], [0.046, 0.045, 0.075]);
    return { hip, shin, foot };
  }

  // ---------- The shirt ----------
  const hemY = SHIRT_CURVE[0]?.y ?? 0.85;
  const collarY = SHIRT_CURVE[SHIRT_CURVE.length - 1]?.y ?? 1.5;
  const torsoOutline = [new THREE.Vector2(0, hemY), ...SHIRT_CURVE, new THREE.Vector2(0, collarY)];
  add(chestContent, new THREE.LatheGeometry(torsoOutline, 40), shirt, [0, 0, 0], [1, 1, TORSO_DEPTH]);

  // The collar: a band around the neck, a little lower at the front.
  const collar = add(chestContent, new THREE.CylinderGeometry(0.068, 0.074, 0.042, 32, 1, true), shirt, [0, 1.5, -0.004], [
    1, 1, 0.92,
  ]);
  collar.rotation.x = 0.18;

  /** A flat part lying on the shirt; it casts no shadow of its own. */
  function onShirt(geometry: THREE.BufferGeometry, material: THREE.Material) {
    add(chestContent, geometry, material).castShadow = false;
  }

  // The stripe on the left chest: maroon over gold.
  onShirt(shirtStripGeometry([[0.045, 1.333, 0.0085], [0.14, 1.333, 0.0085]], 0.0025), stripeTop);
  onShirt(shirtStripGeometry([[0.045, 1.316, 0.0085], [0.14, 1.316, 0.0085]], 0.0025), stripeBottom);

  // The necktie, from the knot down to its pointed tip.
  onShirt(
    shirtStripGeometry(
      [
        [0, 1.462, 0.011],
        [0, 1.4, 0.016],
        [0, 1.3, 0.022],
        [0, 1.18, 0.027],
        [0, 1.07, 0.03],
        [0, 1.045, 0.03],
        [0, 1.022, 0],
      ],
      0.003,
    ),
    tie,
  );
  add(chestContent, ball(), tie, [0, 1.472, shirtFront(0, 1.472) + 0.01], [0.017, 0.016, 0.011]);

  // The lanyard: from the ID card up over the chest, around the back of the
  // neck, and down again.
  const onChest = (x: number, y: number) => new THREE.Vector3(x, y, shirtFront(x, y) + 0.009);
  const lanyardPath = new THREE.CatmullRomCurve3([
    onChest(-0.052, 1.2),
    onChest(-0.005, 1.29),
    onChest(0.04, 1.38),
    onChest(0.068, 1.455),
    onChest(0.08, 1.482),
    new THREE.Vector3(0.088, 1.5, -0.005),
    new THREE.Vector3(0, 1.512, -0.088),
    new THREE.Vector3(-0.088, 1.5, -0.005),
    onChest(-0.08, 1.482),
    onChest(-0.07, 1.455),
    onChest(-0.06, 1.37),
    onChest(-0.055, 1.28),
    onChest(-0.052, 1.2),
  ]);
  add(chestContent, new THREE.TubeGeometry(lanyardPath, 120, 0.0055, 6), lanyard);

  // The ID card, turned to lie flat against the shirt where it hangs.
  const cardX = -0.052;
  const cardY = 1.13;
  const slope = (shirtFront(cardX + 0.002, cardY) - shirtFront(cardX - 0.002, cardY)) / 0.004;
  const card = group(chestContent, [cardX, cardY, shirtFront(cardX, cardY) + 0.008]);
  card.rotation.y = Math.atan(-slope);
  add(card, new THREE.BoxGeometry(0.056, 0.088, 0.003), idCard);
  add(card, new THREE.BoxGeometry(0.056, 0.02, 0.0034), lanyard, [0, 0.034, 0]);
  add(card, new THREE.BoxGeometry(0.014, 0.016, 0.006), watch, [0, 0.052, 0]);

  // ---------- Arms ----------
  function createArm(side: 1 | -1) {
    const shoulder = group(chest, [side * 0.19, SHOULDER_Y - WAIST_Y, -0.005]);
    add(shoulder, ball(), shirt, [0, 0, 0], [0.058, 0.056, 0.058]);
    // The short sleeve: an open tube, so the arm comes out of it.
    add(shoulder, new THREE.CylinderGeometry(0.06, 0.056, 0.15, 24, 1, true), shirt, [0, -0.07, 0]);
    add(shoulder, limbGeometry(0.043, 0.036, UPPER_ARM), skin);
    const elbow = group(shoulder, [0, -UPPER_ARM, 0]);
    add(elbow, limbGeometry(0.037, 0.028, FOREARM), skin);
    // The hand, flat side toward the leg, with the thumb in front.
    add(elbow, ball(), skin, [0, -FOREARM - 0.068, 0.006], [0.019, 0.072, 0.042]);
    add(elbow, ball(), skin, [side * 0.004, -FOREARM - 0.045, 0.04], [0.012, 0.03, 0.012]);
    if (side === 1) {
      // The wristwatch, on the left wrist, its face on the outside.
      const strap = add(elbow, new THREE.TorusGeometry(0.031, 0.0075, 8, 24), watch, [0, -FOREARM + 0.03, 0]);
      strap.rotation.x = Math.PI / 2;
      const face = add(elbow, new THREE.CylinderGeometry(0.017, 0.017, 0.01, 24), watch, [0.034, -FOREARM + 0.03, 0]);
      face.rotation.z = Math.PI / 2;
    }
    return { shoulder, elbow };
  }

  // ---------- Neck and head ----------
  add(headContent, limbGeometry(0.052, 0.058, 0.1), skin, [0, 1.565, -0.01]);
  add(headContent, ball(), skin, [0, 1.645, -0.01], [0.078, 0.095, 0.098]); // the skull
  add(headContent, ball(), skin, [0, 1.585, 0.012], [0.064, 0.075, 0.08]); // the jaw and chin
  const nose = add(headContent, ball(), skin, [0, 1.607, 0.09], [0.011, 0.02, 0.015]);
  nose.rotation.x = -0.25;
  // A small smile: the lower half of a ring.
  const mouth = add(headContent, new THREE.TorusGeometry(0.019, 0.0028, 6, 16, Math.PI), lips, [0, 1.583, 0.0895]);
  mouth.rotation.z = Math.PI;

  const eyes: THREE.Group[] = [];
  for (const side of [1, -1]) {
    const ear = add(headContent, ball(), skin, [side * 0.077, 1.628, -0.014], [0.013, 0.03, 0.02]);
    ear.rotation.y = side * 0.25;
    // Plain dark eyes: whites this small would look like glasses from afar.
    const eye = group(headContent, [side * 0.031, 1.636, 0.078]);
    add(eye, ball(), eyeColor, [0, 0, 0.002], [0.0068, 0.0072, 0.004]);
    eyes.push(eye);
    const brow = add(headContent, new THREE.CapsuleGeometry(0.0042, 0.024, 4, 8), hair, [side * 0.032, 1.6555, 0.081]);
    brow.rotation.z = Math.PI / 2 - side * 0.1;
  }

  // Short hair, combed up: a cap over the skull, tilted back so it leaves
  // the forehead bare, and a sweep of volume at the front.
  const hairCap = add(
    headContent,
    new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hair,
    [0, 1.652, -0.016],
    [0.0845, 0.104, 0.106],
  );
  hairCap.rotation.x = -0.6;
  const quiff = add(headContent, ball(), hair, [0.008, 1.73, 0.03], [0.068, 0.034, 0.07]);
  quiff.rotation.set(-0.3, 0, -0.1);

  // Index 0 is the left side (+x), index 1 the right.
  const legs = [createLeg(1), createLeg(-1)];
  const arms = [createArm(1), createArm(-1)];

  function pose(walkTime: number, idleTime: number, walking: number) {
    const breath = Math.sin(idleTime * 1.6);
    // Plus: the left leg is back and the right leg forward.
    const stride = Math.sin(walkTime) * STRIDE * walking;

    legs.forEach((leg, index) => {
      // The right leg is half a cycle behind the left (+ Math.PI).
      const phase = walkTime + index * Math.PI;
      const swing = Math.sin(phase) * STRIDE * walking;
      // The knee bends while the leg swings forward through the air.
      const knee = walking * (0.08 + 0.85 * Math.max(0, -Math.cos(phase + 0.4)));
      leg.hip.rotation.x = swing;
      leg.shin.rotation.x = knee;
      leg.foot.rotation.x = -(swing + knee) * 0.9; // keeps the sole about flat
    });

    // The hips are lowest when the legs are spread and highest as they pass
    // each other, which keeps the feet on the floor. They also turn with the
    // legs, and the shoulders turn the other way.
    pelvis.position.y = HIP_Y - HIP_Y * (1 - Math.cos(stride)) * 0.9;
    pelvis.rotation.y = stride * 0.3;
    pelvis.rotation.z = Math.sin(walkTime) * 0.03 * walking;
    chest.rotation.x = 0.05 * walking + breath * 0.006;
    chest.rotation.y = -stride * 0.5;

    arms.forEach((arm, index) => {
      const side = index === 0 ? 1 : -1;
      // Each arm swings with the opposite leg. Minus is forward.
      const swing = -Math.sin(walkTime + index * Math.PI) * ARM_SWING * walking;
      arm.shoulder.rotation.x = swing;
      arm.shoulder.rotation.z = side * (0.07 + breath * 0.008);
      arm.elbow.rotation.x = -0.14 - 0.12 * walking - Math.max(0, -swing) * 0.7;
    });

    // The head keeps looking ahead while the body leans and twists.
    neck.rotation.x = -0.04 * walking;
    neck.rotation.y = -(pelvis.rotation.y + chest.rotation.y);

    // A blink every few seconds.
    const blink = idleTime % 4.3 < 0.13 ? 0.1 : 1;
    for (const eye of eyes) eye.scale.y = blink;
  }

  pose(0, 0, 0);
  return { root, figure: pelvis, pose };
}
