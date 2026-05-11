package com.accounting.controller;

import com.accounting.service.AuthService;
import com.google.common.util.concurrent.RateLimiter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService authService;
    private final RateLimiter loginLimiter;
    private final RateLimiter registerLimiter;

    public AuthController(AuthService authService,
                          @Value("${auth.rate-limit:0.5}") double rateLimit) {
        this.authService = authService;
        this.loginLimiter = RateLimiter.create(rateLimit);
        this.registerLimiter = RateLimiter.create(rateLimit);
    }

    @PostMapping("/register")
    public Map<String, Object> register(@RequestBody Map<String, String> body) {
        if (!registerLimiter.tryAcquire()) {
            throw new RuntimeException("请求过于频繁，请稍后再试");
        }
        String username = body.get("username");
        String password = body.get("password");
        return authService.register(username, password);
    }

    @PostMapping("/login")
    public Map<String, Object> login(@RequestBody Map<String, String> body) {
        if (!loginLimiter.tryAcquire()) {
            throw new RuntimeException("请求过于频繁，请稍后再试");
        }
        String username = body.get("username");
        String password = body.get("password");
        return authService.login(username, password);
    }

    @PostMapping("/logout")
    public Map<String, Object> logout(@RequestHeader("Authorization") String authHeader) {
        String token = authHeader.replace("Bearer ", "");
        authService.logout(token);
        return Map.of("message", "已退出");
    }
}
