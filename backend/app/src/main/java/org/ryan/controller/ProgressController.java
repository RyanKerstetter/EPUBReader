package org.ryan.controller;

import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.time.LocalDateTime;
import java.security.Principal;
import java.util.Map;

import org.springframework.web.bind.annotation.RequestBody;
import org.ryan.model.Book;
import org.ryan.model.User;
import org.ryan.model.BookProgress;
import org.ryan.repository.BookRepository; // You will likely need to catch this
import org.ryan.repository.UserRepository;
import org.ryan.repository.BookProgressRepository;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/progress")
@CrossOrigin(origins = "http://127.0.0.1:5500")
public class ProgressController {

    private final BookRepository bookRepository;
    private final UserRepository userRepository;
    private final BookProgressRepository bookProgressRepository;
    private final EpubService epubService;

    // Constructor Injection
    public ProgressController(BookRepository bookRepository, 
                          UserRepository userRepository, 
                          BookProgressRepository bookProgressRepository,
                          EpubService epubService) {
        this.bookRepository = bookRepository;
        this.userRepository = userRepository;
        this.bookProgressRepository = bookProgressRepository;
        this.epubService = epubService;
    }

    // 1. GET ALL BOOKS FOR LOGGED IN USER
    @PostMapping("/{bookId}")
    public ResponseEntity<?> saveProgress(@PathVariable Long bookId, 
                                        @RequestBody Map<String, Object> payload, 
                                        Principal principal) {
        String username = principal.getName();
        User user = userRepository.findByUsername(username).orElseThrow();
        Book book = bookRepository.findById(bookId).orElseThrow();

        BookProgress progress = bookProgressRepository.findByUserAndBook(user, book)
                .orElse(new BookProgress());

        progress.setUser(user);
        progress.setBook(book);
        progress.setCfi(payload.get("cfi").toString());
        progress.setScrollPos(Double.parseDouble(payload.get("scrollPos").toString()));
        double percent = Double.parseDouble(payload.get("percent").toString());
        if(percent != 0){
            progress.setProgressPercent(percent);
        }
        
        progress.setLastRead(LocalDateTime.now());

        System.out.println("New Percent:" + progress.getProgressPercent());
        

        bookProgressRepository.save(progress);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/{bookId}")
    public ResponseEntity<BookProgress> getProgress(@PathVariable Long bookId,
                                        Principal principal) {
        System.out.println("Getting progress");
        String username = principal.getName();
        User user = userRepository.findByUsername(username).orElseThrow();
        Book book = bookRepository.findById(bookId).orElseThrow();

        // Look for existing progress or create new
        BookProgress progress = bookProgressRepository.findByUserAndBook(user, book)
            .orElse(new BookProgress(user, book, null, 0.0,0.0));

        return ResponseEntity.ok(progress);
    }
}