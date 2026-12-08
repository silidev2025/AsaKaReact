package com.asaka.yourroute.report;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * A report from a student: wrong information about a room or building
 * (FlagWrongInfo), or a room YourRoute doesn't have (ReportMissingRoom).
 *
 * clientId is made by the app before sending. If the phone loses its
 * connection after the server saved the report but before the answer
 * arrived, the app sends it again; the same clientId tells the server it
 * already has this one, so it isn't saved twice.
 *
 * The reporter is kept as the profile's code and a copy of its name, not as
 * a link to the profile, so reports outlive a deleted profile (see
 * ProfileService.delete).
 */
@Entity
@Table(name = "reports")
public class Report {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, unique = true, length = 36)
	private String clientId;

	/** "wrong-info" or "missing-room" (ReportDtos checks it). */
	@Column(nullable = false, length = 16)
	private String kind;

	/**
	 * Where the team is with it: "pending" (every report starts here),
	 * "reviewing", "fixed" or "rejected". An admin changes it.
	 */
	@Column(nullable = false, length = 16)
	private String status = "pending";

	/** The room code or building name the report is about. */
	@Column(nullable = false, length = 120)
	private String subject;

	/** "room" or "building". */
	@Column(nullable = false, length = 16)
	private String subjectCategory;

	/** For wrong info: which part is wrong, like "The directions are wrong". */
	@Column(length = 120)
	private String problem;

	@Column(length = 1000)
	private String details;

	/** For wrong info: what it should say instead. */
	@Column(length = 500)
	private String suggestion;

	/** For a missing room: the building it's in, if the student knows. */
	@Column(length = 120)
	private String buildingName;

	/** For a missing room: the floor, like "2nd floor". */
	@Column(length = 20)
	private String floor;

	@Column(length = 9)
	private String profileCode;

	@Column(length = 80)
	private String reporterName;

	/** A short answer from the team, shown to the student. */
	@Column(length = 500)
	private String reviewerNote;

	@Column(nullable = false)
	private Instant createdAt;

	@Column(nullable = false)
	private Instant updatedAt;

	protected Report() {
	}

	public Report(String clientId, String kind) {
		this.clientId = clientId;
		this.kind = kind;
	}

	@PrePersist
	void onCreate() {
		createdAt = Instant.now();
		updatedAt = createdAt;
	}

	@PreUpdate
	void onUpdate() {
		updatedAt = Instant.now();
	}

	public Long getId() {
		return id;
	}

	public String getClientId() {
		return clientId;
	}

	public String getKind() {
		return kind;
	}

	public String getStatus() {
		return status;
	}

	public void setStatus(String status) {
		this.status = status;
	}

	public String getSubject() {
		return subject;
	}

	public void setSubject(String subject) {
		this.subject = subject;
	}

	public String getSubjectCategory() {
		return subjectCategory;
	}

	public void setSubjectCategory(String subjectCategory) {
		this.subjectCategory = subjectCategory;
	}

	public String getProblem() {
		return problem;
	}

	public void setProblem(String problem) {
		this.problem = problem;
	}

	public String getDetails() {
		return details;
	}

	public void setDetails(String details) {
		this.details = details;
	}

	public String getSuggestion() {
		return suggestion;
	}

	public void setSuggestion(String suggestion) {
		this.suggestion = suggestion;
	}

	public String getBuildingName() {
		return buildingName;
	}

	public void setBuildingName(String buildingName) {
		this.buildingName = buildingName;
	}

	public String getFloor() {
		return floor;
	}

	public void setFloor(String floor) {
		this.floor = floor;
	}

	public String getProfileCode() {
		return profileCode;
	}

	public String getReporterName() {
		return reporterName;
	}

	public void setReporter(String profileCode, String reporterName) {
		this.profileCode = profileCode;
		this.reporterName = reporterName;
	}

	public String getReviewerNote() {
		return reviewerNote;
	}

	public void setReviewerNote(String reviewerNote) {
		this.reviewerNote = reviewerNote;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getUpdatedAt() {
		return updatedAt;
	}
}
