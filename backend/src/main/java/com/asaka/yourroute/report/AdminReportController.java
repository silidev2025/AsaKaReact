package com.asaka.yourroute.report;

import com.asaka.yourroute.common.AdminKeyCheck;
import com.asaka.yourroute.report.ReportDtos.ReportResponse;
import com.asaka.yourroute.report.ReportDtos.ReviewRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * For the YourRoute team: read every report and update its status. Each
 * request needs the X-Admin-Key header (yourroute.admin-key).
 *
 *   GET   /api/admin/reports?status=pending    all reports, newest first
 *                                              (status is optional)
 *   PATCH /api/admin/reports/{id}              { "status": "fixed",
 *                                                "reviewerNote": "Added, thanks!" }
 *
 * Example with curl:
 *   curl -H "X-Admin-Key: dev-admin-key" http://localhost:8080/api/admin/reports
 */
@RestController
@RequestMapping("/api/admin/reports")
public class AdminReportController {

	private final ReportService service;
	private final AdminKeyCheck adminKey;

	public AdminReportController(ReportService service, AdminKeyCheck adminKey) {
		this.service = service;
		this.adminKey = adminKey;
	}

	@GetMapping
	public List<ReportResponse> list(
			@RequestHeader(value = AdminKeyCheck.HEADER, required = false) String key,
			@RequestParam(required = false) String status) {
		adminKey.require(key);
		return service.list(status).stream().map(ReportResponse::from).toList();
	}

	@PatchMapping("/{id}")
	public ReportResponse review(
			@RequestHeader(value = AdminKeyCheck.HEADER, required = false) String key,
			@PathVariable long id,
			@Valid @RequestBody ReviewRequest request) {
		adminKey.require(key);
		return ReportResponse.from(service.review(id, request.status(), request.reviewerNote()));
	}
}
