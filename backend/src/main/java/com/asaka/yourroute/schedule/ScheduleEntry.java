package com.asaka.yourroute.schedule;

import com.asaka.yourroute.profile.Profile;
import com.asaka.yourroute.schedule.ScheduleDtos.ScheduleClass;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/**
 * One class from a student's imported schedule: what it is, when it meets
 * and in which room. Saved by the ImportResult window's "Save as my
 * schedule".
 */
@Entity
@Table(name = "schedule_entries")
public class ScheduleEntry {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "profile_code")
	private Profile profile;

	@Column(nullable = false, length = 20)
	private String courseCode;

	@Column(length = 120)
	private String courseTitle;

	@Column(length = 20)
	private String section;

	/** "LEC", "LAB" or empty. Not called "type", a reserved word in some databases. */
	@Column(name = "class_type", length = 10)
	private String classType;

	/** When it meets, like "TTh 01:00PM-02:30PM", several joined by commas. */
	@Column(length = 200)
	private String schedule;

	/** The room as the student's schedule wrote it, like "GLE 201". */
	@Column(length = 40)
	private String roomCode;

	@Column(nullable = false)
	private int position;

	protected ScheduleEntry() {
	}

	/** A row made from one class the app sent. */
	public ScheduleEntry(Profile profile, ScheduleClass sent, int position) {
		this.profile = profile;
		this.courseCode = sent.courseCode().trim();
		this.courseTitle = sent.courseTitle();
		this.section = sent.section();
		this.classType = sent.type();
		this.schedule = sent.schedule();
		this.roomCode = sent.roomCode();
		this.position = position;
	}

	/** This row as the JSON the app reads. */
	public ScheduleClass toScheduleClass() {
		return new ScheduleClass(courseCode, courseTitle, section, classType, schedule, roomCode);
	}
}
