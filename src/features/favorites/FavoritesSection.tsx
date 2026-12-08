// "Favorites" at the top of the search dropdown, when the search box is
// empty: the first few starred places, and "See all" when there are more.
// Shows nothing until something is starred. Used by Suggestions.tsx.

import { LIST_LIMITS } from "../../config/lists";
import { useFavoritesStore } from "../../store/favoritesStore";
import { useModalStore } from "../../store/modalStore";
import { useQueryStore } from "../../store/queryStore";
import SuggestionItem from "../search/SuggestionItem";
import searchStyles from "../search/Search.module.css";
import s from "./Favorites.module.css";

export default function FavoritesSection() {
  const items = useFavoritesStore((state) => state.items);
  const selectResult = useQueryStore((state) => state.selectResult);
  const openModal = useModalStore((state) => state.openModal);

  if (items.length === 0) return null;
  const shown = items.slice(0, LIST_LIMITS.favoritesInDropdown);

  return (
    <div className={s.section}>
      <div className={s.sectionHeader}>
        <h2 className={searchStyles.heading}>Favorites</h2>
        {items.length > shown.length && (
          <button type="button" className={s.seeAll} onClick={() => openModal("favorites")}>
            See all {items.length}
          </button>
        )}
      </div>
      {shown.map((item) => (
        <SuggestionItem key={`${item.category}:${item.value}`} item={item} typedText="" onSelect={selectResult} />
      ))}
    </div>
  );
}
