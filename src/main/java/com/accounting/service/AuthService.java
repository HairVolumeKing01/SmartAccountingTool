package com.accounting.service;

import com.accounting.entity.User;
import com.accounting.repository.UserRepository;
import jakarta.annotation.PostConstruct;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import java.util.Map;
import java.util.UUID;

@Service
public class AuthService {
    private final UserRepository userRepository;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public AuthService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @PostConstruct
    public void seedDemoUser() {
        if (userRepository.findByUsername("demo").isEmpty()) {
            User demo = new User("demo", encoder.encode("demo"));
            userRepository.save(demo);
        }
    }

    public Map<String, Object> register(String username, String password) {
        if (username == null || username.trim().length() < 2) {
            throw new RuntimeException("用户名至少需要2个字符");
        }
        if (password == null || password.length() < 3) {
            throw new RuntimeException("密码至少需要3个字符");
        }
        if (userRepository.findByUsername(username.trim()).isPresent()) {
            throw new RuntimeException("用户名已存在");
        }
        User user = new User(username.trim(), encoder.encode(password));
        user.setToken(UUID.randomUUID().toString());
        userRepository.save(user);
        return Map.of("token", user.getToken(), "username", user.getUsername());
    }

    public Map<String, Object> login(String username, String password) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("用户名或密码错误"));
        if (!encoder.matches(password, user.getPassword())) {
            throw new RuntimeException("用户名或密码错误");
        }
        user.setToken(UUID.randomUUID().toString());
        userRepository.save(user);
        return Map.of("token", user.getToken(), "username", user.getUsername());
    }

    public void logout(String token) {
        userRepository.findByToken(token).ifPresent(user -> {
            user.setToken(null);
            userRepository.save(user);
        });
    }

    public User validateToken(String token) {
        return userRepository.findByToken(token).orElse(null);
    }
}
