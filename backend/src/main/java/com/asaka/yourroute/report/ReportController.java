package com.asaka.yourroute.report;

import com.asaka.yourroute.report.ReportDtos.ReportRequest;
import com.asaka.yourroute.report.ReportDtos.ReportResponse;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Reports from students.
 *
 *   POST /api/reports                      send one
 *   GET  /api/reports?clientIds=a,b,c      the reports with these client ids,
 *                                          to show their status
 *
 * There is deliberately no "list everything" here: client ids are long and
 * random, so a student can only look up reports their own phone sent. The
 * team uses the admin endpoints (AdminReportController) to see them all.
 */
@RestController
@RequestMapping("/api/reports")
public class ReportController {

	private final ReportService service;

	public ReportController(ReportService service) {
		this.service = service;
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public ReportResponse submit(@Valid @RequestBody ReportRequest request) {
		return ReportResponse.from(service.submit(request));
	}

	/** Spring splits "a,b,c" into a list by itself. */
	@GetMapping
	public List<ReportResponse> findByClientIds(@RequestParam List<String> clientIds) {
		return service.findByClientIds(clientIds).stream().map(ReportResponse::from).toList();
	}
}
