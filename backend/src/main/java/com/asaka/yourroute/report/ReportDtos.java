package com.asaka.yourroute.report;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;

/**
 * The shapes of report JSON going in and out.
 *
 * @Pattern only accepts text that matches the whole pattern, so
 * "wrong-info|missing-room" means exactly one of those two words.
 */
public final class ReportDtos {

	private ReportDtos() {
	}

	/** What the FlagWrongInfo and ReportMissingRoom windows send. */
	public record ReportRequest(
			@NotBlank
			@Pattern(regexp = "[A-Za-z0-9-]{8,36}", message = "must be 8 to 36 letters, digits or dashes")
			String clientId,

			@NotBlank
			@Pattern(regexp = "wrong-info|missing-room", message = "must be wrong-info or missing-room")
			String kind,

			@NotBlank(message = "Say which room or building this is about.")
			@Size(max = 120)
			String subject,

			/** "room" or "building". Left out, it counts as "room". */
			@Pattern(regexp = "room|building", message = "must be room or building")
			String subjectCategory,

			@Size(max = 120) String problem,
			@Size(max = 1000, message = "Keep the details under 1000 characters.") String details,
			@Size(max = 500, message = "Keep the suggestion under 500 characters.") String suggestion,
			@Size(max = 120) String buildingName,
			@Size(max = 20) String floor,
			@Size(max = 20) String profileCode) {
	}

	/** What an admin sends to move a report along. */
	public record ReviewRequest(
			@NotBlank
			@Pattern(regexp = "pending|reviewing|fixed|rejected",
					message = "must be pending, reviewing, fixed or rejected")
			String status,

			@Size(max = 500) String reviewerNote) {
	}

	public record ReportResponse(
			Long id,
			String clientId,
			String kind,
			String status,
			String subject,
			String subjectCategory,
			String problem,
			String details,
			String suggestion,
			String buildingName,
			String floor,
			String reporterName,
			String reviewerNote,
			Instant createdAt,
			Instant updatedAt) {

		static ReportResponse from(Report report) {
			return new ReportResponse(
					report.getId(),
					report.getClientId(),
					report.getKind(),
					report.getStatus(),
					report.getSubject(),
					report.getSubjectCategory(),
					report.getProblem(),
					report.getDetails(),
					report.getSuggestion(),
					report.getBuildingName(),
					report.getFloor(),
					report.getReporterName(),
					report.getReviewerNote(),
					report.getCreatedAt(),
					report.getUpdatedAt());
		}
	}
}
