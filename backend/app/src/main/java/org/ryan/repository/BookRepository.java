package org.ryan.repository;

import java.util.List;

import org.ryan.model.Book;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface BookRepository extends JpaRepository<Book, Long> {
    
    Book findByTitle(String title);

    List<Book> findByUserId(Long userId);
}