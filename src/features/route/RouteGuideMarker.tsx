// The little walking guide on the map, standing at the current step of a
// route. It shows in demo mode; with live GPS the user's own blue dot is
// where they are, so the guide stays hidden. Drawn by CampusMap.tsx; the
// offline sketch (OfflineMap.tsx) uses useRouteGuideStep() for its own pin.

import { Marker } from "react-map-gl/maplibre";
import { UserRound } from "lucide-react";
import { useLocationStore } from "../../store/locationStore";
import { selectCurrentStep, useRouteStore } from "../../store/routeStore";
import s from "./Route.module.css";

/** The step where the guide should stand, or null when it should hide. */
export function useRouteGuideStep() {
  const step = useRouteStore(selectCurrentStep);
  const mode = useRouteStore((state) => state.mode);
  const hasGps = useLocationStore((state) => state.coords !== null);
  return !step || (mode === "live" && hasGps) ? null : step;
}

export default function RouteGuideMarker() {
  const step = useRouteGuideStep();
  if (!step) return null;
  const [longitude, latitude] = step.coords;

  return (
    <Marker longitude={longitude} latitude={latitude}>
      <div className={s.guide} title={step.label}>
        <UserRound size={18} />
      </div>
    </Marker>
  );
}
