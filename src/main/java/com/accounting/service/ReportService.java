package com.accounting.service;

import com.accounting.entity.Budget;
import com.accounting.entity.Category;
import com.accounting.repository.ExpenseRepository;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.WeekFields;
import java.util.*;

@Service
public class ReportService {
    private final ExpenseRepository expenseRepository;
    private final CategoryService categoryService;
    private final BudgetService budgetService;

    public ReportService(ExpenseRepository expenseRepository, CategoryService categoryService, BudgetService budgetService) {
        this.expenseRepository = expenseRepository;
        this.categoryService = categoryService;
        this.budgetService = budgetService;
    }

    public Map<String, Object> categorySummary(Long userId, LocalDate start, LocalDate end) {
        List<Object[]> rows = expenseRepository.sumGroupByCategory(userId, start, end);
        List<Map<String, Object>> items = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        for (Object[] row : rows) {
            Long categoryId = (Long) row[0];
            BigDecimal amount = (BigDecimal) row[1];
            Category category = categoryService.findById(categoryId);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("categoryId", categoryId);
            item.put("categoryName", category != null ? category.getName() : "未知");
            item.put("icon", category != null ? category.getIcon() : "📌");
            item.put("color", category != null ? category.getColor() : "#ccc");
            item.put("amount", amount);
            items.add(item);
            total = total.add(amount);
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", items);
        result.put("total", total);
        return result;
    }

    public Map<String, Object> monthlyReport(Long userId, int year, int month) {
        LocalDate start = LocalDate.of(year, month, 1);
        LocalDate end = start.plusMonths(1).minusDays(1);
        if (end.isAfter(LocalDate.now())) end = LocalDate.now();
        return categorySummary(userId, start, end);
    }

    public List<Map<String, Object>> weeklyReport(Long userId, int year, int month) {
        LocalDate firstDay = LocalDate.of(year, month, 1);
        LocalDate lastDay = firstDay.plusMonths(1).minusDays(1);
        if (lastDay.isAfter(LocalDate.now())) lastDay = LocalDate.now();

        WeekFields wf = WeekFields.of(Locale.CHINA);
        Map<Integer, List<LocalDate>> weekMap = new LinkedHashMap<>();
        LocalDate d = firstDay;
        while (!d.isAfter(lastDay)) {
            int weekNum = d.get(wf.weekOfMonth());
            weekMap.computeIfAbsent(weekNum, k -> new ArrayList<>()).add(d);
            d = d.plusDays(1);
        }

        List<Map<String, Object>> weeks = new ArrayList<>();
        for (Map.Entry<Integer, List<LocalDate>> entry : weekMap.entrySet()) {
            List<LocalDate> days = entry.getValue();
            LocalDate ws = days.get(0);
            LocalDate we = days.get(days.size() - 1);
            Map<String, Object> summary = categorySummary(userId, ws, we);
            summary.put("week", entry.getKey());
            summary.put("startDate", ws.toString());
            summary.put("endDate", we.toString());
            weeks.add(summary);
        }
        return weeks;
    }

    public Map<String, Object> comparison(Long userId, String periodType, String period1, String period2) {
        String[] p1 = period1.split("-");
        String[] p2 = period2.split("-");

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("periodType", periodType);

        if ("MONTHLY".equals(periodType)) {
            int y1 = Integer.parseInt(p1[0]), m1 = Integer.parseInt(p1[1]);
            int y2 = Integer.parseInt(p2[0]), m2 = Integer.parseInt(p2[1]);
            result.put("period1", monthlyReport(userId, y1, m1));
            result.put("period2", monthlyReport(userId, y2, m2));
            result.put("period1Label", y1 + "年" + m1 + "月");
            result.put("period2Label", y2 + "年" + m2 + "月");
        }
        return result;
    }

    public List<Map<String, Object>> budgetCheck(Long userId) {
        List<Map<String, Object>> alerts = new ArrayList<>();
        List<Budget> budgets = budgetService.findAll(userId);
        LocalDate now = LocalDate.now();

        for (Budget budget : budgets) {
            LocalDate start, end;
            String periodLabel;
            if ("WEEKLY".equals(budget.getPeriodType())) {
                start = now.with(DayOfWeek.MONDAY);
                end = now.with(DayOfWeek.SUNDAY);
                periodLabel = "本周";
            } else {
                start = now.withDayOfMonth(1);
                end = now.plusMonths(1).withDayOfMonth(1).minusDays(1);
                periodLabel = "本月";
            }

            BigDecimal spent = expenseRepository.sumAmountByCategoryAndDateRange(
                    userId, budget.getCategory().getId(), start, end);

            if (spent.compareTo(budget.getAmount()) > 0) {
                Map<String, Object> alert = new LinkedHashMap<>();
                alert.put("categoryName", budget.getCategory().getName());
                alert.put("icon", budget.getCategory().getIcon());
                alert.put("budgetAmount", budget.getAmount());
                alert.put("spentAmount", spent);
                alert.put("overAmount", spent.subtract(budget.getAmount()));
                alert.put("periodType", budget.getPeriodType());
                alert.put("periodLabel", periodLabel);
                alerts.add(alert);
            }
        }
        return alerts;
    }
}
