// The side panel for a picked building: its name, a Get Directions button,
// then the rooms inside it.
//
// The rooms come from src/data/campus-rooms.json (each room says which
// building it's in).

import {
  findBuilding,
  getBuildingDisplayName,
  getRoomsInBuilding,
} from "../../lib/campus";
import FavoriteButton from "../favorites/FavoriteButton";
import GetDirectionsButton from "../get-directions/GetDirectionsButton";
import FlagWrongInfoButton from "../reports/FlagWrongInfoButton";
import RoomList from "./RoomList";
import s from "./BuildingResult.module.css";

type BuildingResultProps = {
  /** The building's name, as picked in the search. */
  value: string;
};

export default function BuildingResult({ value }: BuildingResultProps) {
  const building = findBuilding(value);
  const rooms = building ? getRoomsInBuilding(building) : [];
  // Saved and reported under its display name, so the star matches however
  // the building was picked (by short or full name).
  const item = building ? { category: "building" as const, value: getBuildingDisplayName(building) } : null;

  return (
    <div className={s.wrapper}>
      {building && item && (
        <header className={s.header}>
          <div className={s.titleRow}>
            <h2 className={s.title}>{item.value}</h2>
            <FavoriteButton item={item} />
          </div>
          <GetDirectionsButton
            destination={building.coords}
            className={s.getDirectionsButton}
          />
        </header>
      )}

      <RoomList
        title="Rooms in the building"
        rooms={rooms}
        emptyText="No rooms found for this building."
      />

      {item && <FlagWrongInfoButton item={item} />}
    </div>
  );
}
