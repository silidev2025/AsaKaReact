// Shows the 3D floor plan whenever src/store/floorPlanStore.ts says one is
// open. Home.tsx renders this once.
//
// The view itself is "lazy": React.lazy() loads FloorPlanView.tsx (and
// three.js with it) the first time it's needed, so the app starts just as
// fast for people who never open a floor plan. <Suspense> shows its
// "fallback" while the file downloads.

import { lazy, Suspense } from "react";
import { findRoom } from "../../lib/campus";
import { findFloorPlan } from "../../lib/floorPlans";
import { useFloorPlanStore } from "../../store/floorPlanStore";
import { useRouteStore } from "../../store/routeStore";
import s from "./FloorPlan.module.css";

const FloorPlanView = lazy(() => import("./FloorPlanView"));

export default function FloorPlanHost() {
  const roomCode = useFloorPlanStore((state) => state.roomCode);
  const activeRoute = useRouteStore((state) => state.activeRoute);
  const stepIndex = useRouteStore((state) => state.stepIndex);

  if (!roomCode) return null;

  // The route counts only if it leads to the room on show.
  const route = activeRoute?.roomCode === roomCode ? activeRoute : null;
  const buildingName = route?.building ?? findRoom(roomCode)?.building;
  const plan = buildingName ? findFloorPlan(buildingName) : undefined;
  if (!plan) return null;

  return (
    <Suspense
      fallback={
        <div className={s.loading} role="status">
          Loading the 3D floor plan…
        </div>
      }
    >
      <FloorPlanView plan={plan} roomCode={roomCode} route={route} stepIndex={stepIndex} />
    </Suspense>
  );
}
