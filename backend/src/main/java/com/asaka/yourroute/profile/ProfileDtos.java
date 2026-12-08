package com.asaka.yourroute.profile;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;

/**
 * The shapes of profile JSON going in and out. Keeping them apart from the
 * entity means the table can change without changing what the app sees.
 */
public final class ProfileDtos {

	private ProfileDtos() {
	}

	/** What the SetUpProfile window sends when creating or editing. */
	public record ProfileRequest(
			@NotBlank(message = "Please enter your name.")
			@Size(max = 80, message = "Keep the name under 80 characters.")
			String name,

			@Pattern(regexp = "^$|^[0-9][0-9-]{3,19}$", message = "Use digits and dashes, like 21-1234-567.")
			String studentId,

			@Size(max = 80, message = "Keep the program under 80 characters.")
			String program,

			@Min(value = 1, message = "Year level is 1 to 6.")
			@Max(value = 6, message = "Year level is 1 to 6.")
			Integer yearLevel) {
	}

	public record ProfileResponse(
			String code,
			String name,
			String studentId,
			String program,
			Integer yearLevel,
			Instant createdAt,
			Instant updatedAt) {

		static ProfileResponse from(Profile profile) {
			return new ProfileResponse(
					profile.getCode(),
					profile.getName(),
					profile.getStudentId(),
					profile.getProgram(),
					profile.getYearLevel(),
					profile.getCreatedAt(),
					profile.getUpdatedAt());
		}
	}
}
