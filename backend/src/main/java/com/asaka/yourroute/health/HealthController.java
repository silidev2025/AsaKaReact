package com.asaka.yourroute.health;

import java.time.Instant;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * GET /api/health answers when the server is up. The Settings window calls
 * it to show "Connected" or "Can't reach the server".
 */
@RestController
public class HealthController {

	public record Health(String status, Instant time) {
	}

	@GetMapping("/api/health")
	public Health health() {
		return new Health("UP", Instant.now());
	}
}
