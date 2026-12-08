package com.asaka.yourroute.schedule;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** The shapes of schedule JSON going in and out. */
public final class ScheduleDtos {

	private ScheduleDtos() {
	}

	/**
	 * One class, the same shape the React app uses (ImportedClass in
	 * src/lib/scheduleImport.ts). Only the course code is required; a field
	 * that was left out comes back as null, which the app reads as "".
	 */
	public record ScheduleClass(
			@NotBlank @Size(max = 20) String courseCode,
			@Size(max = 120) String courseTitle,
			@Size(max = 20) String section,
			@Size(max = 10) String type,
			@Size(max = 200) String schedule,
			@Size(max = 40) String roomCode) {
	}

	/**
	 * What the app sends: the whole schedule. An empty list clears it. The
	 * @Valid inside List<...> checks every class too.
	 */
	public record ScheduleRequest(@NotNull List<@Valid ScheduleClass> classes) {
	}
}
