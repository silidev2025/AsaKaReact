// The side panel for a picked room:
//
//   GLE 201                              ☆   room code, favorite star
//   [Gregorio L. Escario Building]           the building it's in
//   directions inside the building           (or a Contribute link)
//   [Start route] [View 3D floor plan]       (Route and FloorPlan features,
//                                             only for rooms that have them)
//   ┃ How to get to the building             (or a Contribute link)
//   [Get Directions] [Open in Google Maps]   (Get Directions: GetDirections feature)
//   ──────────────
//   Classes in this room      [Open schedule]   (from the Schedule feature)
//   Something wrong here? Flag it               (FlagWrongInfo feature)
//
// The room comes from src/data/campus-rooms.json and its building from
// src/data/buildings.json. Directions are optional "directions" fields in
// those two files.
//
// Shown by the side panel (src/features/search-results/SidePanel.tsx)
// whenever the search result is a room.

import { findBuildingOfRoom, findRoom, getBuildingDisplayName } from "../../lib/campus";
import { googleMapsUrl } from "../../lib/links";
import { roomHasFloorPlan } from "../../lib/floorPlans";
import { hasRoomRoute } from "../../lib/roomRoutes";
import FavoriteButton from "../favorites/FavoriteButton";
import ViewFloorPlanButton from "../floor-plan/ViewFloorPlanButton";
import GetDirectionsButton from "../get-directions/GetDirectionsButton";
import FlagWrongInfoButton from "../reports/FlagWrongInfoButton";
import StartRouteButton from "../route/StartRouteButton";
import ClassesSection from "../schedule/ClassesSection";
import Directions from "./Directions";
import s from "./RoomDetails.module.css";

type RoomDetailsProps = {
  /** The room code, as picked in the search, like "GLE 201". */
  value: string;
};

export default function RoomDetails({ value }: RoomDetailsProps) {
  const room = findRoom(value);
  if (!room) {
    return <p className={s.notFound}>Room not found.</p>;
  }

  const building = findBuildingOfRoom(room);
  // Use the building's full name when it's known; otherwise the short name
  // written next to the room in the data.
  const buildingName = building ? getBuildingDisplayName(building) : room.building;
  // Step-by-step directions to the room's door (the Route feature) and a 3D
  // floor plan of its building (the FloorPlan feature). Both exist for rooms
  // drawn in a floor plan: the route is worked out from it.
  const hasRoute = hasRoomRoute(room.code);
  const hasFloorPlan = roomHasFloorPlan(room.code, room.building);

  return (
    <div className={s.container}>
      <header className={s.header}>
        <div className={s.titleRow}>
          <div className={s.titleText}>
            <h2 className={s.title}>{room.code}</h2>
            <div className={s.badge}>
              <p>{buildingName}</p>
            </div>
          </div>
          <FavoriteButton item={{ category: "room", value: room.code }} />
        </div>
      </header>

      <Directions text={room.directions} />

      {(hasRoute || hasFloorPlan) && (
        <div className={s.mapLinks}>
          {hasRoute && <StartRouteButton roomCode={room.code} className={s.getDirectionsButton} />}
          {hasFloorPlan && <ViewFloorPlanButton roomCode={room.code} className={s.mapLink} />}
        </div>
      )}

      {/* The rest needs the building's data, so it only shows when the
          building is in src/data/buildings.json. */}
      {building && (
        <>
          <div className={s.buildingNote}>
            <h3 className={s.buildingNoteTitle}>How to get to {buildingName}</h3>
            <Directions text={building.directions} />
          </div>

          <div className={s.mapLinks}>
            <GetDirectionsButton
              destination={building.coords}
              className={s.getDirectionsButton}
            />
            <a
              className={s.mapLink}
              href={googleMapsUrl(building.coords)}
              target="_blank"
              rel="noreferrer"
            >
              Open in Google Maps
            </a>
          </div>
        </>
      )}

      <hr className={s.divider} />
      <ClassesSection roomCode={room.code} />
      <FlagWrongInfoButton item={{ category: "room", value: room.code }} />
    </div>
  );
}
