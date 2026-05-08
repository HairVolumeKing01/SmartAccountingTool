package com.accounting.service;

import com.accounting.entity.Category;
import com.accounting.repository.CategoryRepository;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class CategoryService {
    private final CategoryRepository categoryRepository;

    public CategoryService(CategoryRepository categoryRepository) {
        this.categoryRepository = categoryRepository;
    }

    public List<Category> findAll() {
        return categoryRepository.findAll();
    }

    public Category create(String name, String icon, String color) {
        Category category = new Category(name, icon, color);
        return categoryRepository.save(category);
    }

    public Category findById(Long id) {
        return categoryRepository.findById(id).orElse(null);
    }

    public Category findOrCreate(String name) {
        Category existing = categoryRepository.findAll().stream()
                .filter(c -> c.getName().equals(name))
                .findFirst().orElse(null);
        if (existing != null) return existing;

        String[] icons = {"🛒","💰","🎁","🎂","☕","🍕","🚌","✈️","🎬","🏋️","💻","📱","👗","💄","🎵","🐱","🌸","📦","🎯","🌟"};
        String[] colors = {"#FF9AA2","#FFB7B2","#FFDAC1","#B5EAD7","#C7CEEA","#E2F0CB","#FFD3B6","#D5E1DF","#F3D1DC","#C4E0F9","#FCE4D6","#D4F0F0"};
        String icon = icons[(int) (Math.random() * icons.length)];
        String color = colors[(int) (Math.random() * colors.length)];
        return create(name, icon, color);
    }
}
