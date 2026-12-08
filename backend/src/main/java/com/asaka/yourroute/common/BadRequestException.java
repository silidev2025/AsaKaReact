package com.asaka.yourroute.common;

/** Thrown when a request makes sense in shape but not in content. Answered with 400. */
public class BadRequestException extends RuntimeException {

	public BadRequestException(String message) {
		super(message);
	}
}
