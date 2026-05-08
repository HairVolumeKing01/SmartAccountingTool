package com.accounting.controller;

import com.accounting.entity.Category;
import com.accounting.service.CategoryService;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/categories")
public class CategoryController {
    private final CategoryService categoryService;

    public CategoryController(CategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @GetMapping
    public List<Category> list() {
        return categoryService.findAll();
    }

    @PostMapping
    public Category create(@RequestBody Map<String, String> body) {
        return categoryService.create(body.get("name"), body.get("icon"), body.get("color"));
    }
}
