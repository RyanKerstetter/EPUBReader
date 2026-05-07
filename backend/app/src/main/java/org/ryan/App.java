package org.ryan;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class App {
    public static void main(String[] args) {
        // This single line starts the entire Spring framework, 
        // connects to your database, and starts the web server.
        SpringApplication.run(App.class, args);
        
        System.out.println("EPUBReader Backend is running on http://localhost:8080");
    }
}