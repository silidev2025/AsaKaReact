// Whether the 3D floor plan is open, and for which room.
//
// Open it from anywhere:  useFloorPlanStore.getState().openFloorPlan("GLE 201")
// The FloorPlan feature (src/features/floor-plan/) draws it. If a
// step-by-step route to the same room is running, the floor plan follows it.

import { create } from "zustand";

type FloorPlanState = {
  /** The room the floor plan is showing, or null when it is closed. */
  roomCode: string | null;
  openFloorPlan: (roomCode: string) => void;
  closeFloorPlan: () => void;
};

export const useFloorPlanStore = create<FloorPlanState>()((set) => ({
  roomCode: null,
  openFloorPlan: (roomCode) => set({ roomCode }),
  closeFloorPlan: () => set({ roomCode: null }),
}));
