package com.asaka.yourroute.common;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

/**
 * Turns errors into small JSON answers the React app can show:
 *
 *   { "error": "No profile has the code ABCD-EFGH." }
 *   { "error": "Some fields need fixing.", "fields": { "name": "Please enter your name." } }
 *
 * Without this, Spring would answer with its own longer error format.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

	@ExceptionHandler(NotFoundException.class)
	public ResponseEntity<Map<String, Object>> notFound(NotFoundException exception) {
		return answer(HttpStatus.NOT_FOUND, exception.getMessage(), null);
	}

	@ExceptionHandler(BadRequestException.class)
	public ResponseEntity<Map<String, Object>> badRequest(BadRequestException exception) {
		return answer(HttpStatus.BAD_REQUEST, exception.getMessage(), null);
	}

	/** A request body that failed its @NotBlank, @Size and other checks. */
	@ExceptionHandler(MethodArgumentNotValidException.class)
	public ResponseEntity<Map<String, Object>> invalid(MethodArgumentNotValidException exception) {
		// One message per field (the first one, if a field broke two rules).
		Map<String, String> fields = new LinkedHashMap<>();
		for (FieldError error : exception.getBindingResult().getFieldErrors()) {
			fields.putIfAbsent(error.getField(), error.getDefaultMessage());
		}
		return answer(HttpStatus.BAD_REQUEST, "Some fields need fixing.", fields);
	}

	/** A body that isn't JSON, or has a value of the wrong kind. */
	@ExceptionHandler(HttpMessageNotReadableException.class)
	public ResponseEntity<Map<String, Object>> unreadable(HttpMessageNotReadableException exception) {
		return answer(HttpStatus.BAD_REQUEST, "The request body could not be read.", null);
	}

	/** Errors thrown with their own status, like the admin key check's 401. */
	@ExceptionHandler(ResponseStatusException.class)
	public ResponseEntity<Map<String, Object>> status(ResponseStatusException exception) {
		return answer(exception.getStatusCode(), exception.getReason(), null);
	}

	private static ResponseEntity<Map<String, Object>> answer(
			HttpStatusCode status, String message, Map<String, String> fields) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("error", message);
		if (fields != null) body.put("fields", fields);
		return ResponseEntity.status(status).body(body);
	}
}
