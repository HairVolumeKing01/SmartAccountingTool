package com.accounting.controller;

import com.accounting.service.ReportService;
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

    @GetMapping("/monthly")
    public Map<String, Object> monthly(@RequestParam int year, @RequestParam int month) {
        return reportService.monthlyReport(year, month);
    }

    @GetMapping("/weekly")
    public List<Map<String, Object>> weekly(@RequestParam int year, @RequestParam int month) {
        return reportService.weeklyReport(year, month);
    }

    @GetMapping("/comparison")
    public Map<String, Object> comparison(@RequestParam String periodType,
                                          @RequestParam String period1,
                                          @RequestParam String period2) {
        return reportService.comparison(periodType, period1, period2);
    }

    @GetMapping("/budget-check")
    public List<Map<String, Object>> budgetCheck() {
        return reportService.budgetCheck();
    }
}
