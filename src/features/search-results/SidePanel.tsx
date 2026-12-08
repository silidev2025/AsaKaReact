// The side panel that shows the picked search result. On computers it is a
// tall card on the left under the search box; on phones it is a sheet along
// the bottom of the screen.
//
// Which panel appears depends on the kind of result (its "category"). The
// RESULT_PANELS table below lists them; a kind that isn't in the table yet
// simply shows no panel. Each feature that adds a kind of panel adds one
// line to the table (RoomDetails added "room").

import type { ComponentType } from "react";
import type { SearchCategory } from "../../lib/search";
import { useQueryStore } from "../../store/queryStore";
import LocationButton from "../get-directions/LocationButton";
import RoomDetails from "../room-details/RoomDetails";
import RouteCard from "../route/RouteCard";
import SettingsButton from "../settings/SettingsButton";
import BuildingResult from "./BuildingResult";
import s from "./SidePanel.module.css";

/**
 * The panel component for each kind of result. Each one gets the picked
 * name as its "value" prop.
 *
 * "Partial" means not every category needs an entry.
 */
const RESULT_PANELS: Partial<
  Record<SearchCategory, ComponentType<{ value: string }>>
> = {
  building: BuildingResult,
  room: RoomDetails,
};

export default function SidePanel() {
  const category = useQueryStore((state) => state.category);
  const value = useQueryStore((state) => state.value);

  const Panel = category ? RESULT_PANELS[category] : undefined;

  return (
    // The controls row holds the round buttons (Settings and "my location")
    // and, when a result is picked, the panel. See SidePanel.module.css for
    // how they are placed.
    <div className={s.controls}>
      <div className={s.roundButtons}>
        <SettingsButton />
        <LocationButton />
      </div>
      {Panel && (
        <section className={s.panel} aria-label="Search result">
          {/* While a step-by-step route runs, its card sits on top and
              doesn't scroll away with the details below it. */}
          <RouteCard />
          {/* A different "key" makes React build a fresh panel, so moving
              from one building to another starts back at page 1 instead
              of keeping the old building's page. */}
          <Panel key={`${category}:${value}`} value={value} />
        </section>
      )}
    </div>
  );
}
