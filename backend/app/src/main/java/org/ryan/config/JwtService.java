package org.ryan.config;

import java.security.Key;
import java.util.Date;

import org.springframework.stereotype.Service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@Service
public class JwtService {
    // In a real app, move this to application.properties
    private static final String SECRET_KEY = "your_very_long_and_very_secure_secret_key_here_for_demo_jilhjfbelbhjikwrelbhjk";
    private static final long EXPIRATION_TIME = 86400000; // 24 hours

    private final Key key = Keys.hmacShaKeyFor(SECRET_KEY.getBytes());

    public String generateToken(String username) {
        return Jwts.builder()
                .subject(username)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + EXPIRATION_TIME))
                .signWith(key)
                .compact();
    }

    // --- EXTRACT USERNAME ---
    public String extractUsername(String token) {
        // We get the "Subject" from the claims (the data inside the token)
        return extractAllClaims(token).getSubject();
    }

    private Claims extractAllClaims(String token) {
        return Jwts.parser()
                .setSigningKey(key) // Use our secret key to verify the signature
                .build()
                .parseClaimsJws(token)
                .getBody();
    }
}