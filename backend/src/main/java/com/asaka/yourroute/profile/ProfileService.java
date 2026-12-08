package com.asaka.yourroute.profile;

import com.asaka.yourroute.common.NotFoundException;
import com.asaka.yourroute.favorite.FavoriteRepository;
import com.asaka.yourroute.profile.ProfileDtos.ProfileRequest;
import com.asaka.yourroute.report.ReportRepository;
import com.asaka.yourroute.schedule.ScheduleEntryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * What can be done with profiles. Controllers stay thin and call this.
 *
 * @Transactional is on the methods that change data. It makes each one
 * all-or-nothing: if anything fails half way, none of its changes are kept.
 */
@Service
public class ProfileService {

	private final ProfileRepository profiles;
	private final FavoriteRepository favorites;
	private final ScheduleEntryRepository scheduleEntries;
	private final ReportRepository reports;

	public ProfileService(
			ProfileRepository profiles,
			FavoriteRepository favorites,
			ScheduleEntryRepository scheduleEntries,
			ReportRepository reports) {
		this.profiles = profiles;
		this.favorites = favorites;
		this.scheduleEntries = scheduleEntries;
		this.reports = reports;
	}

	@Transactional
	public Profile create(ProfileRequest request) {
		// A clash is very unlikely (one in a trillion), but checking is cheap.
		String code;
		do {
			code = ProfileCodes.generate();
		} while (profiles.existsById(code));

		Profile profile = new Profile(code);
		apply(profile, request);
		return profiles.save(profile);
	}

	/** The profile with this code, typed in any form. Throws 404 if none. */
	public Profile get(String typedCode) {
		String code = ProfileCodes.normalize(typedCode);
		if (code == null) throw notFound(typedCode);
		return profiles.findById(code).orElseThrow(() -> notFound(typedCode));
	}

	@Transactional
	public Profile update(String code, ProfileRequest request) {
		Profile profile = get(code);
		apply(profile, request);
		return profiles.save(profile);
	}

	/**
	 * Deletes the profile with its favorites and schedule. Reports stay, since
	 * the team may still be working on them, but no longer say who sent them.
	 */
	@Transactional
	public void delete(String code) {
		Profile profile = get(code);
		favorites.deleteByProfile(profile);
		scheduleEntries.deleteByProfile(profile);
		reports.forgetReporter(profile.getCode());
		profiles.delete(profile);
	}

	private static void apply(Profile profile, ProfileRequest request) {
		profile.setName(request.name().trim());
		profile.setStudentId(blankToNull(request.studentId()));
		profile.setProgram(blankToNull(request.program()));
		profile.setYearLevel(request.yearLevel());
	}

	private static String blankToNull(String text) {
		return text == null || text.isBlank() ? null : text.trim();
	}

	private static NotFoundException notFound(String code) {
		return new NotFoundException("No profile has the code " + code + ".");
	}
}
