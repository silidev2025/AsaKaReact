package com.asaka.yourroute.common;

/** Thrown when something asked for by id or code doesn't exist. Answered with 404. */
public class NotFoundException extends RuntimeException {

	public NotFoundException(String message) {
		super(message);
	}
}
