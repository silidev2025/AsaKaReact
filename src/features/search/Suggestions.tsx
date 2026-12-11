// The dropdown under the search box. What it shows depends on the text:
//
//   box empty, has recent searches ....... "Recent searches"
//   box empty, no recent searches ........ nothing (the dropdown stays shut)
//   text typed, something matches ........ the matching buildings and rooms
//   text typed, nothing matches .......... "No CIT-U match found for ...",
//                                          with "Report a missing room"
//
// The dropdown only shows after the user taps the search box, and hides once
// a result is picked (see Search.module.css).

import ReportMissingRoomButton from "../reports/ReportMissingRoomButton";
import { CAMPUS } from "../../lib/campus";
import {
  getSuggestions,
  isKnownSearchItem,
  type SearchItem,
} from "../../lib/search";
import { useQueryStore } from "../../store/queryStore";
import SuggestionItem from "./SuggestionItem";
import s from "./Search.module.css";

/** A key that is the same for the same item on every render. */
function itemKey(item: SearchItem) {
  return `${item.category}:${item.value}`;
}

export default function Suggestions() {
  const inputValue = useQueryStore((state) => state.inputValue);
  const recentSearches = useQueryStore((state) => state.recentSearches);
  const selectResult = useQueryStore((state) => state.selectResult);

  // These are worked out fresh on every render from the store's values.
  // There's no need to keep them in useState: they can always be
  // recalculated, and storing them would risk them going out of date.
  const isEmpty = inputValue === "";
  const suggestions = getSuggestions(inputValue);
  const knownRecentSearches = recentSearches.filter(isKnownSearchItem);

  // A small helper that draws a list of items, used for all three lists.
  function renderItems(items: SearchItem[]) {
    return items.map((item) => (
      <SuggestionItem
        key={itemKey(item)}
        item={item}
        typedText={inputValue}
        onSelect={selectResult}
      />
    ));
  }

  // An early "return" picks what to show inside the dropdown.
  function renderContent() {
    if (isEmpty) {
      return (
        <>
          <h2 className={s.heading}>Recent searches</h2>
          {renderItems(knownRecentSearches)}
        </>
      );
    }
    if (suggestions.length > 0) {
      return renderItems(suggestions);
    }
    return (
      <p className={s.noMatch}>
        No {CAMPUS.shortName} match found for <strong>{inputValue}</strong>. Is it a room we don't have?{" "}
        <ReportMissingRoomButton roomCode={inputValue} />
      </p>
    );
  }

  // An empty box with no recent searches has nothing to show, so no
  // dropdown at all (rather than an empty white box).
  if (isEmpty && knownRecentSearches.length === 0) return null;

  return (
    // preventDefault on mousedown keeps the focus in the search box while a
    // row is tapped. Without it, some browsers (Safari) take the focus away
    // first, the dropdown hides, and the tap lands on nothing.
    <div className={s.suggestions} onMouseDown={(event) => event.preventDefault()}>
      {renderContent()}
    </div>
  );
}
