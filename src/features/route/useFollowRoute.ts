// While a step-by-step route runs:
//   - every new GPS position goes to the route store, which moves to the
//     next step when the user reaches it (live mode)
//   - the camera flies close to the user (or to the current step in demo
//     mode), tilted, facing the next step
// Called by CampusMap.tsx.

import { useEffect, useMemo } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { ROUTE_CONFIG } from "../../config/route";
import { bearingDegrees, type LngLat } from "../../lib/geo";
import { useLocationStore } from "../../store/locationStore";
import { selectCurrentStep, useRouteStore } from "../../store/routeStore";
import { getCameraPadding } from "../campus-map/cameraPadding";
import type { WalkingRoute } from "../get-directions/useWalkingRoute";

/**
 * The route as a line through its steps, for RouteLine; null with no route.
 * useMemo keeps the same object until the route changes, so the map isn't
 * handed a "new" line on every render.
 */
export function useRouteStepsLine(): WalkingRoute | null {
  const route = useRouteStore((state) => state.activeRoute);
  return useMemo(
    () => (route ? { points: route.steps.map((step) => step.coords), isStraightLine: false } : null),
    [route],
  );
}

export function useFollowRoute(map: MapLibreMap | null, isMobile: boolean, stopOrbit: () => void) {
  const route = useRouteStore((state) => state.activeRoute);
  const step = useRouteStore(selectCurrentStep);
  const stepIndex = useRouteStore((state) => state.stepIndex);
  const mode = useRouteStore((state) => state.mode);
  const coords = useLocationStore((state) => state.coords);

  // Hand each new position to the store.
  useEffect(() => {
    if (route && coords) useRouteStore.getState().followPosition(coords);
  }, [route, coords]);

  // Where the camera looks: the user with live GPS, otherwise the step.
  const focus: LngLat | null = mode === "live" && coords ? coords : (step?.coords ?? null);

  useEffect(() => {
    if (!map || !route || !focus) return;
    const nextStep = route.steps[stepIndex + 1];
    const { camera } = ROUTE_CONFIG;

    stopOrbit(); // circling would cancel the flight
    map.flyTo({
      center: focus,
      zoom: camera.zoom,
      pitch: camera.pitch,
      // Face the next step. At the last step there is none: keep facing the same way.
      bearing: nextStep ? bearingDegrees(focus, nextStep.coords) : map.getBearing(),
      padding: getCameraPadding(isMobile),
      duration: camera.flyDurationMs,
    });
  }, [map, route, focus, stepIndex, isMobile, stopOrbit]);
}
