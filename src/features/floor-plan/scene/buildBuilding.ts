// Builds a building from its floor plan data (src/data/floor-plans.json):
// floors, ceilings, the glass wall of the rooms, railings, pillars,
// staircases, room doors and labels. Ported from the GLE view of the original
// app, with the GLE numbers moved into the data file.

import * as THREE from "three";
import { FLOOR_PLAN_CONFIG } from "../../../config/floorPlan";
import { roomDoorPoint, stairFlight, type FloorPlan, type FloorPlanStairs } from "../../../lib/floorPlans";
import { toScenePosition, type SceneKit } from "./sceneKit";

const { colors } = FLOOR_PLAN_CONFIG;

/** Gap between railing posts, in meters. */
const RAIL_POST_SPACING = 2.5;
/** How far outside the left end wall the floor numbers hang, in meters. */
const FLOOR_LABEL_OUTSIDE_WALL = 2.6;

type BuildOptions = {
  /** The room to point out (its panel is highlighted and its label stands out). */
  highlightRoomCode: string | null;
  /** The maroon from theme.css, for labels. */
  accentColor: string;
};

/**
 * Adds the building to the scene. Gives back where the highlighted room's
 * door is, or null if that room isn't in the plan.
 */
export function buildBuilding(kit: SceneKit, plan: FloorPlan, options: BuildOptions) {
  const { box, material, track } = kit;
  const { floorHeight, floorCount, corridorLength: length, corridorDepth: depth } = plan;
  const buildingHeight = floorHeight * floorCount;

  const concrete = material(colors.concrete);
  const ground = material(colors.ground);
  const pillar = material(colors.pillar);
  const wall = material(colors.wall);
  const ceiling = material(colors.ceiling);
  const railing = material(colors.railing, 0.45, 0.18);
  const roomPanel = material(colors.roomPanel);
  const roomPanelHighlight = material(colors.roomPanelHighlight);
  const door = material(colors.door);
  // A see-through material for the glass wall between the corridor and rooms.
  const glass = track(
    new THREE.MeshPhysicalMaterial({
      color: colors.glass,
      roughness: 0.18,
      metalness: 0,
      transmission: 0.28,
      transparent: true,
      opacity: 0.58,
    }),
  );

  // ---------- Every floor: slab, ceiling, glass wall, railing, pillars ----------
  for (let level = 0; level < floorCount; level += 1) {
    const y = level * floorHeight;
    box([length, 0.18, depth], [0, y, 0], concrete);
    box([length, 0.16, depth], [0, y + 3.15, 0], ceiling, false);
    box([length, 2.15, 0.18], [0, y + 1.22, plan.roomSideZ], glass, false);

    // Railing: a top bar, a middle bar, and posts.
    box([length, 0.08, 0.08], [0, y + 1.12, plan.railSideZ], railing);
    box([length, 0.06, 0.06], [0, y + 0.68, plan.railSideZ], railing);
    for (let x = -length / 2 + 1; x <= length / 2 - 1; x += RAIL_POST_SPACING) {
      box([0.05, 1.2, 0.05], [x, y + 0.6, plan.railSideZ], railing);
    }

    for (let x = -length / 2 + 2; x <= length / 2 - 2; x += plan.pillarSpacing) {
      box([0.34, 3.05, 0.34], [x, y + 1.55, plan.railSideZ - 0.35], pillar);
    }
  }

  // ---------- The ground and the tall walls ----------
  box([length + 4, 0.2, depth + 2.3], [0, -0.14, 0.65], ground, false);
  const endWallX = length / 2 + 0.8;
  box([2.2, buildingHeight + 0.8, 0.28], [-endWallX, buildingHeight / 2, 0], wall);
  box([2.2, buildingHeight + 0.8, 0.28], [endWallX, buildingHeight / 2, 0], wall);
  box([2.2, buildingHeight + 0.8, 0.32], [0, buildingHeight / 2, plan.roomSideZ - 0.16], wall);

  // ---------- Rooms: a colored panel, a door, and the room's name ----------
  let highlightedDoor: THREE.Vector3 | null = null;
  for (const room of plan.rooms) {
    const y = (room.floor - 1) * floorHeight;
    const isHighlighted = room.code !== null && room.code === options.highlightRoomCode;
    box([5.2, 2.25, 0.16], [room.x, y + 1.25, plan.roomSideZ - 0.1], isHighlighted ? roomPanelHighlight : roomPanel);
    box([1.18, 2.45, 0.22], [room.x, y + 1.18, plan.roomSideZ + 0.08], door);
    if (room.code) {
      kit.label(room.code, new THREE.Vector3(room.x, y + 2.85, plan.roomSideZ + 0.55), options.accentColor);
    }
    if (isHighlighted) highlightedDoor = toScenePosition(plan, roomDoorPoint(plan, room));
  }

  // ---------- Staircases, one flight per floor ----------
  for (const stairs of plan.stairs) {
    for (let level = 0; level < floorCount - 1; level += 1) {
      addStairFlight(kit, plan, stairs, level * floorHeight, concrete, railing);
    }
  }

  // ---------- Labels ----------
  // The building's name, about two thirds of the way up.
  kit.label(plan.building, new THREE.Vector3(0, buildingHeight * 0.69, plan.railSideZ + 0.4), options.accentColor);

  // Staircase names on the floor that matters (the highlighted room's floor,
  // or the second floor).
  const highlightedRoom = plan.rooms.find((room) => room.code === options.highlightRoomCode);
  const labelFloorY = ((highlightedRoom?.floor ?? 2) - 1) * floorHeight;
  for (const stairs of plan.stairs) {
    kit.label(stairs.label, new THREE.Vector3(stairs.x, labelFloorY + 1.35, 1.8), options.accentColor);
  }

  // Floor numbers hang just outside the left end wall, like a floor
  // directory. A label is 4.7 m wide (see sceneKit.ts), so this keeps them
  // clear of the stairs and room labels, which all sit inside the building.
  const floorLabelX = -endWallX - FLOOR_LABEL_OUTSIDE_WALL;
  for (const floor of plan.floorLabels) {
    kit.label(`${floor}F`, new THREE.Vector3(floorLabelX, (floor - 1) * floorHeight + 2.3, 2.55), colors.floorLabel);
  }

  return highlightedDoor;
}

/** One flight of stairs from the floor at height y to the next floor up. */
function addStairFlight(
  kit: SceneKit,
  plan: FloorPlan,
  stairs: FloorPlanStairs,
  y: number,
  stepMaterial: THREE.Material,
  railMaterial: THREE.Material,
) {
  const { floorHeight } = plan;
  const direction = stairs.side === "left" ? -1 : 1;
  // The same line routes walk up (see src/lib/floorPlans.ts).
  const { bottom, top } = stairFlight(plan, stairs);
  const { stepsPerFlight } = FLOOR_PLAN_CONFIG.stairs;

  for (let i = 0; i < stepsPerFlight; i += 1) {
    const t = i / (stepsPerFlight - 1); // 0 at the bottom step, 1 at the top
    kit.box(
      [4.4, 0.16, 0.42],
      [bottom.x + t * (top.x - bottom.x), y + 0.1 + t * floorHeight, bottom.z + t * (top.z - bottom.z)],
      stepMaterial,
    );
  }
  // The landing at the top, two posts and a handrail.
  kit.box([5.1, 0.18, 2.2], [stairs.x + direction * 1.9, y + floorHeight, -0.25], stepMaterial);
  kit.box([0.12, floorHeight + 0.8, 0.12], [stairs.x - 2.3, y + floorHeight / 2, 1.7], railMaterial);
  kit.box([0.12, floorHeight + 0.8, 0.12], [stairs.x + 2.3, y + floorHeight / 2, 1.7], railMaterial);
  kit.box([4.7, 0.09, 0.09], [stairs.x, y + floorHeight / 2 + 0.9, 1.7], railMaterial);
}
