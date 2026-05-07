package org.ryan.controller;

import java.security.Principal;

import org.ryan.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping; // The "identity" inside the JWT
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
@CrossOrigin(origins = "http://127.0.0.1:5500")
public class UserController {

    @Autowired
    private UserRepository userRepository;

    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser(Principal principal) {
        // Principal is automatically injected by Spring Security 
        // It contains the username extracted from your JWT
        String username = principal.getName();
        
        return userRepository.findByUsername(username)
            .map(user -> ResponseEntity.ok(user)) // Return user object (minus password!)
            .orElse(ResponseEntity.status(404).build());
    }
}