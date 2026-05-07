package org.ryan.repository;

import org.ryan.model.User;
import org.ryan.model.Book;
import org.ryan.model.BookProgress;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface BookProgressRepository extends JpaRepository<BookProgress, Long> {
    // Find specific progress for a specific user and book
    Optional<BookProgress> findByUserAndBook(User user, Book book);
    
    // Find all progress entries for a specific user (to show "Recently Read")
    java.util.List<BookProgress> findByUserOrderByLastReadDesc(User user);
}