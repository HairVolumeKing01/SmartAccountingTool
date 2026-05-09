package com.accounting.controller;

import com.accounting.entity.Expense;
import com.accounting.service.ExpenseService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/expenses")
public class ExpenseController {
    private final ExpenseService expenseService;

    public ExpenseController(ExpenseService expenseService) {
        this.expenseService = expenseService;
    }

    private Long getUserId(HttpServletRequest request) {
        return (Long) request.getAttribute("userId");
    }

    @GetMapping
    public List<Expense> list(
            HttpServletRequest request,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate end,
            @RequestParam(required = false) Long categoryId) {
        return expenseService.findAll(getUserId(request), start, end, categoryId);
    }

    @PostMapping
    public Expense create(HttpServletRequest request, @RequestBody Map<String, Object> body) {
        BigDecimal amount = new BigDecimal(body.get("amount").toString());
        Long categoryId = Long.valueOf(body.get("categoryId").toString());
        String description = (String) body.get("description");
        LocalDate expenseDate = null;
        if (body.get("expenseDate") != null) {
            expenseDate = LocalDate.parse(body.get("expenseDate").toString());
        }
        return expenseService.create(getUserId(request), amount, categoryId, description, expenseDate);
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable Long id) {
        expenseService.delete(id);
    }

    @PutMapping("/{id}")
    public Expense update(HttpServletRequest request, @PathVariable Long id, @RequestBody Map<String, Object> body) {
        BigDecimal amount = new BigDecimal(body.get("amount").toString());
        Long categoryId = Long.valueOf(body.get("categoryId").toString());
        String description = (String) body.get("description");
        LocalDate expenseDate = null;
        if (body.get("expenseDate") != null) {
            expenseDate = LocalDate.parse(body.get("expenseDate").toString());
        }
        return expenseService.update(id, amount, categoryId, description, expenseDate);
    }
}
