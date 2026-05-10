package com.accounting.service;

import com.accounting.entity.Budget;
import com.accounting.entity.Category;
import com.accounting.repository.BudgetRepository;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class BudgetService {
    private final BudgetRepository budgetRepository;
    private final CategoryService categoryService;

    public BudgetService(BudgetRepository budgetRepository, CategoryService categoryService) {
        this.budgetRepository = budgetRepository;
        this.categoryService = categoryService;
    }

    public List<Budget> findAll(Long userId) {
        return budgetRepository.findByUserId(userId);
    }

    public Budget save(Long userId, Long categoryId, BigDecimal amount, String periodType) {
        Category category = categoryService.findById(categoryId);
        if (category == null) throw new RuntimeException("分类不存在");

        if (budgetRepository.findByUserIdAndCategoryId(userId, categoryId).isPresent()) {
            throw new RuntimeException("该记录已存在，请勿重复操作");
        }
        Budget budget = new Budget();
        budget.setUserId(userId);
        budget.setCategory(category);
        budget.setAmount(amount);
        budget.setPeriodType(periodType != null ? periodType : "MONTHLY");
        budget.setUpdatedAt(LocalDateTime.now());
        return budgetRepository.save(budget);
    }

    public Budget update(Long id, Long userId, Long categoryId, BigDecimal amount, String periodType) {
        Budget budget = budgetRepository.findById(id).orElseThrow(() -> new RuntimeException("预算记录不存在"));
        if (!budget.getUserId().equals(userId)) throw new RuntimeException("无权操作");
        Category category = categoryService.findById(categoryId);
        if (category == null) throw new RuntimeException("分类不存在");
        budget.setCategory(category);
        budget.setAmount(amount);
        budget.setPeriodType(periodType != null ? periodType : "MONTHLY");
        budget.setUpdatedAt(LocalDateTime.now());
        return budgetRepository.save(budget);
    }

    public void delete(Long id) {
        budgetRepository.deleteById(id);
    }

    public Optional<Budget> findByUserIdAndCategoryId(Long userId, Long categoryId) {
        return budgetRepository.findByUserIdAndCategoryId(userId, categoryId);
    }
}
