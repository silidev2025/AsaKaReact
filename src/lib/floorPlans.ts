// The buildings that have a 3D floor plan, from src/data/floor-plans.json.
//
// A floor plan describes a building the way the 3D view draws it: a long
// open corridor repeated on every floor, rooms along one side, a railing
// along the other, and staircases. All sizes are in meters:
//
//   anchor ........... where the middle of the plan (x 0, z 0) is on the map:
//                      the middle of the building's outline
//   bearing .......... the compass direction x points to (0 north, 90 east).
//                      Seen from above, z points 90 degrees clockwise from x.
//   entrance ......... where people walk in, on the ground floor (x, z)
//   corridorLength ... how long the corridor is (x, left to right)
//   corridorDepth .... how deep it is (z, from the rooms to the railing)
//   roomSideZ ........ where the room doors are, across the corridor
//   railSideZ ........ where the railing is
//   rooms ............ each room's floor and its place along the corridor;
//                      "code": null draws a door without a name
//   floorLabels ...... which floors get a "2F" style label
//
// To add a building, add an entry to floor-plans.json. Every room with a
// code gets a step-by-step route, worked out by src/lib/roomRoutes.ts.

import { FLOOR_PLAN_CONFIG } from "../config/floorPlan";
import floorPlanData from "../data/floor-plans.json";
import { metersEastNorth, offsetByMeters, toLngLat, toRadians, type LngLat } from "./geo";

/**
 * A spot inside a building: [x, floor, z]. x runs along the corridor and z
 * across it, in meters; floor is the floor number (1 is the ground floor,
 * 1.5 is halfway up the stairs).
 */
export type FloorPlanPoint = [number, number, number];

export type FloorPlanStairs = {
  label: string;
  /** Where the staircase is along the corridor. */
  x: number;
  /** Which way the flights turn as they climb. */
  side: "left" | "right";
};

export type FloorPlanRoom = {
  /** Like "GLE 201", or null for a door drawn without a name. */
  code: string | null;
  floor: number;
  x: number;
};

export type FloorPlan = {
  /** Short name of the building, as in src/data/buildings.json, like "GLE". */
  building: string;
  title: string;
  /** Where the middle of the plan (x 0, z 0) is on the map. */
  anchor: LngLat;
  /** The compass direction x points to, in degrees (0 north, 90 east). */
  bearing: number;
  /** Where people walk in, on the ground floor. */
  entrance: { x: number; z: number };
  floorCount: number;
  floorHeight: number;
  corridorLength: number;
  corridorDepth: number;
  roomSideZ: number;
  railSideZ: number;
  pillarSpacing: number;
  stairs: FloorPlanStairs[];
  rooms: FloorPlanRoom[];
  floorLabels: number[];
};

export const FLOOR_PLANS: FloorPlan[] = floorPlanData.map((plan) => ({
  ...plan,
  anchor: toLngLat(plan.anchor),
  // JSON can only say "some text", so the side is checked here.
  stairs: plan.stairs.map((stairs) => ({
    ...stairs,
    side: stairs.side === "right" ? "right" : "left",
  })),
}));

/** The floor plan of a building, by its short name, or undefined. */
export function findFloorPlan(buildingName: string) {
  return FLOOR_PLANS.find((plan) => plan.building === buildingName);
}

export function hasFloorPlan(buildingName: string) {
  return findFloorPlan(buildingName) !== undefined;
}

/** The room's place in its building's floor plan, or undefined. */
export function findRoomInFloorPlan(plan: FloorPlan, roomCode: string) {
  return plan.rooms.find((room) => room.code === roomCode);
}

/** True when the room is drawn in its building's floor plan. */
export function roomHasFloorPlan(roomCode: string, buildingName: string) {
  const plan = findFloorPlan(buildingName);
  return plan !== undefined && findRoomInFloorPlan(plan, roomCode) !== undefined;
}

/**
 * Which way along z leads from the rooms toward the railing, and on out of
 * the building: 1 or -1.
 */
export function railingSide(plan: FloorPlan) {
  return plan.railSideZ >= plan.roomSideZ ? 1 : -1;
}

/** Where a spot in the plan (x along the corridor, z across it) is on the map. */
export function floorPlanToLngLat(plan: FloorPlan, x: number, z: number): LngLat {
  const angle = toRadians(plan.bearing);
  const east = x * Math.sin(angle) + z * Math.cos(angle);
  const north = x * Math.cos(angle) - z * Math.sin(angle);
  return offsetByMeters(plan.anchor, east, north);
}

/** Where a map position falls in the plan: the reverse of floorPlanToLngLat. */
export function lngLatToFloorPlan(plan: FloorPlan, point: LngLat) {
  const { east, north } = metersEastNorth(plan.anchor, point);
  const angle = toRadians(plan.bearing);
  // This turn undoes itself, so going back uses the same formula.
  return {
    x: east * Math.sin(angle) + north * Math.cos(angle),
    z: east * Math.cos(angle) - north * Math.sin(angle),
  };
}

/**
 * Where each flight of a staircase starts and ends. Every flight is the
 * same, one floor higher than the last: it starts near the railing and
 * climbs across the corridor toward the rooms, turning toward its side.
 * The 3D view draws the steps between these two spots, and routes walk them.
 */
export function stairFlight(plan: FloorPlan, stairs: FloorPlanStairs) {
  const { startInsideRailing, climbAcross, turnAlong } = FLOOR_PLAN_CONFIG.stairs;
  const towardRooms = -railingSide(plan);
  const bottomZ = plan.railSideZ + towardRooms * startInsideRailing;
  return {
    bottom: { x: stairs.x, z: bottomZ },
    top: {
      x: stairs.x + (stairs.side === "left" ? -1 : 1) * turnAlong,
      z: bottomZ + towardRooms * climbAcross,
    },
  };
}

/** The spot in front of a room's door, where the guide stands. */
export function roomDoorPoint(plan: FloorPlan, room: FloorPlanRoom): FloorPlanPoint {
  const z = plan.roomSideZ + railingSide(plan) * FLOOR_PLAN_CONFIG.guide.doorStandOff;
  return [room.x, room.floor, z];
}
