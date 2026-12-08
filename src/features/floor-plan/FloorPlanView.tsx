// The 3D floor plan, full screen: the building drawn by three.js, with a
// toolbar on top (Previous / Next step while a route runs, Close) and a
// "Back to the guide" button once the user has moved the camera.
//
// This file pulls in three.js (about 560 KB built), so it is loaded only when the
// floor plan is first opened: FloorPlanHost.tsx imports it with React.lazy.
//
// React and three.js meet in one place, the useEffect below that creates the
// scene. React owns the <div>; three.js draws inside it. The effect's cleanup
// function frees the scene when the view closes or the room changes.

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, LocateFixed, X } from "lucide-react";
import { findBuilding, getBuildingDisplayName } from "../../lib/campus";
import { findRoomInFloorPlan, type FloorPlan } from "../../lib/floorPlans";
import type { RoomRoute } from "../../lib/roomRoutes";
import { readThemeColor } from "../../lib/theme";
import { useFloorPlanStore } from "../../store/floorPlanStore";
import { useModalStore } from "../../store/modalStore";
import { useRouteStore } from "../../store/routeStore";
import { createFloorPlanScene, type FloorPlanScene } from "./scene/floorPlanScene";
import s from "./FloorPlan.module.css";

type FloorPlanViewProps = {
  plan: FloorPlan;
  roomCode: string;
  /** The route to this room, while one is running; otherwise null. */
  route: RoomRoute | null;
  stepIndex: number;
};

export default function FloorPlanView({ plan, roomCode, route, stepIndex }: FloorPlanViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const sceneRef = useRef<FloorPlanScene | null>(null);
  const [cameraMoved, setCameraMoved] = useState(false);
  const [hasError, setHasError] = useState(false);

  const step = route?.steps[stepIndex] ?? null;

  // The toolbar's two lines: the building's full name, then the room and its
  // floor ("GLE 201 · 2F"), or the current route step while a route runs.
  const building = findBuilding(plan.building);
  const buildingName = building ? getBuildingDisplayName(building) : plan.title;
  const roomFloor = findRoomInFloorPlan(plan, roomCode)?.floor;
  const roomLine = roomFloor ? `${roomCode} · ${roomFloor}F` : roomCode;
  const guidePoint = step?.floorPlan ?? null;
  const routePath = route?.floorPlanPath ?? null;

  // When the route step changes, the guide walks to its new spot. The scene
  // isn't rebuilt for that (the guide would jump instead of walking), so the
  // effect below can't simply list guidePoint. It reads the latest spot from
  // this ref instead, which is updated here first (effects run in order).
  const guidePointRef = useRef(guidePoint);
  useEffect(() => {
    guidePointRef.current = guidePoint;
    sceneRef.current?.moveGuideTo(guidePoint);
  }, [guidePoint]);

  // Build the scene when the view opens, and again only if the building,
  // room or route changes.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let scene: FloorPlanScene;
    try {
      scene = createFloorPlanScene(container, {
        plan,
        highlightRoomCode: roomCode,
        routePath: routePath ?? [],
        guideAt: guidePointRef.current,
        accentColor: readThemeColor("--color-primary") || "#8a2d24",
        onCameraMovedByUser: setCameraMoved,
      });
    } catch (error) {
      // No WebGL: an old browser, a blocked graphics card, or too many 3D
      // views open at once. Show a message instead of a blank screen.
      console.error("Couldn't start the 3D floor plan:", error);
      setHasError(true);
      return;
    }

    sceneRef.current = scene;
    setHasError(false);
    return () => {
      scene.dispose();
      sceneRef.current = null;
      setCameraMoved(false);
    };
  }, [plan, roomCode, routePath]);

  // Escape closes the view, unless a window (like Settings) is open over it:
  // then Escape belongs to the window, the same rule as the search box's.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (event.defaultPrevented || useModalStore.getState().isOpen) return;
      useFloorPlanStore.getState().closeFloorPlan();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Move keyboard focus into the view when it opens, and give it back to
  // whatever had it (usually the button that opened the view) when it closes.
  useEffect(() => {
    const previouslyFocused = document.activeElement;
    closeButtonRef.current?.focus();
    return () => {
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, []);

  const { nextStep, previousStep } = useRouteStore.getState();
  const isLastStep = route ? stepIndex === route.steps.length - 1 : true;

  return (
    <section className={s.view} role="dialog" aria-modal="true" aria-label={`3D floor plan of ${plan.title}`}>
      <div ref={containerRef} className={s.canvas} />

      {hasError && (
        <p className={s.error} role="alert">
          This device couldn't draw the 3D floor plan. Try another browser, or close this view and use the
          steps in the side panel.
        </p>
      )}

      {cameraMoved && (
        <button type="button" className={s.recenterButton} onClick={() => sceneRef.current?.recenter()}>
          <LocateFixed size={18} aria-hidden />
          <span>Back to the guide</span>
        </button>
      )}

      <div className={s.toolbar}>
        <div className={s.toolbarText}>
          <strong>{buildingName}</strong>
          <span>{step ? step.label : roomLine}</span>
        </div>
        <div className={s.toolbarActions}>
          {route && (
            <>
              <button
                type="button"
                title="Previous step"
                aria-label="Previous step"
                disabled={stepIndex === 0}
                onClick={previousStep}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                title="Next step"
                aria-label="Next step"
                disabled={isLastStep}
                onClick={nextStep}
              >
                <ChevronRight size={18} />
              </button>
            </>
          )}
          <button
            ref={closeButtonRef}
            type="button"
            title="Close 3D view"
            aria-label="Close 3D view"
            onClick={() => useFloorPlanStore.getState().closeFloorPlan()}
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* The current instruction, read out by screen readers as it changes. */}
      {step && (
        <p className={s.instruction} aria-live="polite">
          {step.instruction}
        </p>
      )}

      {!cameraMoved && !hasError && (
        <p className={s.hint} aria-hidden>
          Drag to look around · scroll to zoom
        </p>
      )}
    </section>
  );
}
