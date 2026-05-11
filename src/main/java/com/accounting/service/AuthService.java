package com.accounting.service;

import com.accounting.entity.User;
import com.accounting.repository.BudgetRepository;
import com.accounting.repository.ExpenseRepository;
import com.accounting.repository.UserRepository;
import jakarta.annotation.PostConstruct;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

@Service
public class AuthService {
    private final UserRepository userRepository;
    private final ExpenseRepository expenseRepository;
    private final BudgetRepository budgetRepository;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    private static final String PWD_REGEX = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{8,}$";
    private static final String PWD_HINT = "密码需至少8位，包含大小写字母和数字";

    public AuthService(UserRepository userRepository, ExpenseRepository expenseRepository, BudgetRepository budgetRepository) {
        this.userRepository = userRepository;
        this.expenseRepository = expenseRepository;
        this.budgetRepository = budgetRepository;
    }

    @PostConstruct
    @Transactional
    public void seedDemoUser() {
        userRepository.findByUsername("demo").ifPresentOrElse(
            user -> {
                user.setPassword(encoder.encode("Demo1234"));
                user.setToken(null);
                user.setTokenExpiresAt(null);
                userRepository.save(user);
            },
            () -> {
                User demo = new User("demo", encoder.encode("Demo1234"));
                userRepository.save(demo);
            }
        );
    }

    public Map<String, Object> register(String username, String password) {
        if (username == null || username.trim().length() < 2) {
            throw new RuntimeException("用户名至少需要2个字符");
        }
        if (password == null || !password.matches(PWD_REGEX)) {
            throw new RuntimeException(PWD_HINT);
        }
        if (userRepository.findByUsername(username.trim()).isPresent()) {
            throw new RuntimeException("用户名已存在");
        }
        User user = new User(username.trim(), encoder.encode(password));
        user.setToken(UUID.randomUUID().toString());
        user.setTokenExpiresAt(LocalDateTime.now().plusDays(7));
        userRepository.save(user);
        return Map.of("token", user.getToken(), "username", user.getUsername());
    }

    @Transactional
    public Map<String, Object> login(String username, String password) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("用户名或密码错误"));
        if (!encoder.matches(password, user.getPassword())) {
            throw new RuntimeException("用户名或密码错误");
        }
        // 已登录且 token 未过期 → 拒绝重复登录（demo 除外）
        if (!"demo".equals(username)
                && user.getToken() != null && user.getTokenExpiresAt() != null
                && user.getTokenExpiresAt().isAfter(LocalDateTime.now())) {
            throw new RuntimeException("该账号已在其他设备登录，请先退出");
        }
        // demo 账号每次登录清空所有数据
        if ("demo".equals(username)) {
            expenseRepository.deleteByUserId(user.getId());
            budgetRepository.deleteByUserId(user.getId());
        }

        user.setToken(UUID.randomUUID().toString());
        user.setTokenExpiresAt(LocalDateTime.now().plusDays(7));
        userRepository.save(user);
        return Map.of("token", user.getToken(), "username", user.getUsername());
    }

    public void logout(String token) {
        userRepository.findByToken(token).ifPresent(user -> {
            user.setToken(null);
            user.setTokenExpiresAt(null);
            userRepository.save(user);
        });
    }

    public User validateToken(String token) {
        User user = userRepository.findByToken(token).orElse(null);
        if (user != null && user.getTokenExpiresAt() != null
                && user.getTokenExpiresAt().isBefore(LocalDateTime.now())) {
            user.setToken(null);
            user.setTokenExpiresAt(null);
            userRepository.save(user);
            return null;
        }
        return user;
    }

    @Scheduled(cron = "0 0 3 * * ?")
    public void cleanExpiredTokens() {
        userRepository.findAll().stream()
                .filter(u -> u.getTokenExpiresAt() != null
                        && u.getTokenExpiresAt().isBefore(LocalDateTime.now()))
                .forEach(u -> {
                    u.setToken(null);
                    u.setTokenExpiresAt(null);
                    userRepository.save(u);
                });
    }
}
