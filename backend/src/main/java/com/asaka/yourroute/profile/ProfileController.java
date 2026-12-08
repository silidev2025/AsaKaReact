package com.asaka.yourroute.profile;

import com.asaka.yourroute.profile.ProfileDtos.ProfileRequest;
import com.asaka.yourroute.profile.ProfileDtos.ProfileResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * The profile endpoints, used by the SetUpProfile and Settings windows.
 *
 *   POST   /api/profiles           create one; the answer holds its new code
 *   GET    /api/profiles/{code}    read one (also how "use my code" works)
 *   PUT    /api/profiles/{code}    change name, student ID, program, year
 *   DELETE /api/profiles/{code}    delete it with its favorites and schedule
 *
 * @Valid runs the checks written on ProfileRequest before the method starts;
 * a failed check becomes a 400 answer (see ApiExceptionHandler).
 */
@RestController
@RequestMapping("/api/profiles")
public class ProfileController {

	private final ProfileService service;

	public ProfileController(ProfileService service) {
		this.service = service;
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public ProfileResponse create(@Valid @RequestBody ProfileRequest request) {
		return ProfileResponse.from(service.create(request));
	}

	@GetMapping("/{code}")
	public ProfileResponse get(@PathVariable String code) {
		return ProfileResponse.from(service.get(code));
	}

	@PutMapping("/{code}")
	public ProfileResponse update(@PathVariable String code, @Valid @RequestBody ProfileRequest request) {
		return ProfileResponse.from(service.update(code, request));
	}

	@DeleteMapping("/{code}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable String code) {
		service.delete(code);
	}
}
