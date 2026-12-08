package com.asaka.yourroute.schedule;

import com.asaka.yourroute.common.BadRequestException;
import com.asaka.yourroute.profile.Profile;
import com.asaka.yourroute.profile.ProfileService;
import com.asaka.yourroute.schedule.ScheduleDtos.ScheduleClass;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Reads and saves a profile's class schedule. Like favorites, the app sends
 * the whole schedule each time, and the last one sent wins.
 */
@Service
public class ScheduleService {

	/** The most classes one schedule can hold (LIST_LIMITS.maxScheduleClasses in the app). */
	public static final int MAX_CLASSES = 40;

	private final ProfileService profiles;
	private final ScheduleEntryRepository entries;

	public ScheduleService(ProfileService profiles, ScheduleEntryRepository entries) {
		this.profiles = profiles;
		this.entries = entries;
	}

	/** The profile's classes, in the order they were imported. */
	public List<ScheduleClass> list(String code) {
		Profile profile = profiles.get(code);
		List<ScheduleClass> classes = new ArrayList<>();
		for (ScheduleEntry entry : entries.findByProfileOrderByPositionAsc(profile)) {
			classes.add(entry.toScheduleClass());
		}
		return classes;
	}

	/** Deletes the saved schedule and saves this one in its place. */
	@Transactional
	public List<ScheduleClass> replace(String code, List<ScheduleClass> classes) {
		if (classes.size() > MAX_CLASSES) {
			throw new BadRequestException("A schedule can hold up to " + MAX_CLASSES + " classes.");
		}

		Profile profile = profiles.get(code);
		entries.deleteByProfile(profile);
		for (int i = 0; i < classes.size(); i++) {
			// i is the class's place in the list, so it comes back in the same order.
			entries.save(new ScheduleEntry(profile, classes.get(i), i));
		}
		return list(code);
	}
}
