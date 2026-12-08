package com.asaka.yourroute;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Starts the YourRoute backend.
 *
 * Each feature has its own package, the same way the React app has one folder
 * per feature in src/features/:
 *
 *   profile ....... the student's profile and its short code (SetUpProfile)
 *   favorite ...... saved buildings and rooms (Favorites)
 *   schedule ...... the classes a student imported (ImportSchedule)
 *   report ........ wrong-info and missing-room reports (FlagWrongInfo,
 *                   ReportMissingRoom, SavedReports)
 *   health ........ "is the server up?" for the Settings window
 *   common ........ error answers, the admin key check and CORS
 *
 * profile, favorite, schedule and report each have the same parts:
 *
 *   Controller .... the URLs; reads the request and calls the service
 *   Service ....... the rules; calls the repository
 *   Repository .... reads and writes the table
 *   the entity .... one row of the table (Profile, Favorite, ...)
 *   Dtos .......... the JSON that comes in and goes out
 */
@SpringBootApplication
public class YourRouteApplication {

	public static void main(String[] args) {
		SpringApplication.run(YourRouteApplication.class, args);
	}
}
