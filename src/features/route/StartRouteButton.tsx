// "Start route" on the room panel, for rooms drawn in their building's floor
// plan: the route is worked out from it (see src/lib/roomRoutes.ts). It
// starts the route (see src/store/routeStore.ts) and, if the Settings switch
// is on, opens the 3D floor plan too.

import { Footprints } from "lucide-react";
import { useFloorPlanStore } from "../../store/floorPlanStore";
import { useRouteStore } from "../../store/routeStore";
import { useSettingsStore } from "../../store/settingsStore";

type StartRouteButtonProps = {
  roomCode: string;
  /** The look, from the panel's own CSS file. */
  className?: string;
};

export default function StartRouteButton({ roomCode, className }: StartRouteButtonProps) {
  const isRunning = useRouteStore((state) => state.activeRoute?.roomCode === roomCode);

  function handleClick() {
    useRouteStore.getState().startRoute(roomCode);
    const hasStarted = useRouteStore.getState().activeRoute?.roomCode === roomCode;
    if (hasStarted && useSettingsStore.getState().autoOpenFloorPlan) {
      useFloorPlanStore.getState().openFloorPlan(roomCode);
    }
  }

  return (
    <button type="button" className={className} onClick={handleClick} disabled={isRunning}>
      {isRunning ? "Route started" : "Start route"}
      <Footprints size={18} aria-hidden />
    </button>
  );
}
