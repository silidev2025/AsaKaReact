// The Favorites window: every starred building and room. Tap one to see it
// on the map; tap its star to take it out. Opened from the search dropdown
// ("See all") and from Settings.

import { DoorClosed, Star, University } from "lucide-react";
import w from "../../components/Window.module.css";
import { findRoom } from "../../lib/campus";
import { cx } from "../../lib/cx";
import { countLabel } from "../../lib/format";
import { useFavoritesStore, type FavoriteItem } from "../../store/favoritesStore";
import { useModalStore } from "../../store/modalStore";
import { useProfileStore } from "../../store/profileStore";
import { useQueryStore } from "../../store/queryStore";
import s from "./Favorites.module.css";

/** "Room in GLE" or "Building". */
function describe(item: FavoriteItem) {
  if (item.category === "building") return "Building";
  const room = findRoom(item.value);
  return room ? `Room in ${room.building}` : "Room";
}

export default function FavoritesWindow() {
  const items = useFavoritesStore((state) => state.items);
  const unsynced = useFavoritesStore((state) => state.unsynced);
  const hasProfile = useProfileStore((state) => state.profile !== null);
  const openModal = useModalStore((state) => state.openModal);
  const closeModal = useModalStore((state) => state.closeModal);
  const selectResult = useQueryStore((state) => state.selectResult);

  function handleOpen(item: FavoriteItem) {
    selectResult(item);
    closeModal();
  }

  return (
    <div className={w.window}>
      <header className={w.header}>
        <h2 className={w.title}>Favorites</h2>
        <p className={w.subtitle}>
          {items.length === 0 ? "Nothing starred yet." : `${countLabel(items.length, "place")}. Tap one to see it on the map.`}
        </p>
      </header>

      {items.length === 0 ? (
        <p className={w.note}>
          Tap the <Star size={14} className={s.inlineStar} aria-label="star" /> beside a building or room name to
          keep it here.
        </p>
      ) : (
        <ul className={w.list}>
          {items.map((item) => {
            const Icon = item.category === "building" ? University : DoorClosed;
            return (
              <li key={`${item.category}:${item.value}`} className={w.row}>
                <button type="button" className={w.rowMain} onClick={() => handleOpen(item)}>
                  <Icon size={20} className={w.rowIcon} aria-hidden />
                  <span className={w.rowText}>
                    <span className={w.rowTitle}>{item.value}</span>
                    <span className={w.rowDetail}>{describe(item)}</span>
                  </span>
                </button>
                <button
                  type="button"
                  className={cx(s.starButton, s.starred)}
                  aria-label={`Remove ${item.value} from favorites`}
                  title="Remove from favorites"
                  onClick={() => useFavoritesStore.getState().removeFavorite(item)}
                >
                  <Star size={20} fill="currentColor" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Where the list is kept, so nobody is surprised on another device. */}
      {hasProfile ? (
        unsynced && <p className={w.note}>Saved on this device. It goes to your profile when you're online.</p>
      ) : (
        <p className={w.notice}>
          Favorites are saved on this device only.{" "}
          <button type="button" className={w.textButton} onClick={() => openModal("setUpProfile")}>
            Set up a profile
          </button>{" "}
          to have them on your other devices too.
        </p>
      )}
    </div>
  );
}
