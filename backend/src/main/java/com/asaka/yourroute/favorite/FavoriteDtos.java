package com.asaka.yourroute.favorite;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

/** The shapes of favorites JSON going in and out. */
public final class FavoriteDtos {

	private FavoriteDtos() {
	}

	/** One favorite, the same shape as FavoriteItem in src/store/favoritesStore.ts. */
	public record FavoriteItem(
			@NotNull
			@Pattern(regexp = "building|room", message = "must be building or room")
			String category,

			/** The building's name or the room's code, like "GLE 201". */
			@NotBlank @Size(max = 120)
			String value) {
	}

	/** What the app sends: the whole list. The @Valid inside List<...> checks every item too. */
	public record FavoritesRequest(@NotNull List<@Valid FavoriteItem> items) {
	}
}
