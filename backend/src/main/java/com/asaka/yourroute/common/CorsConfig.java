package com.asaka.yourroute.common;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Lets the React app call the API from another site.
 *
 * Browsers block a page from reading answers from a different site unless
 * that site says it is allowed (CORS). During development the Vite server
 * forwards /api for the app, so this only matters once the two are hosted
 * apart. The allowed sites are yourroute.cors.allowed-origins.
 */
@Configuration
public class CorsConfig implements WebMvcConfigurer {

	private final String[] allowedOrigins;

	/** @Value splits the comma-separated list in application.properties into an array. */
	public CorsConfig(@Value("${yourroute.cors.allowed-origins:http://localhost:5173}") String[] allowedOrigins) {
		this.allowedOrigins = allowedOrigins;
	}

	@Override
	public void addCorsMappings(CorsRegistry registry) {
		registry.addMapping("/api/**")
				.allowedOrigins(allowedOrigins)
				.allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE")
				.allowedHeaders("Content-Type", AdminKeyCheck.HEADER);
	}
}
