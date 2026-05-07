package org.ryan.model;

import com.fasterxml.jackson.annotation.JsonBackReference;
import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "books")
public class Book {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String title;
    private String author;
    
    // The location of the file on your disk (e.g., "uploads/my-book.epub")
    private String filePath;

    // Reading progress (could be a CFI string or a percentage)
    private String lastLocation;

    @ManyToOne
    @JoinColumn(name = "user_id")
    @JsonIgnore
    private User user;

    @ManyToOne
    @JoinColumn(name = "folder_id")
    @JsonBackReference // Prevents the book from trying to serialize the folder again
    private Folder folder;

    // Getters and Setters...

    public Long getId() { return id; }
    public String getAuthor() { return author; }
    public String getTitle() { return title; }
    public String getFilePath() { return filePath; }
    public String getLastLocation() { return lastLocation; }
    public User getUser() { return user; }
    public Folder getFolder() { return folder; } // Added getter

    // Setters
    public void setId(Long id) { this.id = id; }
    public void setTitle(String title) { this.title = title; }
    public void setFilePath(String filePath) { this.filePath = filePath; }
    public void setLastLocation(String location) { this.lastLocation = location; }
    public void setAuthor(String author) { this.author = author; }
    public void setUser(User user) { this.user = user; }
    public void setFolder(Folder folder) { this.folder = folder; } // Added setter
}