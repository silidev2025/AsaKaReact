package com.asaka.yourroute.profile;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class ProfileCodesTest {

	@Test
	void generatedCodesHaveTheStandardForm() {
		for (int i = 0; i < 200; i++) {
			String code = ProfileCodes.generate();
			assertTrue(code.matches("[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}"), code);
			assertEquals(code, ProfileCodes.normalize(code));
		}
	}

	@Test
	void typedCodesAreReadForgivingly() {
		assertEquals("K7Q2-M9XD", ProfileCodes.normalize("k7q2 m9xd"));
		assertEquals("K7Q2-M9XD", ProfileCodes.normalize("K7Q2M9XD"));
		// O is read as zero, I and L as one.
		assertEquals("10Q2-M9XD", ProfileCodes.normalize("IOQ2-M9XD"));
		assertEquals("1000-0000", ProfileCodes.normalize("LOOO-OOOO"));
	}

	@Test
	void anythingElseIsNotACode() {
		assertNull(ProfileCodes.normalize(null));
		assertNull(ProfileCodes.normalize(""));
		assertNull(ProfileCodes.normalize("K7Q2-M9X")); // too short
		assertNull(ProfileCodes.normalize("K7Q2-M9XU")); // U is not used
	}
}
