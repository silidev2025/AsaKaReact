package com.asaka.yourroute.profile;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * A student's profile: who they are, set up in the SetUpProfile window.
 *
 * There are no passwords. Each profile gets a short random code like
 * "K7Q2-M9XD" (see ProfileCodes), which the app keeps and sends with every
 * request. Typing the code on another phone brings the same profile, with its
 * favorites and schedule, to that phone.
 *
 * An @Entity is a class whose objects are saved as rows in a table; each
 * field is a column.
 */
@Entity
@Table(name = "profiles")
public class Profile {

	@Id
	@Column(length = ProfileCodes.LENGTH)
	private String code;

	@Column(nullable = false, length = 80)
	private String name;

	@Column(length = 20)
	private String studentId;

	@Column(length = 80)
	private String program;

	/** 1 to 6, or null when not given. */
	private Integer yearLevel;

	@Column(nullable = false)
	private Instant createdAt;

	@Column(nullable = false)
	private Instant updatedAt;

	/** JPA needs a constructor with no arguments to load rows. */
	protected Profile() {
	}

	public Profile(String code) {
		this.code = code;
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

	public String getCode() {
		return code;
	}

	public String getName() {
		return name;
	}

	public void setName(String name) {
		this.name = name;
	}

	public String getStudentId() {
		return studentId;
	}

	public void setStudentId(String studentId) {
		this.studentId = studentId;
	}

	public String getProgram() {
		return program;
	}

	public void setProgram(String program) {
		this.program = program;
	}

	public Integer getYearLevel() {
		return yearLevel;
	}

	public void setYearLevel(Integer yearLevel) {
		this.yearLevel = yearLevel;
	}

	public Instant getCreatedAt() {
		return createdAt;
	}

	public Instant getUpdatedAt() {
		return updatedAt;
	}
}
