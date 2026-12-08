package com.asaka.yourroute.favorite;

import com.asaka.yourroute.common.BadRequestException;
import com.asaka.yourroute.favorite.FavoriteDtos.FavoriteItem;
import com.asaka.yourroute.profile.Profile;
import com.asaka.yourroute.profile.ProfileService;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Reads and saves a profile's favorites.
 *
 * The app keeps its own copy and sends the whole list after each change, so
 * the server never has to merge two versions: the last list sent wins.
 */
@Service
public class FavoriteService {

	/** The most favorites one profile can keep (LIST_LIMITS.maxFavorites in the app). */
	public static final int MAX_FAVORITES = 200;

	private final ProfileService profiles;
	private final FavoriteRepository favorites;

	public FavoriteService(ProfileService profiles, FavoriteRepository favorites) {
		this.profiles = profiles;
		this.favorites = favorites;
	}

	/** The profile's favorites, in the app's order (newest first). */
	public List<FavoriteItem> list(String code) {
		Profile profile = profiles.get(code);
		List<FavoriteItem> items = new ArrayList<>();
		for (Favorite favorite : favorites.findByProfileOrderByPositionAsc(profile)) {
			items.add(new FavoriteItem(favorite.getCategory(), favorite.getValue()));
		}
		return items;
	}

	/** Deletes the saved list and saves this one in its place. */
	@Transactional
	public List<FavoriteItem> replace(String code, List<FavoriteItem> items) {
		if (items.size() > MAX_FAVORITES) {
			throw new BadRequestException("A profile can keep up to " + MAX_FAVORITES + " favorites.");
		}

		Profile profile = profiles.get(code);
		favorites.deleteByProfile(profile);
		for (int i = 0; i < items.size(); i++) {
			FavoriteItem item = items.get(i);
			// i is the item's place in the list, so it comes back in the same order.
			favorites.save(new Favorite(profile, item.category(), item.value().trim(), i));
		}
		return list(code);
	}
}
