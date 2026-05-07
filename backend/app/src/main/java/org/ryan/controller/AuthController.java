package org.ryan.controller;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;
import java.util.UUID;

import org.ryan.config.JwtService;
import org.ryan.model.User;
import org.ryan.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "http://127.0.0.1:5500")
public class AuthController {

    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final String googleClientId;

    public AuthController(UserRepository userRepository, 
                          BCryptPasswordEncoder passwordEncoder, 
                          JwtService jwtService,
                          @Value("${google.client-id}") String googleClientId) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.googleClientId = googleClientId;
    }

    @PostMapping("/register")
    public String register(@RequestBody Map<String, String> request) {
        System.out.println("Register:" + request);
        User user = new User();
        user.setUsername(request.get("username"));
        // Hash the password before saving!
        user.setPasswordHash(passwordEncoder.encode(request.get("password")));
        userRepository.save(user);
        return "User registered!";
    }

    @PostMapping("/login")
    public Map<String, String> login(@RequestBody Map<String, String> request) {
        System.out.println("Login:" + request);
        User user = userRepository.findByUsername(request.get("username"))
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (passwordEncoder.matches(request.get("password"), user.getPasswordHash())) {
            String token = jwtService.generateToken(user.getUsername());
            return Map.of("token", token);
        } else {
            throw new RuntimeException("Invalid credentials");
        }
    }

    @PostMapping("/google")
    public Map<String, String> googleLogin(@RequestBody Map<String, String> request) throws IOException, InterruptedException {
        String idToken = request.get("idToken");
        if (idToken == null || idToken.isBlank()) {
            throw new RuntimeException("Google ID token is missing");
        }

        GoogleTokenInfo tokenInfo = verifyGoogleToken(idToken);
        if (tokenInfo == null || !tokenInfo.email_verified || !googleClientId.equals(tokenInfo.aud)) {
            throw new RuntimeException("Invalid Google login");
        }

        User user = userRepository.findByUsername(tokenInfo.email)
                .orElseGet(() -> {
                    User newUser = new User();
                    newUser.setUsername(tokenInfo.email);
                    newUser.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
                    return userRepository.save(newUser);
                });

        String token = jwtService.generateToken(user.getUsername());
        return Map.of("token", token);
    }

    private GoogleTokenInfo verifyGoogleToken(String idToken) throws IOException, InterruptedException {
        String url = "https://oauth2.googleapis.com/tokeninfo?id_token=" + idToken;
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .GET()
                .build();

        HttpResponse<String> response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            return null;
        }

        return new com.fasterxml.jackson.databind.ObjectMapper()
                .readValue(response.body(), GoogleTokenInfo.class);
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private static class GoogleTokenInfo {
        public String email;
        public boolean email_verified;
        public String aud;
        public String iss;
        public String sub;
        public String name;
        public String picture;
    }
}