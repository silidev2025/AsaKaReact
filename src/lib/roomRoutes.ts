// Step-by-step routes to rooms, worked out from the building's floor plan
// (src/data/floor-plans.json). Nothing here is typed in by hand: every room
// drawn in a floor plan gets a route.
//
// A route goes from the user (if the GPS knows where they are; otherwise it
// starts at the entrance) to the building's entrance, along the ground floor
// to whichever staircase makes the walk shortest, up one flight per floor,
// and along the corridor to the room's door.
//
// Each step has a spot on the campus map (lng, lat) that the GPS follows,
// an instruction saying what to do from there, and a spot in the 3D floor
// plan where the walking guide stands. The route also has a line through the
// building for the 3D view. The words of the steps are in src/config/route.ts.

import { FLOOR_PLAN_CONFIG } from "../config/floorPlan";
import { ROUTE_CONFIG } from "../config/route";
import {
  FLOOR_PLANS,
  findRoomInFloorPlan,
  floorPlanToLngLat,
  lngLatToFloorPlan,
  railingSide,
  roomDoorPoint,
  stairFlight,
  type FloorPlan,
  type FloorPlanPoint,
  type FloorPlanRoom,
  type FloorPlanStairs,
} from "./floorPlans";
import { ordinal } from "./format";
import type { LngLat } from "./geo";

export type RouteStep = {
  id: string;
  /** A short name, like "Left Stairs". */
  label: string;
  coords: LngLat;
  /** What to do from this step, as a sentence. */
  instruction: string;
  /** Where the walking guide stands in the 3D floor plan. */
  floorPlan: FloorPlanPoint;
};

export type RoomRoute = {
  roomCode: string;
  /** Short name of the building the room is in, like "GLE". */
  building: string;
  steps: RouteStep[];
  /** The line drawn through the building in the 3D floor plan. */
  floorPlanPath: FloorPlanPoint[];
  /** True when the first step is the user's own position, false when it's the entrance. */
  startsFromUser: boolean;
};

/** The floor plan a room is drawn in, and its place there, or undefined. */
function findRoomPlace(roomCode: string) {
  for (const plan of FLOOR_PLANS) {
    const room = findRoomInFloorPlan(plan, roomCode);
    if (room) return { plan, room };
  }
  return undefined;
}

/**
 * The staircase that makes the walk shortest: along the ground floor from
 * the entrance to its foot, then along the room's floor from its top to the
 * door. Undefined when the plan has no stairs.
 */
function pickStairs(plan: FloorPlan, room: FloorPlanRoom) {
  const walkingDistance = (stairs: FloorPlanStairs) => {
    const { bottom, top } = stairFlight(plan, stairs);
    return Math.abs(plan.entrance.x - bottom.x) + Math.abs(top.x - room.x);
  };
  return [...plan.stairs].sort((a, b) => walkingDistance(a) - walkingDistance(b))[0];
}

/**
 * Where the user's walk comes into the 3D view: just outside the entrance,
 * moved toward the side the user is coming from.
 */
function startPoint(plan: FloorPlan, userCoords: LngLat): FloorPlanPoint {
  const { startOutside, startMaxSideways } = FLOOR_PLAN_CONFIG.route;
  const { entrance } = plan;
  const user = lngLatToFloorPlan(plan, userCoords);
  const sideways = Math.min(startMaxSideways, Math.max(-startMaxSideways, user.x - entrance.x));
  return [entrance.x + sideways, 1, entrance.z + railingSide(plan) * startOutside];
}

/** The same points, minus any point that repeats the one before it. */
function withoutRepeats(points: FloorPlanPoint[]) {
  return points.filter((point, index) => {
    const previous = points[index - 1];
    return !previous || point.some((value, axis) => value !== previous[axis]);
  });
}

/**
 * The step-by-step route to a room, or null if the room isn't drawn in a
 * floor plan, or is upstairs in a plan with no stairs.
 *
 * userCoords is where the user is now. With null the route starts at the
 * building's entrance.
 */
export function buildRoomRoute(roomCode: string, userCoords: LngLat | null): RoomRoute | null {
  const place = findRoomPlace(roomCode);
  if (!place) return null;
  const { plan, room } = place;
  const stairs = room.floor > 1 ? pickStairs(plan, room) : undefined;
  if (room.floor > 1 && !stairs) return null; // upstairs, with no way up

  const text = ROUTE_CONFIG.text;
  const floorName = ordinal(room.floor);
  const onMap = ([x, , z]: FloorPlanPoint) => floorPlanToLngLat(plan, x, z);

  const start = userCoords ? startPoint(plan, userCoords) : null;
  const entrance: FloorPlanPoint = [plan.entrance.x, 1, plan.entrance.z];
  const door = roomDoorPoint(plan, room);
  const steps: RouteStep[] = [];
  const path: FloorPlanPoint[] = [];

  if (userCoords && start) {
    steps.push({
      id: "start",
      label: text.startLabel,
      coords: userCoords,
      instruction: text.walkToEntrance(plan.title),
      floorPlan: start,
    });
    path.push(start);
  }
  path.push(entrance);

  if (stairs) {
    const { bottom, top } = stairFlight(plan, stairs);
    const foot: FloorPlanPoint = [bottom.x, 1, bottom.z];
    steps.push(
      {
        id: "entrance",
        label: text.entranceLabel(plan.building),
        coords: onMap(entrance),
        instruction: text.takeStairs(stairs.label, floorName),
        floorPlan: entrance,
      },
      {
        id: "stairs",
        label: stairs.label,
        coords: onMap(foot),
        instruction: text.climbToRoom(floorName, roomCode),
        floorPlan: foot,
      },
    );
    // In past the railing and along the ground floor to the foot of the
    // stairs, then up one flight per floor (between flights, back to the
    // next one's foot), then along the room's floor.
    path.push([entrance[0], 1, bottom.z]);
    for (let floor = 1; floor < room.floor; floor += 1) {
      path.push([bottom.x, floor, bottom.z], [top.x, floor + 1, top.z]);
    }
    path.push([room.x, room.floor, top.z]);
  } else {
    // A ground floor room: in, then along the middle of the corridor.
    const middleZ = (plan.roomSideZ + plan.railSideZ) / 2;
    steps.push({
      id: "entrance",
      label: text.entranceLabel(plan.building),
      coords: onMap(entrance),
      instruction: text.walkToRoom(roomCode),
      floorPlan: entrance,
    });
    path.push([entrance[0], 1, middleZ], [room.x, 1, middleZ]);
  }

  steps.push({
    id: "door",
    label: text.doorLabel(roomCode),
    coords: onMap(door),
    instruction: text.arrived(roomCode, floorName),
    floorPlan: door,
  });
  path.push(door);

  return {
    roomCode,
    building: plan.building,
    steps,
    floorPlanPath: withoutRepeats(path),
    startsFromUser: start !== null,
  };
}

/** True when a route to the room can be worked out. */
export function hasRoomRoute(roomCode: string) {
  return buildRoomRoute(roomCode, null) !== null;
}
