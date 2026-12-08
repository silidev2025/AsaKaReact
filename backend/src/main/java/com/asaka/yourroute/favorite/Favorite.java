package com.asaka.yourroute.favorite;

import com.asaka.yourroute.profile.Profile;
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
 * One saved building or room. A profile has many; @ManyToOne is the link
 * back to the profile it belongs to (a profile_code column in the table).
 */
@Entity
@Table(name = "favorites")
public class Favorite {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "profile_code")
	private Profile profile;

	/** "building" or "room", the same categories as the app's search. */
	@Column(nullable = false, length = 16)
	private String category;

	/**
	 * The building's name or the room's code, like "GLE 201". The column is
	 * not called "value" because that is a reserved word in some databases.
	 */
	@Column(name = "item_value", nullable = false, length = 120)
	private String value;

	/** The order in the app's list, starting at 0 (newest first). */
	@Column(nullable = false)
	private int position;

	protected Favorite() {
	}

	public Favorite(Profile profile, String category, String value, int position) {
		this.profile = profile;
		this.category = category;
		this.value = value;
		this.position = position;
	}

	public String getCategory() {
		return category;
	}

	public String getValue() {
		return value;
	}

	public int getPosition() {
		return position;
	}
}
