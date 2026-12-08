// The card at the top of the side panel while a step-by-step route runs:
//
//   (icon)  Left Stairs   3 / 4   Live GPS
//           Go up to the 2nd floor, then follow the corridor to GLE 201.
//           GLE 201 · 12 m to next
//   [<] [>] [3D floor plan] [End]
//
// It sits above the room's details and doesn't scroll with them, so the
// current step stays in view. SidePanel.tsx shows it.

import { Box, ChevronLeft, ChevronRight, Route, X } from "lucide-react";
import { ROUTE_CONFIG } from "../../config/route";
import { cx } from "../../lib/cx";
import { hasFloorPlan } from "../../lib/floorPlans";
import { useFloorPlanStore } from "../../store/floorPlanStore";
import { useLocationStore } from "../../store/locationStore";
import { selectCurrentStep, useRouteStore } from "../../store/routeStore";
import s from "./Route.module.css";

/** "12 m to next" or "1.2 km to next". */
function formatDistance(meters: number) {
  if (meters < ROUTE_CONFIG.showKilometersFrom) return `${Math.round(meters)} m to next`;
  return `${(meters / 1000).toFixed(1)} km to next`;
}

export default function RouteCard() {
  const route = useRouteStore((state) => state.activeRoute);
  const step = useRouteStore(selectCurrentStep);
  const stepIndex = useRouteStore((state) => state.stepIndex);
  const mode = useRouteStore((state) => state.mode);
  const distanceToNext = useRouteStore((state) => state.distanceToNextMeters);
  const isMockLocation = useLocationStore((state) => state.isMock);
  const floorPlanRoom = useFloorPlanStore((state) => state.roomCode);

  if (!route || !step) return null;

  const { nextStep, previousStep, stopRoute } = useRouteStore.getState();
  const { openFloorPlan, closeFloorPlan } = useFloorPlanStore.getState();
  const isLive = mode === "live" && !isMockLocation;
  const isFloorPlanOpen = floorPlanRoom === route.roomCode;
  const isLastStep = stepIndex === route.steps.length - 1;

  return (
    <section className={s.card} aria-label={`Route to ${route.roomCode}`}>
      <div className={s.icon} aria-hidden>
        <Route size={20} />
      </div>

      <div className={s.content}>
        <div className={s.meta}>
          <strong>{step.label}</strong>
          <span>
            {stepIndex + 1} / {route.steps.length}
          </span>
          <span className={cx(isLive && s.live)}>{isLive ? "Live GPS" : "Demo"}</span>
        </div>
        {/* aria-live makes screen readers read each new instruction. */}
        <p className={s.instruction} aria-live="polite">
          {step.instruction}
        </p>
        <small className={s.detail}>
          {route.roomCode}
          {isLive && distanceToNext !== null && !isLastStep && ` · ${formatDistance(distanceToNext)}`}
          {isLastStep && " · You have arrived"}
        </small>
      </div>

      <div className={s.actions}>
        <button
          type="button"
          className={s.roundButton}
          title="Previous step"
          aria-label="Previous step"
          disabled={stepIndex === 0}
          onClick={previousStep}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          className={s.roundButton}
          title="Next step"
          aria-label="Next step"
          disabled={isLastStep}
          onClick={nextStep}
        >
          <ChevronRight size={18} />
        </button>
        {hasFloorPlan(route.building) && (
          <button
            type="button"
            className={cx(s.roundButton, isFloorPlanOpen && s.active)}
            title="3D floor plan"
            aria-label="3D floor plan"
            aria-pressed={isFloorPlanOpen}
            onClick={() => (isFloorPlanOpen ? closeFloorPlan() : openFloorPlan(route.roomCode))}
          >
            <Box size={18} />
          </button>
        )}
        <button
          type="button"
          className={s.roundButton}
          title="End route"
          aria-label="End route"
          onClick={stopRoute}
        >
          <X size={18} />
        </button>
      </div>
    </section>
  );
}
