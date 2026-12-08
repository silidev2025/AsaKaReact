package com.asaka.yourroute.profile;

import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Reads and saves profiles. Spring writes the code for this interface:
 * findById, save, delete, existsById and more come with JpaRepository.
 */
public interface ProfileRepository extends JpaRepository<Profile, String> {
}
