package com.accounting.controller;

import com.accounting.service.AiService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/ai")
public class AiController {
    private final AiService aiService;

    public AiController(AiService aiService) {
        this.aiService = aiService;
    }

    @PostMapping("/chat")
    public Map<String, Object> chat(HttpServletRequest request, @RequestBody Map<String, String> body) {
        String message = body.getOrDefault("message", "");
        if (message.isBlank()) {
            return Map.of("reply", "请输入内容哦～", "actions", java.util.List.of());
        }
        Long userId = (Long) request.getAttribute("userId");
        return aiService.chat(userId, message.trim());
    }
}
