package org.ryan.controller;

import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.Map;

import org.ryan.model.Book;
import org.ryan.model.User;
import org.ryan.model.Folder;
import org.ryan.repository.BookRepository; // You will likely need to catch this
import org.ryan.repository.*;
import org.ryan.service.EpubService;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/books")
@CrossOrigin(origins = "http://127.0.0.1:5500")
public class BookController {

    private final BookRepository bookRepository;
    private final UserRepository userRepository;
    private final FolderRepository folderRepository;
    private final EpubService epubService;

    // Constructor Injection
    public BookController(BookRepository bookRepository, 
                          UserRepository userRepository, 
                          FolderRepository folderRepository,
                          EpubService epubService) {
        this.bookRepository = bookRepository;
        this.userRepository = userRepository;
        this.folderRepository = folderRepository;
        this.epubService = epubService;
    }

    // 1. GET ALL BOOKS FOR LOGGED IN USER
    @GetMapping
    public List<Book> getMyBooks() {
        // Get the username from the JWT (Spring Security stores this after the filter runs)
        String username = SecurityContextHolder.getContext().getAuthentication().getName();
        System.out.println("DEBUG: Searching database for username: [" + username + "]"); // Add this
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        return bookRepository.findByUserId(user.getId());
    }



    @PostMapping("/upload")
    public ResponseEntity<Book> uploadBook(
            @RequestParam("file") MultipartFile file,
            @RequestParam("folderId") Long folderId) { // New required parameter
        try {
            String username = SecurityContextHolder.getContext().getAuthentication().getName();
            User user = userRepository.findByUsername(username)
                    .orElseThrow(() -> new RuntimeException("User not found"));

            // 1. Find and verify the folder
            Folder folder = folderRepository.findById(folderId)
                    .orElseThrow(() -> new RuntimeException("Target folder not found"));

            if (!folder.getUser().getId().equals(user.getId())) {
                return ResponseEntity.status(403).build();
            }

            // 2. File Storage Logic
            String userFolderName = "user_" + user.getId();
            Path userFolderPath = Paths.get("./uploads", userFolderName);
            if (!Files.exists(userFolderPath)) {
                Files.createDirectories(userFolderPath);
            }

            // 3. Parse Metadata and Save
            Book book = epubService.parseMetadata(file);
            String fileName = System.currentTimeMillis() + "_" + file.getOriginalFilename();
            Path targetPath = userFolderPath.resolve(fileName);
            
            Files.copy(file.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);

            book.setFilePath(targetPath.toString());
            book.setUser(user);
            book.setFolder(folder); // Link the folder here!

            return ResponseEntity.ok(bookRepository.save(book));
        } catch (IOException e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @PostMapping("/{id}/rename")
    public ResponseEntity<?> renameBook(@PathVariable Long id, 
                                        @RequestBody Map<String, String> payload) {
        String username = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByUsername(username).orElseThrow();
        
        Book book = bookRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Book not found"));

        // Security check: Ensure the user owns the book
        if (!book.getUser().getId().equals(user.getId())) {
            return ResponseEntity.status(403).build();
        }

        String newTitle = payload.get("newTitle");
        if (newTitle == null || newTitle.trim().isEmpty()) {
            return ResponseEntity.badRequest().body("Title cannot be empty");
        }

        book.setTitle(newTitle);
        bookRepository.save(book);

        return ResponseEntity.ok(Map.of("message", "Book renamed successfully"));
    }


    @GetMapping("/{id}/download")
    public ResponseEntity<Resource> downloadBook(@PathVariable Long id) {
        System.out.println("Downloading book" + id);
        try {
            Book book = bookRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Book not found"));
            
            Path path = Paths.get(book.getFilePath());
            Resource resource = new UrlResource(path.toUri());

            if (resource.exists() || resource.isReadable()) {
                return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_TYPE, "application/epub+zip") // Optional but helpful
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + book.getTitle() + ".epub\"")
                    .body(resource);
            } else {
                return ResponseEntity.notFound().build();
            }
        } catch (MalformedURLException e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteBook(@PathVariable Long id) {
        String username = SecurityContextHolder.getContext().getAuthentication().getName();
        User user = userRepository.findByUsername(username).orElseThrow();
        
        Book book = bookRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Book not found"));

        // Security check
        if (!book.getUser().getId().equals(user.getId())) {
            return ResponseEntity.status(403).build();
        }

        // Delete the actual file from storage
        try {
            Path path = Paths.get(book.getFilePath());
            Files.deleteIfExists(path);
        } catch (IOException e) {
            System.err.println("Failed to delete file: " + book.getFilePath());
        }

        bookRepository.delete(book);
        return ResponseEntity.ok().build();
    }
}