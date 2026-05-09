package com.accounting.service;

import com.accounting.entity.Category;
import com.accounting.entity.Expense;
import com.accounting.repository.ExpenseRepository;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Service
public class ExpenseService {
    private final ExpenseRepository expenseRepository;
    private final CategoryService categoryService;

    public ExpenseService(ExpenseRepository expenseRepository, CategoryService categoryService) {
        this.expenseRepository = expenseRepository;
        this.categoryService = categoryService;
    }

    public List<Expense> findAll(Long userId, LocalDate start, LocalDate end, Long categoryId) {
        if (start == null) start = LocalDate.now().withDayOfMonth(1);
        if (end == null) end = LocalDate.now();
        if (categoryId != null) {
            return expenseRepository.findByUserIdAndCategoryIdAndExpenseDateBetween(userId, categoryId, start, end);
        }
        return expenseRepository.findByUserIdAndExpenseDateBetweenOrderByExpenseDateDesc(userId, start, end);
    }

    public Expense create(Long userId, BigDecimal amount, Long categoryId, String description, LocalDate expenseDate) {
        Category category = categoryService.findById(categoryId);
        if (category == null) throw new RuntimeException("分类不存在");
        Expense expense = new Expense();
        expense.setUserId(userId);
        expense.setAmount(amount);
        expense.setCategory(category);
        expense.setDescription(description);
        expense.setExpenseDate(expenseDate != null ? expenseDate : LocalDate.now());
        return expenseRepository.save(expense);
    }

    public void delete(Long id) {
        expenseRepository.deleteById(id);
    }

    public Expense update(Long id, BigDecimal amount, Long categoryId, String description, LocalDate expenseDate) {
        Expense expense = expenseRepository.findById(id).orElse(null);
        if (expense == null) throw new RuntimeException("支出记录不存在");
        Category category = categoryService.findById(categoryId);
        if (category == null) throw new RuntimeException("分类不存在");
        expense.setAmount(amount);
        expense.setCategory(category);
        expense.setDescription(description);
        expense.setExpenseDate(expenseDate != null ? expenseDate : LocalDate.now());
        return expenseRepository.save(expense);
    }

    public BigDecimal sumByCategoryAndRange(Long userId, Long categoryId, LocalDate start, LocalDate end) {
        return expenseRepository.sumAmountByCategoryAndDateRange(userId, categoryId, start, end);
    }

    public List<Object[]> sumGroupByCategory(Long userId, LocalDate start, LocalDate end) {
        return expenseRepository.sumGroupByCategory(userId, start, end);
    }
}
