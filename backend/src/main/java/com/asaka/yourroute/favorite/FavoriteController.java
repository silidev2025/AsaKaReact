package com.asaka.yourroute.favorite;

import com.asaka.yourroute.favorite.FavoriteDtos.FavoriteItem;
import com.asaka.yourroute.favorite.FavoriteDtos.FavoritesRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * A profile's favorites, used by the Favorites feature.
 *
 *   GET /api/profiles/{code}/favorites    the saved list, newest first
 *   PUT /api/profiles/{code}/favorites    replace the whole list
 */
@RestController
@RequestMapping("/api/profiles/{code}/favorites")
public class FavoriteController {

	private final FavoriteService service;

	public FavoriteController(FavoriteService service) {
		this.service = service;
	}

	@GetMapping
	public List<FavoriteItem> list(@PathVariable String code) {
		return service.list(code);
	}

	@PutMapping
	public List<FavoriteItem> replace(@PathVariable String code, @Valid @RequestBody FavoritesRequest request) {
		return service.replace(code, request.items());
	}
}
