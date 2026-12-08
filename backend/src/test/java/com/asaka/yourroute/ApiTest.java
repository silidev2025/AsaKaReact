package com.asaka.yourroute;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.asaka.yourroute.favorite.FavoriteService;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Calls the API the way the React app does and checks the answers. MockMvc
 * runs requests through the real controllers without opening a network
 * port. The database is an empty in-memory one (src/test/resources).
 */
@SpringBootTest
@AutoConfigureMockMvc
class ApiTest {

	@Autowired
	MockMvc mvc;

	// ---------- Health ----------

	@Test
	void healthSaysUp() throws Exception {
		mvc.perform(get("/api/health"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("UP"));
	}

	// ---------- Profiles ----------

	@Test
	void profileCanBeCreatedReadUpdatedAndDeleted() throws Exception {
		String code = createProfile("Juan Dela Cruz");

		// Read it back, even with the code typed in lower case without the dash.
		mvc.perform(get("/api/profiles/" + code.toLowerCase().replace("-", "")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("Juan Dela Cruz"))
				.andExpect(jsonPath("$.program").value("BSIT"))
				.andExpect(jsonPath("$.yearLevel").value(3));

		mvc.perform(put("/api/profiles/" + code).contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"name":"Juan D. Cruz","studentId":"21-1234-567","program":"BSCS","yearLevel":4}
						"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("Juan D. Cruz"))
				.andExpect(jsonPath("$.studentId").value("21-1234-567"));

		// A favorite and a class, which are deleted with the profile.
		mvc.perform(put("/api/profiles/" + code + "/favorites").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"items":[{"category":"room","value":"GLE 201"}]}
						"""))
				.andExpect(status().isOk());
		mvc.perform(put("/api/profiles/" + code + "/schedule").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"classes":[{"courseCode":"CSIT 340"}]}
						"""))
				.andExpect(status().isOk());

		mvc.perform(delete("/api/profiles/" + code)).andExpect(status().isNoContent());
		mvc.perform(get("/api/profiles/" + code)).andExpect(status().isNotFound());
		mvc.perform(get("/api/profiles/" + code + "/favorites")).andExpect(status().isNotFound());
	}

	@Test
	void profileNeedsAName() throws Exception {
		mvc.perform(post("/api/profiles").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"name":"  ","yearLevel":9}
						"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.name").value("Please enter your name."))
				.andExpect(jsonPath("$.fields.yearLevel").value("Year level is 1 to 6."));
	}

	@Test
	void unknownProfileCodeIsNotFound() throws Exception {
		mvc.perform(get("/api/profiles/ZZZZ-ZZZZ"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.error").value("No profile has the code ZZZZ-ZZZZ."));
	}

	// ---------- Favorites ----------

	@Test
	void favoritesAreReplacedAsAWholeList() throws Exception {
		String code = createProfile("Ana");

		mvc.perform(get("/api/profiles/" + code + "/favorites"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(0)));

		mvc.perform(put("/api/profiles/" + code + "/favorites").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"items":[
						  {"category":"room","value":"GLE 201"},
						  {"category":"building","value":"Academic Building"}
						]}
						"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(2)))
				.andExpect(jsonPath("$[0].value").value("GLE 201"))
				.andExpect(jsonPath("$[1].category").value("building"));

		// The next list replaces the first one; nothing is added to it.
		mvc.perform(put("/api/profiles/" + code + "/favorites").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"items":[{"category":"room","value":"RTL 302"}]}
						"""))
				.andExpect(status().isOk());

		mvc.perform(get("/api/profiles/" + code + "/favorites"))
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].value").value("RTL 302"));
	}

	@Test
	void favoritesAreLimitedAndChecked() throws Exception {
		String code = createProfile("Ben");

		// One more than the limit: {"category":"room","value":"Room 0"}, ... "Room 200".
		StringBuilder items = new StringBuilder();
		for (int i = 0; i <= FavoriteService.MAX_FAVORITES; i++) {
			if (i > 0) items.append(",");
			items.append("{\"category\":\"room\",\"value\":\"Room ").append(i).append("\"}");
		}
		mvc.perform(put("/api/profiles/" + code + "/favorites").contentType(MediaType.APPLICATION_JSON)
				.content("{\"items\":[" + items + "]}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("A profile can keep up to 200 favorites."));

		mvc.perform(put("/api/profiles/" + code + "/favorites").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"items":[{"category":"college","value":"CCS"}]}
						"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields['items[0].category']").value("must be building or room"));
	}

	// ---------- Schedule ----------

	@Test
	void scheduleIsSavedAndCleared() throws Exception {
		String code = createProfile("Cara");

		mvc.perform(put("/api/profiles/" + code + "/schedule").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"classes":[
						  {"courseCode":"CSIT 340","courseTitle":"Industry Elective","section":"G6",
						   "type":"LEC","schedule":"TTh 01:00PM-02:30PM","roomCode":"GLE 201"},
						  {"courseCode":"CSIT 321","schedule":"F 08:00AM-11:00AM"}
						]}
						"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(2)))
				.andExpect(jsonPath("$[0].roomCode").value("GLE 201"))
				// A field that was left out comes back as null.
				.andExpect(jsonPath("$[1].roomCode").doesNotExist());

		mvc.perform(put("/api/profiles/" + code + "/schedule").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"classes":[]}
						"""))
				.andExpect(jsonPath("$", hasSize(0)));
	}

	// ---------- Reports ----------

	@Test
	void sendingTheSameReportTwiceSavesItOnce() throws Exception {
		String code = createProfile("Dino");
		String clientId = UUID.randomUUID().toString();
		String body = """
				{"clientId":"%s","kind":"wrong-info","subject":"GLE 201","subjectCategory":"room",
				 "problem":"The directions are wrong","details":"The stairs are on the right.",
				 "profileCode":"%s"}
				""".formatted(clientId, code);

		mvc.perform(post("/api/reports").contentType(MediaType.APPLICATION_JSON).content(body))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.status").value("pending"))
				.andExpect(jsonPath("$.kind").value("wrong-info"))
				.andExpect(jsonPath("$.reporterName").value("Dino"));

		// Sent again (say the first answer never reached the phone): the same
		// report comes back, and no copy is saved.
		mvc.perform(post("/api/reports").contentType(MediaType.APPLICATION_JSON).content(body))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.subject").value("GLE 201"));

		mvc.perform(get("/api/reports").param("clientIds", clientId + ",not-a-real-id"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].subject").value("GLE 201"));
	}

	@Test
	void wrongInfoNeedsAProblemAndDetails() throws Exception {
		mvc.perform(post("/api/reports").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"clientId":"%s","kind":"wrong-info","subject":"GLE 201"}
						""".formatted(UUID.randomUUID())))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.error").value("Choose what is wrong."));
	}

	@Test
	void missingRoomNeedsOnlyTheRoom() throws Exception {
		mvc.perform(post("/api/reports").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"clientId":"%s","kind":"missing-room","subject":"NGE 405",
						 "buildingName":"NGE","floor":"4th floor"}
						""".formatted(UUID.randomUUID())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.reporterName").doesNotExist());
	}

	@Test
	void unknownReportKindIsRejected() throws Exception {
		mvc.perform(post("/api/reports").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"clientId":"%s","kind":"complaint","subject":"GLE 201"}
						""".formatted(UUID.randomUUID())))
				.andExpect(status().isBadRequest());
	}

	@Test
	void adminCanReviewWithTheRightKeyOnly() throws Exception {
		String clientId = UUID.randomUUID().toString();
		String created = mvc.perform(post("/api/reports").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"clientId":"%s","kind":"missing-room","subject":"RTL 405"}
						""".formatted(clientId)))
				.andReturn().getResponse().getContentAsString();
		long id = Long.parseLong(firstMatch(created, "\"id\":(\\d+)"));

		mvc.perform(get("/api/admin/reports")).andExpect(status().isUnauthorized());
		mvc.perform(get("/api/admin/reports").header("X-Admin-Key", "wrong"))
				.andExpect(status().isUnauthorized());

		mvc.perform(patch("/api/admin/reports/" + id).header("X-Admin-Key", "test-admin-key")
				.contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"status":"fixed","reviewerNote":"Added, thank you!"}
						"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("fixed"));

		// The student's phone sees the new status.
		mvc.perform(get("/api/reports").param("clientIds", clientId))
				.andExpect(jsonPath("$[0].status").value("fixed"))
				.andExpect(jsonPath("$[0].reviewerNote").value("Added, thank you!"));

		// Only this test marks a report fixed, so it's the only one listed.
		mvc.perform(get("/api/admin/reports").header("X-Admin-Key", "test-admin-key").param("status", "fixed"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].subject").value("RTL 405"));

		// A status that doesn't exist is refused.
		mvc.perform(patch("/api/admin/reports/" + id).header("X-Admin-Key", "test-admin-key")
				.contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"status":"done"}
						"""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.status").value("must be pending, reviewing, fixed or rejected"));
	}

	@Test
	void deletingAProfileKeepsItsReportsButForgetsTheReporter() throws Exception {
		String code = createProfile("Eli");
		String clientId = UUID.randomUUID().toString();
		mvc.perform(post("/api/reports").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"clientId":"%s","kind":"missing-room","subject":"SAL 101","profileCode":"%s"}
						""".formatted(clientId, code)))
				.andExpect(jsonPath("$.reporterName").value("Eli"));

		mvc.perform(delete("/api/profiles/" + code)).andExpect(status().isNoContent());

		mvc.perform(get("/api/reports").param("clientIds", clientId))
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].reporterName").doesNotExist());
	}

	// ---------- Helpers ----------

	/** Creates a profile and gives back its code. */
	private String createProfile(String name) throws Exception {
		String json = mvc.perform(post("/api/profiles").contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"name":"%s","program":"BSIT","yearLevel":3}
						""".formatted(name)))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.code").value(matchesPattern("[0-9A-Z]{4}-[0-9A-Z]{4}")))
				.andReturn().getResponse().getContentAsString();
		return firstMatch(json, "\"code\":\"([^\"]+)\"");
	}

	private static String firstMatch(String text, String regex) {
		Matcher matcher = Pattern.compile(regex).matcher(text);
		if (!matcher.find()) throw new AssertionError("No " + regex + " in " + text);
		return matcher.group(1);
	}
}
