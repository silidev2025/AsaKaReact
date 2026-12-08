// The buildings and rooms the user starred (the Favorites feature).
//
// Saved on this device right away, so starring works offline. When the user
// has a profile, the list also goes to the server:
//   1. every change sets "unsynced" to true
//   2. src/hooks/useServerSync.ts sees that and sends the list
//   3. src/lib/serverSync.ts sets "unsynced" back to false once it's sent
//
//   useFavoritesStore.getState().toggleFavorite({ category: "room", value: "GLE 201" })

import { create } from "zustand";
import { LIST_LIMITS } from "../config/lists";
import { STORAGE_KEYS } from "../config/storageKeys";
import { isKnownSearchItem, isSameSearchItem, type SearchItem } from "../lib/search";
import { readStorage, readStoredJson, writeStorage, writeStoredJson } from "../lib/storage";
import { showToast } from "./toastStore";

/** Only buildings and rooms can be starred (the server checks this too). */
export type FavoriteItem = SearchItem & { category: "building" | "room" };

/**
 * Keeps the buildings and rooms that are still in the app's data, without
 * repeats. Used on the saved list and on the server's copy.
 */
export function cleanFavorites(items: FavoriteItem[]): FavoriteItem[] {
  const clean: FavoriteItem[] = [];
  for (const item of items) {
    const isBuildingOrRoom = item.category === "building" || item.category === "room";
    if (!isBuildingOrRoom || !isKnownSearchItem(item)) continue;
    if (clean.some((kept) => isSameSearchItem(kept, item))) continue;
    clean.push({ category: item.category, value: item.value });
  }
  return clean;
}

type FavoritesState = {
  /** Newest first. */
  items: FavoriteItem[];
  /** True while the server hasn't got the latest list. */
  unsynced: boolean;

  /** Stars the item, or unstars it if it's already starred. */
  toggleFavorite: (item: FavoriteItem) => void;
  removeFavorite: (item: FavoriteItem) => void;
  /** Saves a changed list on this device, to be sent to the server. */
  saveChange: (items: FavoriteItem[]) => void;
  /** Replaces the list with the server's copy. */
  setFromServer: (items: FavoriteItem[]) => void;
  setUnsynced: (unsynced: boolean) => void;
};

/** The list saved on this device, or an empty list. */
const savedItems = (readStoredJson(STORAGE_KEYS.favorites) as FavoriteItem[] | null) ?? [];

export const useFavoritesStore = create<FavoritesState>()((set, get) => ({
  items: cleanFavorites(savedItems),
  unsynced: readStorage(STORAGE_KEYS.favoritesUnsynced) === "true",

  toggleFavorite: (item) => {
    const { items } = get();
    if (items.some((old) => isSameSearchItem(old, item))) {
      get().removeFavorite(item);
    } else if (items.length >= LIST_LIMITS.maxFavorites) {
      showToast(`You can keep up to ${LIST_LIMITS.maxFavorites} favorites.`, "error");
    } else {
      get().saveChange([{ category: item.category, value: item.value }, ...items]);
    }
  },

  removeFavorite: (item) => {
    get().saveChange(get().items.filter((old) => !isSameSearchItem(old, item)));
  },

  saveChange: (items) => {
    writeStoredJson(STORAGE_KEYS.favorites, items);
    set({ items });
    get().setUnsynced(true);
  },

  setFromServer: (items) => {
    writeStoredJson(STORAGE_KEYS.favorites, items);
    set({ items });
    get().setUnsynced(false);
  },

  setUnsynced: (unsynced) => {
    writeStorage(STORAGE_KEYS.favoritesUnsynced, String(unsynced));
    set({ unsynced });
  },
}));

/** True if the item is starred. Use inside a component: useIsFavorite(item). */
export function useIsFavorite(item: SearchItem) {
  return useFavoritesStore((state) => state.items.some((old) => isSameSearchItem(old, item)));
}
