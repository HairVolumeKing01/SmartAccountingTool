package com.accounting.controller;

import com.accounting.service.ReportService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reports")
public class ReportController {
    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    private Long getUserId(HttpServletRequest request) {
        return (Long) request.getAttribute("userId");
    }

    @GetMapping("/monthly")
    public Map<String, Object> monthly(HttpServletRequest request, @RequestParam int year, @RequestParam int month) {
        return reportService.monthlyReport(getUserId(request), year, month);
    }

    @GetMapping("/weekly")
    public List<Map<String, Object>> weekly(HttpServletRequest request, @RequestParam int year, @RequestParam int month) {
        return reportService.weeklyReport(getUserId(request), year, month);
    }

    @GetMapping("/comparison")
    public Map<String, Object> comparison(HttpServletRequest request,
                                          @RequestParam String periodType,
                                          @RequestParam String period1,
                                          @RequestParam String period2) {
        return reportService.comparison(getUserId(request), periodType, period1, period2);
    }

    @GetMapping("/budget-check")
    public List<Map<String, Object>> budgetCheck(HttpServletRequest request) {
        return reportService.budgetCheck(getUserId(request));
    }
}
