package com.accounting.controller;

import com.accounting.entity.Budget;
import com.accounting.service.BudgetService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/budgets")
public class BudgetController {
    private final BudgetService budgetService;

    public BudgetController(BudgetService budgetService) {
        this.budgetService = budgetService;
    }

    private Long getUserId(HttpServletRequest request) {
        return (Long) request.getAttribute("userId");
    }

    @GetMapping
    public List<Budget> list(HttpServletRequest request) {
        return budgetService.findAll(getUserId(request));
    }

    @PostMapping
    public Budget save(HttpServletRequest request, @RequestBody Map<String, Object> body) {
        Long categoryId = Long.valueOf(body.get("categoryId").toString());
        BigDecimal amount = new BigDecimal(body.get("amount").toString());
        String periodType = (String) body.get("periodType");
        return budgetService.save(getUserId(request), categoryId, amount, periodType);
    }

    @PutMapping("/{id}")
    public Budget update(@PathVariable Long id, HttpServletRequest request, @RequestBody Map<String, Object> body) {
        Long categoryId = Long.valueOf(body.get("categoryId").toString());
        BigDecimal amount = new BigDecimal(body.get("amount").toString());
        String periodType = (String) body.get("periodType");
        return budgetService.update(id, getUserId(request), categoryId, amount, periodType);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        budgetService.delete(id);
    }
}
