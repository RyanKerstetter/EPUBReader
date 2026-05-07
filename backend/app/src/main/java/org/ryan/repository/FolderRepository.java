package org.ryan.repository;

import java.util.List;
import java.util.Optional;

import org.ryan.model.Folder;
import org.ryan.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface FolderRepository extends JpaRepository<Folder, Long> {

    // Find a specific folder by path and the user who owns it
    Optional<Folder> findByPathAndUser(String path, User user);

    // Find all folders belonging to a specific user
    List<Folder> findByUser(User user);

    // Check if a folder path already exists for a user (useful for validation)
    boolean existsByPathAndUser(String path, User user);
    
    // Delete a folder by path and user
    void deleteByPathAndUser(String path, User user);

    @Query("SELECT f FROM Folder f WHERE f.user = :user AND f.path LIKE :parentPath% AND f.path != :parentPath")
    List<Folder> findAllByPathStartingWith(@Param("parentPath") String parentPath, @Param("user") User user);
}