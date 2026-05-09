package com.accounting.service;

import com.accounting.entity.Budget;
import com.accounting.entity.Category;
import com.accounting.entity.Expense;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.util.*;

@Service
public class AiService {

    private static final Logger log = LoggerFactory.getLogger(AiService.class);

    @Value("${ai.api-key}")
    private String apiKey;

    @Value("${ai.model}")
    private String model;

    private final CategoryService categoryService;
    private final ExpenseService expenseService;
    private final ReportService reportService;
    private final BudgetService budgetService;
    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newHttpClient();

    public AiService(CategoryService categoryService, ExpenseService expenseService,
                     ReportService reportService, BudgetService budgetService) {
        this.categoryService = categoryService;
        this.expenseService = expenseService;
        this.reportService = reportService;
        this.budgetService = budgetService;
    }

    public Map<String, Object> chat(Long userId, String userMessage) {
        boolean[] expenseCreated = {false};
        try {
            List<Map<String, Object>> messages = new ArrayList<>();

            // 系统提示
            Map<String, Object> sysMsg = new LinkedHashMap<>();
            sysMsg.put("role", "system");
            sysMsg.put("content", buildSystemPrompt(userId));
            messages.add(sysMsg);

            // 用户消息
            Map<String, Object> userMsg = new LinkedHashMap<>();
            userMsg.put("role", "user");
            userMsg.put("content", userMessage);
            messages.add(userMsg);

            List<Map<String, Object>> tools = buildTools();

            // 工具调用循环（最多 3 轮）
            for (int round = 0; round < 3; round++) {
                Map<String, Object> body = new LinkedHashMap<>();
                body.put("model", model);
                body.put("max_tokens", 1024);
                body.put("messages", messages);
                body.put("tools", tools);

                String requestJson = mapper.writeValueAsString(body);

                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create("https://api.deepseek.com/v1/chat/completions"))
                        .header("Authorization", "Bearer " + apiKey)
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(requestJson))
                        .build();

                HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                int status = response.statusCode();
                String responseBody = response.body();

                if (status != 200) {
                    log.error("DeepSeek API returned status {}: {}", status, responseBody);
                    return errorResult("AI 服务返回错误（HTTP " + status + "），请检查 API Key 是否正确。");
                }

                Map<String, Object> respBody = mapper.readValue(responseBody, new TypeReference<>() {});
                List<Map<String, Object>> choices = (List<Map<String, Object>>) respBody.get("choices");
                if (choices == null || choices.isEmpty()) {
                    log.error("DeepSeek API response missing choices: {}", responseBody);
                    return errorResult("AI 返回了空内容，请稍后重试。");
                }

                Map<String, Object> choice = choices.get(0);
                Map<String, Object> msg = (Map<String, Object>) choice.get("message");
                String finishReason = (String) choice.getOrDefault("finish_reason", "stop");

                // 添加 assistant 消息到对话历史
                Map<String, Object> assistantMsg = new LinkedHashMap<>();
                assistantMsg.put("role", "assistant");
                if (msg.containsKey("content") && msg.get("content") != null) {
                    assistantMsg.put("content", msg.get("content"));
                }
                if (msg.containsKey("tool_calls")) {
                    assistantMsg.put("tool_calls", msg.get("tool_calls"));
                }
                messages.add(assistantMsg);

                if ("tool_calls".equals(finishReason)) {
                    List<Map<String, Object>> toolCalls = (List<Map<String, Object>>) msg.get("tool_calls");
                    for (Map<String, Object> tc : toolCalls) {
                        String toolCallId = (String) tc.get("id");
                        Map<String, Object> func = (Map<String, Object>) tc.get("function");
                        String funcName = (String) func.get("name");
                        Map<String, Object> args = mapper.readValue(
                                (String) func.get("arguments"), new TypeReference<>() {});

                        String result = executeTool(userId, funcName, args);
                        if ("create_expense".equals(funcName)) expenseCreated[0] = true;

                        Map<String, Object> toolMsg = new LinkedHashMap<>();
                        toolMsg.put("role", "tool");
                        toolMsg.put("tool_call_id", toolCallId);
                        toolMsg.put("content", result);
                        messages.add(toolMsg);
                    }
                } else {
                    return buildChatResult(msg, expenseCreated[0]);
                }
            }

            return errorResult("抱歉我处理不过来了，请再试一次～");
        } catch (Exception e) {
            log.error("AI chat error", e);
            return errorResult("AI 暂时无法连接：" + e.getMessage());
        }
    }

    private Map<String, Object> errorResult(String msg) {
        Map<String, Object> error = new LinkedHashMap<>();
        error.put("reply", msg);
        error.put("actions", List.of());
        return error;
    }

    private String buildSystemPrompt(Long userId) {
        StringBuilder sb = new StringBuilder();
        sb.append("你是「省钱小猪」🐷，一个可爱又毒舌的AI记账助手。你的核心任务是帮用户自动记账并给出省钱建议。\n\n");

        LocalDate now = LocalDate.now();
        sb.append("当前日期：").append(now).append(" ").append(now.getDayOfWeek()).append("\n\n");

        List<Category> categories = categoryService.findAll();
        sb.append("现有支出分类：\n");
        for (Category c : categories) {
            sb.append("- ").append(c.getName()).append("\n");
        }
        sb.append("\n");

        LocalDate monthStart = now.withDayOfMonth(1);
        List<Object[]> monthSummary = expenseService.sumGroupByCategory(userId, monthStart, now);
        BigDecimal monthTotal = BigDecimal.ZERO;
        for (Object[] row : monthSummary) monthTotal = monthTotal.add((BigDecimal) row[1]);
        sb.append("本月至今总支出：¥").append(monthTotal).append("\n");

        List<Budget> budgets = budgetService.findAll(userId);
        if (!budgets.isEmpty()) {
            sb.append("用户设定的预算：\n");
            for (Budget b : budgets) {
                BigDecimal spent = expenseService.sumByCategoryAndRange(userId, b.getCategory().getId(), monthStart, now);
                String pType = "WEEKLY".equals(b.getPeriodType()) ? "周" : "月";
                sb.append("- ").append(b.getCategory().getName()).append("：预算¥").append(b.getAmount())
                        .append("/").append(pType).append("，本月已花¥").append(spent).append("\n");
            }
        }
        sb.append("\n");
        sb.append("行为准则：\n");
        sb.append("1. 用户说在某方面花了钱，立即用 create_expense 工具帮他记账。分类要匹配已有分类，没有匹配的就用最接近的分类或新建\n");
        sb.append("2. 记账完成后简单确认金额和分类，给一句量身定做的省钱小贴士\n");
        sb.append("3. 如果用户要求分析消费，先用 get_spending_data 获取数据再给出建议\n");
        sb.append("4. 语气要可爱但严格！发现用户超预算时要严厉批评\n");
        sb.append("5. 每次回复控制在 2-4 句话，带 emoji");

        return sb.toString();
    }

    private List<Map<String, Object>> buildTools() {
        List<Map<String, Object>> tools = new ArrayList<>();

        // create_expense
        Map<String, Object> ceFunc = new LinkedHashMap<>();
        ceFunc.put("name", "create_expense");
        ceFunc.put("description", "为用户创建一条支出记录。当用户用自然语言描述了一笔消费时调用此工具。");
        Map<String, Object> ceParams = new LinkedHashMap<>();
        ceParams.put("type", "object");
        ceParams.put("properties", Map.of(
                "amount", Map.of("type", "number", "description", "支出金额，单位为人民币元"),
                "category", Map.of("type", "string", "description", "支出分类名称，如：餐饮、交通、购物、娱乐等"),
                "description", Map.of("type", "string", "description", "支出描述，如：午餐吃了碗面"),
                "date", Map.of("type", "string", "description", "支出日期 YYYY-MM-DD，默认为今天")
        ));
        ceParams.put("required", List.of("amount", "category"));
        ceFunc.put("parameters", ceParams);
        Map<String, Object> ceTool = new LinkedHashMap<>();
        ceTool.put("type", "function");
        ceTool.put("function", ceFunc);
        tools.add(ceTool);

        // get_spending_data
        Map<String, Object> gsFunc = new LinkedHashMap<>();
        gsFunc.put("name", "get_spending_data");
        gsFunc.put("description", "获取用户的支出数据，用于分析消费习惯和给出省钱建议。包括分类汇总、预算执行情况。");
        Map<String, Object> gsParams = new LinkedHashMap<>();
        gsParams.put("type", "object");
        gsParams.put("properties", Map.of(
                "period", Map.of("type", "string", "description", "查询周期：this_month（本月）, last_month（上月）, this_week（本周）")
        ));
        gsParams.put("required", List.of("period"));
        gsFunc.put("parameters", gsParams);
        Map<String, Object> gsTool = new LinkedHashMap<>();
        gsTool.put("type", "function");
        gsTool.put("function", gsFunc);
        tools.add(gsTool);

        return tools;
    }

    private String executeTool(Long userId, String name, Map<String, Object> input) {
        try {
            if ("create_expense".equals(name)) {
                BigDecimal amount = new BigDecimal(input.get("amount").toString());
                String categoryName = (String) input.get("category");
                String description = (String) input.getOrDefault("description", "");
                LocalDate date = LocalDate.now();
                if (input.get("date") != null) date = LocalDate.parse(input.get("date").toString());

                Category category = categoryService.findOrCreate(categoryName);
                expenseService.create(userId, amount, category.getId(), description, date);

                return "支出已创建：¥" + amount + " " + categoryName
                        + (description.isEmpty() ? "" : "（" + description + "）")
                        + " 日期：" + date;
            }

            if ("get_spending_data".equals(name)) {
                String period = (String) input.get("period");
                LocalDate now = LocalDate.now();
                LocalDate start, end;
                String periodLabel;

                switch (period) {
                    case "last_month":
                        start = now.minusMonths(1).withDayOfMonth(1);
                        end = now.withDayOfMonth(1).minusDays(1);
                        periodLabel = now.minusMonths(1).getMonthValue() + "月";
                        break;
                    case "this_week":
                        start = now.with(java.time.DayOfWeek.MONDAY);
                        end = now;
                        periodLabel = "本周";
                        break;
                    default:
                        start = now.withDayOfMonth(1);
                        end = now;
                        periodLabel = now.getMonthValue() + "月";
                }

                Map<String, Object> summary = reportService.categorySummary(userId, start, end);
                List<Map<String, Object>> budgetStatus = new ArrayList<>();
                for (Budget b : budgetService.findAll(userId)) {
                    BigDecimal spent = expenseService.sumByCategoryAndRange(userId, b.getCategory().getId(), start, end);
                    Map<String, Object> bs = new LinkedHashMap<>();
                    bs.put("category", b.getCategory().getName());
                    bs.put("budget", b.getAmount());
                    bs.put("spent", spent);
                    bs.put("periodType", b.getPeriodType());
                    budgetStatus.add(bs);
                }

                StringBuilder sb = new StringBuilder();
                sb.append(periodLabel).append("支出汇总：\n");
                sb.append("总支出：¥").append(summary.get("total")).append("\n");
                List<Map<String, Object>> items = (List<Map<String, Object>>) summary.get("items");
                for (Map<String, Object> item : items) {
                    sb.append("- ").append(item.get("icon")).append(" ")
                            .append(item.get("categoryName")).append("：¥")
                            .append(item.get("amount")).append("\n");
                }
                if (!budgetStatus.isEmpty()) {
                    sb.append("\n预算执行情况：\n");
                    for (Map<String, Object> bs : budgetStatus) {
                        sb.append("- ").append(bs.get("category")).append("：已花¥")
                                .append(bs.get("spent")).append(" / 预算¥")
                                .append(bs.get("budget"));
                        BigDecimal s = (BigDecimal) bs.get("spent");
                        BigDecimal bd = (BigDecimal) bs.get("budget");
                        if (s.compareTo(bd) > 0) sb.append(" ⚠️ 已超预算！");
                        sb.append("\n");
                    }
                }
                return sb.toString();
            }
        } catch (Exception e) {
            return "操作失败：" + e.getMessage();
        }
        return "未知工具：" + name;
    }

    private Map<String, Object> buildChatResult(Map<String, Object> msg, boolean expenseCreated) {
        String content = (String) msg.getOrDefault("content", "");
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("reply", content);
        result.put("expenseCreated", expenseCreated);
        result.put("actions", List.of());
        return result;
    }
}
