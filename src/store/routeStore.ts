// The step-by-step route the user is following, if any (the Route feature).
//
//   activeRoute ........ the route, worked out by src/lib/roomRoutes.ts
//   stepIndex .......... which step the user is on, counting from 0
//   mode ............... "live": the steps follow the phone's GPS
//                        "demo": the user moves between steps by hand
//
// The route starts where the GPS says the user is. If the GPS hasn't
// answered yet, it starts at the building's entrance, and switches to the
// user's position as soon as the first one arrives.
//
// Live mode needs the user on campus with location on. Without that the
// route still works in demo mode: the guide on the map stands at each step,
// and Next / Previous move it. Tapping Next or Previous during live mode
// also switches to demo, so the GPS doesn't pull the user back.

import { create } from "zustand";
import { ROUTE_CONFIG } from "../config/route";
import { distanceMeters, type LngLat } from "../lib/geo";
import { buildRoomRoute, type RoomRoute } from "../lib/roomRoutes";
import { useFloorPlanStore } from "./floorPlanStore";
import { useLocationStore } from "./locationStore";

export type RouteMode = "live" | "demo";

type RouteState = {
  activeRoute: RoomRoute | null;
  stepIndex: number;
  mode: RouteMode;
  /** Meters from the user to the next step, in live mode; null if unknown. */
  distanceToNextMeters: number | null;
  /** True once the user has tapped Next or Previous. From then on the GPS doesn't move the steps. */
  steppedByHand: boolean;

  /**
   * Starts the route to a room at its first step, live if the GPS already
   * knows where the user is. Does nothing for a room with no route.
   */
  startRoute: (roomCode: string) => void;
  nextStep: () => void;
  previousStep: () => void;
  /** Called with every new GPS position (see useFollowRoute.ts). */
  followPosition: (coords: LngLat) => void;
  /** Ends the route and closes its floor plan. */
  stopRoute: () => void;
};

export const useRouteStore = create<RouteState>()((set, get) => ({
  activeRoute: null,
  stepIndex: 0,
  mode: "demo",
  distanceToNextMeters: null,
  steppedByHand: false,

  startRoute: (roomCode) => {
    const location = useLocationStore.getState();
    const route = buildRoomRoute(roomCode, location.coords);
    if (!route) return;
    // A step route replaces a plain walking route to the building.
    location.clearDestination();
    // Ask for the GPS (the first time, the browser asks for permission).
    // If it never answers, or the user is off campus, demo mode remains.
    location.requestLocation();

    set({
      activeRoute: route,
      stepIndex: 0,
      mode: location.coords ? "live" : "demo",
      distanceToNextMeters: null,
      steppedByHand: false,
    });
  },

  nextStep: () => {
    const { activeRoute, stepIndex } = get();
    if (!activeRoute || stepIndex >= activeRoute.steps.length - 1) return;
    set({ stepIndex: stepIndex + 1, mode: "demo", steppedByHand: true, distanceToNextMeters: null });
  },

  previousStep: () => {
    const { activeRoute, stepIndex } = get();
    if (!activeRoute || stepIndex === 0) return;
    set({ stepIndex: stepIndex - 1, mode: "demo", steppedByHand: true, distanceToNextMeters: null });
  },

  followPosition: (coords) => {
    const { stepIndex, steppedByHand } = get();
    let { activeRoute } = get();
    if (!activeRoute || steppedByHand) return;

    // The route began at the entrance because the GPS hadn't answered yet.
    // Now that it has, and the user hasn't moved on, start from here instead.
    if (!activeRoute.startsFromUser && stepIndex === 0) {
      activeRoute = buildRoomRoute(activeRoute.roomCode, coords) ?? activeRoute;
      set({ activeRoute });
    }

    const nextStep = activeRoute.steps[stepIndex + 1];
    if (!nextStep) {
      // Already at the last step: nothing left to walk to.
      set({ mode: "live", distanceToNextMeters: null });
      return;
    }

    const meters = distanceMeters(coords, nextStep.coords);
    if (meters <= ROUTE_CONFIG.arrivalRadiusMeters) {
      // Close enough to the next step: move on to it.
      set({ mode: "live", stepIndex: stepIndex + 1, distanceToNextMeters: null });
    } else {
      set({ mode: "live", distanceToNextMeters: meters });
    }
  },

  stopRoute: () => {
    if (!get().activeRoute) return;
    set({
      activeRoute: null,
      stepIndex: 0,
      mode: "demo",
      distanceToNextMeters: null,
      steppedByHand: false,
    });
    useFloorPlanStore.getState().closeFloorPlan();
  },
}));

/** The step the user is on, or null when no route is running. */
export function selectCurrentStep(state: RouteState) {
  return state.activeRoute?.steps[state.stepIndex] ?? null;
}
