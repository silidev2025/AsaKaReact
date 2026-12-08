package com.asaka.yourroute.profile;

import java.security.SecureRandom;
import java.util.Locale;

/**
 * Makes and reads profile codes like "K7Q2-M9XD".
 *
 * The letters come from Crockford's Base32, which leaves out I, L, O and U so
 * a code read aloud or copied by hand is hard to get wrong. When reading a
 * typed code, the look-alikes are fixed: O becomes 0, I and L become 1.
 *
 * Eight characters from 32 give about a trillion codes, so guessing someone
 * else's is not practical. The code works like a password: anyone holding
 * it can open that profile.
 */
public final class ProfileCodes {

	public static final int LENGTH = 9; // 8 characters and the dash

	private static final String ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
	private static final SecureRandom RANDOM = new SecureRandom();

	private ProfileCodes() {
	}

	/** A new random code, like "K7Q2-M9XD". */
	public static String generate() {
		StringBuilder code = new StringBuilder(LENGTH);
		for (int i = 0; i < 8; i++) {
			if (i == 4) code.append('-');
			code.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
		}
		return code.toString();
	}

	/**
	 * A typed code in its standard form, or null if it can't be one.
	 * "k7q2 m9xd", "K7Q2M9XD" and "k7q2-m9xd" all give "K7Q2-M9XD".
	 */
	public static String normalize(String typed) {
		if (typed == null) return null;
		String letters = typed.toUpperCase(Locale.ROOT)
				.replaceAll("[\\s-]", "")
				.replace('O', '0')
				.replace('I', '1')
				.replace('L', '1');
		if (letters.length() != 8) return null;
		for (char character : letters.toCharArray()) {
			if (ALPHABET.indexOf(character) < 0) return null;
		}
		return letters.substring(0, 4) + "-" + letters.substring(4);
	}
}
