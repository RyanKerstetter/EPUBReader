package org.ryan.model;

import java.time.LocalDateTime;
import jakarta.persistence.*;

@Entity
@Table(name = "book_progress", 
       uniqueConstraints = {@UniqueConstraint(columnNames = {"user_id", "book_id"})})
public class BookProgress {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne
    @JoinColumn(name = "book_id")
    private Book book;

    private String cfi;
    private Double scrollPos;
    private Double progressPercent; // Add this field
    private LocalDateTime lastRead;

    // --- CONSTRUCTORS ---

    // Required by JPA
    public BookProgress() {}

    public BookProgress(User user, Book book, String cfi, Double scrollPos, Double progressPercent) {
        this.user = user;
        this.book = book;
        this.cfi = cfi;
        this.scrollPos = scrollPos;
        this.progressPercent = progressPercent;
        this.lastRead = LocalDateTime.now();
    }

    // --- GETTERS & SETTERS ---

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public Book getBook() {
        return book;
    }

    public void setBook(Book book) {
        this.book = book;
    }

    public String getCfi() {
        return cfi;
    }

    public void setCfi(String cfi) {
        this.cfi = cfi;
    }

    public Double getScrollPos() {
        return scrollPos;
    }

    public void setScrollPos(Double scrollPos) {
        this.scrollPos = scrollPos;
    }

    public LocalDateTime getLastRead() {
        return lastRead;
    }

    public void setLastRead(LocalDateTime lastRead) {
        this.lastRead = lastRead;
    }

    public Double getProgressPercent() { return progressPercent; }
    public void setProgressPercent(Double progressPercent) { this.progressPercent = progressPercent; }
}