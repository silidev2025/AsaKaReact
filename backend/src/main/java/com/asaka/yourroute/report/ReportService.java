package com.asaka.yourroute.report;

import com.asaka.yourroute.common.BadRequestException;
import com.asaka.yourroute.common.NotFoundException;
import com.asaka.yourroute.profile.Profile;
import com.asaka.yourroute.profile.ProfileRepository;
import com.asaka.yourroute.report.ReportDtos.ReportRequest;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReportService {

	/** The most reports one status check may ask about. */
	static final int MAX_LOOKUP = 100;

	private final ReportRepository reports;
	private final ProfileRepository profiles;

	public ReportService(ReportRepository reports, ProfileRepository profiles) {
		this.reports = reports;
		this.profiles = profiles;
	}

	/**
	 * Saves a report. If one with the same clientId is already saved (the app
	 * sent it twice; see the note on Report), gives that one back instead of
	 * saving a copy.
	 */
	@Transactional
	public Report submit(ReportRequest request) {
		Report existing = reports.findByClientId(request.clientId()).orElse(null);
		if (existing != null) return existing;

		// A wrong-info report also needs these two. @Valid can't check this,
		// because a missing-room report doesn't need them.
		if (request.kind().equals("wrong-info")) {
			if (isBlank(request.problem())) throw new BadRequestException("Choose what is wrong.");
			if (isBlank(request.details())) throw new BadRequestException("Describe what is wrong.");
		}

		Report report = new Report(request.clientId(), request.kind());
		report.setSubject(request.subject().trim());
		report.setSubjectCategory(isBlank(request.subjectCategory()) ? "room" : request.subjectCategory());
		report.setProblem(trimmed(request.problem()));
		report.setDetails(trimmed(request.details()));
		report.setSuggestion(trimmed(request.suggestion()));
		report.setBuildingName(trimmed(request.buildingName()));
		report.setFloor(trimmed(request.floor()));

		// If the student has a profile, note who sent it. A code that isn't
		// found (a profile deleted on another phone) still lets the report in.
		if (!isBlank(request.profileCode())) {
			Profile profile = profiles.findById(request.profileCode()).orElse(null);
			if (profile != null) report.setReporter(profile.getCode(), profile.getName());
		}

		return reports.save(report);
	}

	/** The reports with these client ids; ids the server doesn't know are skipped. */
	public List<Report> findByClientIds(List<String> clientIds) {
		if (clientIds.size() > MAX_LOOKUP) {
			throw new BadRequestException("Ask about at most " + MAX_LOOKUP + " reports at a time.");
		}
		return reports.findByClientIdIn(clientIds);
	}

	/** Every report, newest first, or only those with this status. */
	public List<Report> list(String status) {
		if (isBlank(status)) return reports.findAllByOrderByCreatedAtDesc();
		return reports.findByStatusOrderByCreatedAtDesc(status);
	}

	@Transactional
	public Report review(long id, String status, String reviewerNote) {
		Report report = reports.findById(id)
				.orElseThrow(() -> new NotFoundException("No report has the id " + id + "."));
		report.setStatus(status);
		report.setReviewerNote(trimmed(reviewerNote));
		return reports.save(report);
	}

	private static boolean isBlank(String text) {
		return text == null || text.isBlank();
	}

	/** The text without spaces around it, or null when there's nothing. */
	private static String trimmed(String text) {
		return isBlank(text) ? null : text.trim();
	}
}
