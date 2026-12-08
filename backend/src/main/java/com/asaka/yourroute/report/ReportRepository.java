package com.asaka.yourroute.report;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/**
 * Spring writes the queries from the method names, like
 * findByStatusOrderByCreatedAtDesc: "WHERE status = ? ORDER BY created_at DESC".
 */
public interface ReportRepository extends JpaRepository<Report, Long> {

	Optional<Report> findByClientId(String clientId);

	List<Report> findByClientIdIn(List<String> clientIds);

	List<Report> findAllByOrderByCreatedAtDesc();

	List<Report> findByStatusOrderByCreatedAtDesc(String status);

	/**
	 * Removes the reporter from every report a deleted profile sent. An UPDATE
	 * can't be worked out from a method name, so it's written out here.
	 * @Modifying says it changes rows instead of reading them.
	 */
	@Modifying
	@Query("UPDATE Report r SET r.profileCode = null, r.reporterName = null WHERE r.profileCode = :profileCode")
	void forgetReporter(String profileCode);
}
