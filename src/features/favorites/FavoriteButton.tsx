// The star beside a room's or building's name in the side panel. Tap it to
// keep the place in Favorites; tap again to take it out.
//
// aria-pressed tells screen readers this is an on/off button and whether
// it's on, so they read "Add to favorites, toggle button, pressed".

import { Star } from "lucide-react";
import { cx } from "../../lib/cx";
import { showToast } from "../../store/toastStore";
import { useFavoritesStore, useIsFavorite, type FavoriteItem } from "../../store/favoritesStore";
import s from "./Favorites.module.css";

type FavoriteButtonProps = {
  item: FavoriteItem;
};

export default function FavoriteButton({ item }: FavoriteButtonProps) {
  const isFavorite = useIsFavorite(item);

  function handleClick() {
    useFavoritesStore.getState().toggleFavorite(item);
    showToast(isFavorite ? `Removed ${item.value} from favorites.` : `Added ${item.value} to favorites.`, "success");
  }

  return (
    <button
      type="button"
      className={cx(s.starButton, isFavorite && s.starred)}
      aria-pressed={isFavorite}
      aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
      title={isFavorite ? "Remove from favorites" : "Add to favorites"}
      onClick={handleClick}
    >
      {/* fill: a filled star when starred, an outline when not. */}
      <Star size={20} fill={isFavorite ? "currentColor" : "none"} aria-hidden />
    </button>
  );
}
