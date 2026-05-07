package org.ryan.controller;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.ryan.model.*;
import org.ryan.repository.*;
import org.ryan.service.EpubService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping; // You will likely need to catch this
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/folders")
@CrossOrigin(origins = "http://127.0.0.1:5500")
public class FolderController {

    private final BookRepository bookRepository;
    private final UserRepository userRepository;
    private final FolderRepository folderRepository;
    private final BookProgressRepository bookProgressRepository;
    private final EpubService epubService;

    public FolderController(BookRepository bookRepository, 
                            UserRepository userRepository, 
                            FolderRepository folderRepository,
                            BookProgressRepository bookProgressRepository,
                            EpubService epubService) {
        this.bookRepository = bookRepository;
        this.userRepository = userRepository;
        this.folderRepository = folderRepository;
        this.bookProgressRepository = bookProgressRepository; // Initialize this
        this.epubService = epubService;
    }

    // 1. GET ALL BOOKS FOR LOGGED IN USER
    @PostMapping("/create")
    public ResponseEntity<?> createFolder( @RequestBody Map<String, String> payload, 
                                        Principal principal) {
        System.out.println("Posting progress");
        String username = principal.getName();
        User user = userRepository.findByUsername(username).orElseThrow();

        String path = payload.get("path");
        if (path == null || path.isEmpty()) {
            return ResponseEntity.badRequest().body("Path is required");
        }

        // Check if folder already exists for this user
        if (folderRepository.existsByPathAndUser(path, user)) {
            return ResponseEntity.status(409).body("Folder already exists");
        }

        Folder folder = new Folder();
        folder.setPath(path);
        folder.setUser(user);

        Folder saved = folderRepository.save(folder);
        return ResponseEntity.ok(saved);
    }

    @PostMapping("/{folderId}/move-to/{targetFolderId}")
    public ResponseEntity<?> moveFolder(@PathVariable Long folderId, 
                                    @PathVariable Long targetFolderId, 
                                    Principal principal) {
        User user = userRepository.findByUsername(principal.getName()).orElseThrow();
        Folder folderToMove = folderRepository.findById(folderId).orElseThrow();
        Folder targetParent = folderRepository.findById(targetFolderId).orElseThrow();

        String oldPath = folderToMove.getPath(); // e.g., "/Fiction"
        String folderName = oldPath.substring(oldPath.lastIndexOf("/") + 1); // e.g., "Fiction"
        
        // Construct new path: Target + "/" + Name
        String newPath = targetParent.getPath().equals("/") 
                        ? "/" + folderName 
                        : targetParent.getPath() + "/" + folderName;

        // 1. Update all descendants (sub-folders)
        List<Folder> descendants = folderRepository.findAllByPathStartingWith(oldPath + "/", user);
        for (Folder f : descendants) {
            String suffix = f.getPath().substring(oldPath.length());
            f.setPath(newPath + suffix);
            folderRepository.save(f);
        }

        // 2. Update the folder itself
        folderToMove.setPath(newPath);
        folderRepository.save(folderToMove);

        return ResponseEntity.ok(Map.of("message", "Folder moved to " + newPath));
    }

    @PostMapping("/{id}/rename")
    public ResponseEntity<?> renameFolder(@PathVariable Long id, 
                                        @RequestBody Map<String, String> payload, 
                                        Principal principal) {
        User user = userRepository.findByUsername(principal.getName()).orElseThrow();
        
        // 1. Get the specific folder being renamed
        Folder rootFolder = folderRepository.findById(id).orElseThrow();
        String oldPath = rootFolder.getPath();
        String newName = payload.get("newName").replace("/", "");

        // 2. Calculate the New Path
        int lastSlash = oldPath.lastIndexOf("/");
        String parentPath = oldPath.substring(0, lastSlash);
        String newPath = parentPath.isEmpty() ? "/" + newName : parentPath + "/" + newName;

        // 3. Update ALL descendants first
        List<Folder> descendants = folderRepository.findAllByPathStartingWith(oldPath + "/", user);
        for (Folder f : descendants) {
            String updatedPath = newPath + f.getPath().substring(oldPath.length());
            f.setPath(updatedPath);
            folderRepository.save(f);
        }

        // 4. Update the Root Folder itself
        rootFolder.setPath(newPath);
        folderRepository.save(rootFolder);

        return ResponseEntity.ok(Map.of("newPath", newPath));
    }

    @GetMapping
    public ResponseEntity<List<Folder>> getAllFolders(Principal principal) {
        String username = principal.getName();
        User user = userRepository.findByUsername(username).orElseThrow();
        
        // Because of @JsonManagedReference in Folder.java, 
        // this will include the list of books automatically.
        List<Folder> folders = folderRepository.findByUser(user);
        return ResponseEntity.ok(folders);
    }

    @PostMapping("/{folderId}/add-book/{bookId}")
    public ResponseEntity<?> addBookToFolder(@PathVariable Long folderId, 
                                           @PathVariable Long bookId, 
                                           Principal principal) {
        String username = principal.getName();
        User user = userRepository.findByUsername(username).orElseThrow();
        
        Folder folder = folderRepository.findById(folderId)
                .orElseThrow(() -> new RuntimeException("Folder not found"));
        
        Book book = bookRepository.findById(bookId)
                .orElseThrow(() -> new RuntimeException("Book not found"));

        // Security check: Ensure the user owns both the folder and the book
        if (!folder.getUser().getId().equals(user.getId()) || 
            !book.getUser().getId().equals(user.getId())) {
            return ResponseEntity.status(403).body("Unauthorized access to book or folder");
        }

        book.setFolder(folder);
        bookRepository.save(book);
        

        return ResponseEntity.ok(Map.of("message", "Book moved to " + folder.getPath()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Folder> getFolderById(@PathVariable Long id, Principal principal) {
        String username = principal.getName();
        User user = userRepository.findByUsername(username).orElseThrow();
        
        Folder folder = folderRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Folder not found"));

        if (!folder.getUser().getId().equals(user.getId())) {
            return ResponseEntity.status(403).build();
        }

        return ResponseEntity.ok(folder);
    }

    @GetMapping("/by-path")
    public ResponseEntity<?> getFolderByPath(@RequestParam String path, Principal principal) {
        String username = principal.getName();
        User user = userRepository.findByUsername(username).orElseThrow();

        // Use the repository method we defined earlier
        return folderRepository.findByPathAndUser(path, user)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/contents")
    public ResponseEntity<Map<String, Object>> getFolderContents(
            @RequestParam String path, 
            Principal principal) {

        User user = userRepository.findByUsername(principal.getName()).orElseThrow();
        
        Folder currentFolder = folderRepository.findByPathAndUser(path, user)
                .orElseGet(() -> {
                    Folder newFolder = new Folder();
                    newFolder.setPath(path);
                    newFolder.setUser(user);
                    return folderRepository.save(newFolder);
                });

        // Map books to include progress for this specific user
        List<Map<String, Object>> booksWithProgress = currentFolder.getBooks().stream()
            .map(book -> {
                // Fetch progress for this book/user pair
                BookProgress progress = bookProgressRepository.findByUserAndBook(user, book).orElse(null);
                
                return Map.of(
                    "id", book.getId(),
                    "title", book.getTitle() != null ? book.getTitle() : "Untitled",
                    "author", book.getAuthor() != null ? book.getAuthor() : "Unknown Author",
                    "progress", progress != null ? Map.of(
                        "percent", progress.getProgressPercent() != null ? progress.getProgressPercent() : 0.0,
                        "cfi", progress.getCfi() != null ? progress.getCfi() : ""
                    ) : Map.of("percent", 0.0, "cfi", "")
                );
            })
            .collect(Collectors.toList());

        List<Folder> allSubFolders = folderRepository.findAllByPathStartingWith(path, user);
        long currentSlashCount = path.chars().filter(ch -> ch == '/').count();
        
        List<Folder> immediateSubfolders = allSubFolders.stream()
            .filter(f -> {
                long folderSlashCount = f.getPath().chars().filter(ch -> ch == '/').count();
                if (path.equals("/")) {
                    return folderSlashCount == 1 && !f.getPath().equals("/");
                } else {
                    return folderSlashCount == currentSlashCount + 1;
                }
            })
            .toList();

        return ResponseEntity.ok(Map.of(
            "currentFolderId", currentFolder.getId(),
            "bookCount", currentFolder.getBooks().size(),
            "subfolders", immediateSubfolders,
            "books", booksWithProgress // Now sending the list with progress included
        ));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteFolder(@PathVariable Long id, Principal principal) {
        User user = userRepository.findByUsername(principal.getName()).orElseThrow();
        Folder folder = folderRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Folder not found"));

        if (!folder.getUser().getId().equals(user.getId())) {
            return ResponseEntity.status(403).build();
        }

        // 1. Delete all books inside this folder AND their physical files
        List<Book> booksInFolder = folder.getBooks();
        for (Book book : booksInFolder) {
            try {
                Files.deleteIfExists(Paths.get(book.getFilePath()));
            } catch (IOException e) {
                e.printStackTrace();
            }
        }
        
        // 2. Delete the folder record (Spring Data JPA will handle the book record 
        // removal if you have CascadeType.ALL or orphanRemoval=true in your Folder model)
        folderRepository.delete(folder);
        
        return ResponseEntity.ok().build();
    }

    
}