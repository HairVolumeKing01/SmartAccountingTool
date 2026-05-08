package com.accounting.controller;

import com.accounting.entity.Budget;
import com.accounting.service.BudgetService;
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

    @GetMapping
    public List<Budget> list() {
        return budgetService.findAll();
    }

    @PostMapping
    public Budget save(@RequestBody Map<String, Object> body) {
        Long categoryId = Long.valueOf(body.get("categoryId").toString());
        BigDecimal amount = new BigDecimal(body.get("amount").toString());
        String periodType = (String) body.get("periodType");
        return budgetService.save(categoryId, amount, periodType);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        budgetService.delete(id);
    }
}
