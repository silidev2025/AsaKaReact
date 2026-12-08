// "View 3D floor plan" on the room panel. The panel shows it only for rooms
// drawn in a floor plan (roomHasFloorPlan in src/lib/floorPlans.ts).
// Opening it without a route shows the guide standing at the room's door.

import { Box } from "lucide-react";
import { useFloorPlanStore } from "../../store/floorPlanStore";

type ViewFloorPlanButtonProps = {
  roomCode: string;
  className?: string;
};

export default function ViewFloorPlanButton({ roomCode, className }: ViewFloorPlanButtonProps) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => useFloorPlanStore.getState().openFloorPlan(roomCode)}
    >
      View 3D floor plan
      <Box size={18} aria-hidden />
    </button>
  );
}
