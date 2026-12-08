package com.asaka.yourroute.favorite;

import com.asaka.yourroute.profile.Profile;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Spring writes the queries from the method names:
 *   findByProfileOrderByPositionAsc ... "WHERE profile = ? ORDER BY position"
 *   deleteByProfile ................... "DELETE ... WHERE profile = ?"
 */
public interface FavoriteRepository extends JpaRepository<Favorite, Long> {

	List<Favorite> findByProfileOrderByPositionAsc(Profile profile);

	void deleteByProfile(Profile profile);
}
