package com.asaka.yourroute.schedule;

import com.asaka.yourroute.schedule.ScheduleDtos.ScheduleClass;
import com.asaka.yourroute.schedule.ScheduleDtos.ScheduleRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * A profile's imported class schedule.
 *
 *   GET /api/profiles/{code}/schedule    the saved classes, in order
 *   PUT /api/profiles/{code}/schedule    replace them (an empty list clears it)
 */
@RestController
@RequestMapping("/api/profiles/{code}/schedule")
public class ScheduleController {

	private final ScheduleService service;

	public ScheduleController(ScheduleService service) {
		this.service = service;
	}

	@GetMapping
	public List<ScheduleClass> list(@PathVariable String code) {
		return service.list(code);
	}

	@PutMapping
	public List<ScheduleClass> replace(@PathVariable String code, @Valid @RequestBody ScheduleRequest request) {
		return service.replace(code, request.classes());
	}
}
