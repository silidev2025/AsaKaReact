package com.asaka.yourroute.common;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Guards the admin endpoints. A request is allowed when its X-Admin-Key
 * header matches yourroute.admin-key. With no key set, admin is switched off.
 */
@Component
public class AdminKeyCheck {

	public static final String HEADER = "X-Admin-Key";

	private final String adminKey;

	/** @Value reads the key from application.properties ("" when it isn't there). */
	public AdminKeyCheck(@Value("${yourroute.admin-key:}") String adminKey) {
		this.adminKey = adminKey;
	}

	public void require(String givenKey) {
		if (adminKey.isBlank()) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin endpoints are turned off.");
		}
		if (givenKey == null || !sameText(givenKey, adminKey)) {
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Wrong or missing admin key.");
		}
	}

	/**
	 * Like equals, but always takes the same time, so timing the answer
	 * gives away nothing about how much of a guessed key was right.
	 */
	private static boolean sameText(String a, String b) {
		return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
	}
}
