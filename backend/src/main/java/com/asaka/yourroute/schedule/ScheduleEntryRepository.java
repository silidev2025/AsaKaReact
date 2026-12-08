package com.asaka.yourroute.schedule;

import com.asaka.yourroute.profile.Profile;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/** Spring writes the queries from the method names (see FavoriteRepository). */
public interface ScheduleEntryRepository extends JpaRepository<ScheduleEntry, Long> {

	List<ScheduleEntry> findByProfileOrderByPositionAsc(Profile profile);

	void deleteByProfile(Profile profile);
}
