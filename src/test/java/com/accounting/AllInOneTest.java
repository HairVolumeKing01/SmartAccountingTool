package com.accounting;

import com.accounting.entity.Category;
import com.accounting.repository.BudgetRepository;
import com.accounting.repository.CategoryRepository;
import com.accounting.repository.ExpenseRepository;
import com.accounting.repository.UserRepository;
import com.accounting.service.AiService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * 综合测试类 —— 覆盖用户注册登录、鉴权拦截、预算保存、AI 自然语言解析记账、AI 对话。
 * 使用 JUnit 5 + MockMvc + H2 内存数据库，Mock DeepSeek API 不真实调用。
 * 每个测试方法上方的注释说明该测试的目的。
 * 断言失败时，通过阅读测试方法注释和对应断言行即可快速定位问题。
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class AllInOneTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private AiService aiService;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private BudgetRepository budgetRepository;

    @Autowired
    private ExpenseRepository expenseRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private String testToken;
    private Long testUserId;
    private Long categoryIdFood;
    private Long categoryIdTraffic;
    private Long categoryIdShopping;

    @BeforeEach
    void setUp() throws Exception {
        // 重置 Mock，避免测试间相互影响
        reset(aiService);

        // 清理数据（按依赖顺序，避免外键约束问题）
        budgetRepository.deleteAll();
        budgetRepository.flush();
        expenseRepository.deleteAll();
        expenseRepository.flush();
        userRepository.deleteAll();
        userRepository.flush();
        categoryRepository.deleteAll();
        categoryRepository.flush();

        // 创建测试分类
        categoryIdFood = categoryRepository.save(new Category("餐饮", "🍽️", "#FF9AA2")).getId();
        categoryIdTraffic = categoryRepository.save(new Category("交通", "🚗", "#FFB7B2")).getId();
        categoryIdShopping = categoryRepository.save(new Category("购物", "🛍️", "#FFE599")).getId();

        // 注册测试用户，获取 token
        String registerJson = "{\"username\":\"testuser\",\"password\":\"123456\"}";
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerJson))
                .andReturn();
        String response = result.getResponse().getContentAsString();
        testToken = objectMapper.readTree(response).get("token").asText();
        testUserId = userRepository.findByToken(testToken).orElseThrow().getId();
    }

    // ==================== 用户注册登录 ====================

    /**
     * 注册成功，返回 200 和 token
     */
    @Test
    @Order(1)
    @DisplayName("注册成功，返回 200 和 token")
    void testRegisterSuccess() throws Exception {
        String json = "{\"username\":\"newuser\",\"password\":\"abc123\"}";
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").exists())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.username").value("newuser"));
    }

    /**
     * 重复注册同一用户名，返回中文错误提示（含「已存在」或「重复」）
     */
    @Test
    @Order(2)
    @DisplayName("重复注册同一用户名，返回中文错误提示（含「已存在」或「重复」）")
    void testRegisterDuplicate() throws Exception {
        // 先注册一次
        String json = "{\"username\":\"dupuser\",\"password\":\"abc123\"}";
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk());

        // 再次用同一用户名注册，应返回 500，错误信息包含「已存在」或「重复」
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().is5xxServerError())
                .andExpect(jsonPath("$.message").value(
                        anyOf(containsString("已存在"), containsString("重复"))));
    }

    /**
     * 登录成功，返回 200 和 token
     */
    @Test
    @Order(3)
    @DisplayName("登录成功，返回 200 和 token")
    void testLoginSuccess() throws Exception {
        // 先注册
        String registerJson = "{\"username\":\"loginuser\",\"password\":\"pass123\"}";
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerJson))
                .andExpect(status().isOk());

        // 登录
        String loginJson = "{\"username\":\"loginuser\",\"password\":\"pass123\"}";
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").exists())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.username").value("loginuser"));
    }

    /**
     * 密码错误登录失败，返回中文错误提示
     */
    @Test
    @Order(4)
    @DisplayName("密码错误登录失败，返回中文错误提示")
    void testLoginWrongPassword() throws Exception {
        // 先注册
        String registerJson = "{\"username\":\"pwduser\",\"password\":\"correct\"}";
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerJson))
                .andExpect(status().isOk());

        // 用错误密码登录，应返回 500 并包含中文错误提示
        String loginJson = "{\"username\":\"pwduser\",\"password\":\"wrongpass\"}";
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson))
                .andExpect(status().is5xxServerError())
                .andExpect(jsonPath("$.message").exists());
    }

    /**
     * 用户不存在登录失败，返回中文错误提示
     */
    @Test
    @Order(5)
    @DisplayName("用户不存在登录失败，返回中文错误提示")
    void testLoginNonexistentUser() throws Exception {
        String loginJson = "{\"username\":\"nobody\",\"password\":\"whatever\"}";
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson))
                .andExpect(status().is5xxServerError())
                .andExpect(jsonPath("$.message").exists());
    }

    // ==================== 鉴权拦截 ====================

    /**
     * 不带 token 访问支出接口，返回 401
     */
    @Test
    @Order(6)
    @DisplayName("不带 token 访问支出接口，返回 401")
    void testAccessWithoutToken() throws Exception {
        mockMvc.perform(get("/api/expenses"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("请先登录"));
    }

    /**
     * 带有效 token 访问支出接口，返回 200
     */
    @Test
    @Order(7)
    @DisplayName("带有效 token 访问支出接口，返回 200")
    void testAccessWithValidToken() throws Exception {
        mockMvc.perform(get("/api/expenses")
                        .header("Authorization", "Bearer " + testToken))
                .andExpect(status().isOk());
    }

    // ==================== 预算保存 ====================

    /**
     * 正常保存预算，返回 200，响应包含预算 id、金额和周期类型
     */
    @Test
    @Order(8)
    @DisplayName("正常保存预算，返回 200")
    void testSaveBudgetSuccess() throws Exception {
        String json = "{\"categoryId\":" + categoryIdFood
                + ",\"amount\":500,\"periodType\":\"MONTHLY\"}";
        mockMvc.perform(post("/api/budgets")
                        .header("Authorization", "Bearer " + testToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.amount").value(500.0))
                .andExpect(jsonPath("$.periodType").value("MONTHLY"));
    }

    /**
     * 同一分类重复保存预算，返回中文提示「该记录已存在，请勿重复操作」
     */
    @Test
    @Order(9)
    @DisplayName("同一分类重复保存预算，返回中文提示「该记录已存在，请勿重复操作」")
    void testSaveBudgetDuplicate() throws Exception {
        String json = "{\"categoryId\":" + categoryIdTraffic
                + ",\"amount\":300,\"periodType\":\"MONTHLY\"}";

        // 首次保存应成功
        mockMvc.perform(post("/api/budgets")
                        .header("Authorization", "Bearer " + testToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk());

        // 同一分类再次保存应失败，提示「该记录已存在，请勿重复操作」
        mockMvc.perform(post("/api/budgets")
                        .header("Authorization", "Bearer " + testToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().is5xxServerError())
                .andExpect(jsonPath("$.message").value("该记录已存在，请勿重复操作"));
    }

    // ==================== AI 自然语言解析记账 ====================

    /**
     * Mock AI 返回：发送「午饭花了25块」，验证解析出分类=餐饮、金额=25
     */
    @Test
    @Order(10)
    @DisplayName("Mock AI 返回：发送「午饭花了25块」，验证解析出分类=餐饮、金额=25")
    void testAiParseLunch() throws Exception {
        // Mock AI 识别出餐饮分类、金额 25 元
        when(aiService.chat(eq(testUserId), eq("午饭花了25块")))
                .thenReturn(Map.of("reply", "已记录：餐饮 25.00元，午饭开销合理～",
                        "expenseCreated", true,
                        "actions", List.of()));

        mockMvc.perform(post("/api/ai/chat")
                        .header("Authorization", "Bearer " + testToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"午饭花了25块\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.expenseCreated").value(true))
                .andExpect(jsonPath("$.reply").value(containsString("餐饮")))
                .andExpect(jsonPath("$.reply").value(containsString("25")));

        verify(aiService, times(1)).chat(eq(testUserId), eq("午饭花了25块"));
    }

    /**
     * Mock AI 返回：发送「打车去公司30元」，验证解析出分类=交通、金额=30
     */
    @Test
    @Order(11)
    @DisplayName("Mock AI 返回：发送「打车去公司30元」，验证解析出分类=交通、金额=30")
    void testAiParseTaxi() throws Exception {
        // Mock AI 识别出交通分类、金额 30 元
        when(aiService.chat(eq(testUserId), eq("打车去公司30元")))
                .thenReturn(Map.of("reply", "已记录：交通 30.00元，下次试试公交更省钱哦！",
                        "expenseCreated", true,
                        "actions", List.of()));

        mockMvc.perform(post("/api/ai/chat")
                        .header("Authorization", "Bearer " + testToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"打车去公司30元\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.expenseCreated").value(true))
                .andExpect(jsonPath("$.reply").value(containsString("交通")))
                .andExpect(jsonPath("$.reply").value(containsString("30")));

        verify(aiService, times(1)).chat(eq(testUserId), eq("打车去公司30元"));
    }

    /**
     * Mock AI 返回：发送「超市买东西花了128.5」，验证解析出分类=购物、金额=128.5
     */
    @Test
    @Order(12)
    @DisplayName("Mock AI 返回：发送「超市买东西花了128.5」，验证解析出分类=购物、金额=128.5")
    void testAiParseShopping() throws Exception {
        // Mock AI 识别出购物分类、金额 128.5 元
        when(aiService.chat(eq(testUserId), eq("超市买东西花了128.5")))
                .thenReturn(Map.of("reply", "已记录：购物 128.50元，超市购物要记得比价哦！",
                        "expenseCreated", true,
                        "actions", List.of()));

        mockMvc.perform(post("/api/ai/chat")
                        .header("Authorization", "Bearer " + testToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"超市买东西花了128.5\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.expenseCreated").value(true))
                .andExpect(jsonPath("$.reply").value(containsString("购物")))
                .andExpect(jsonPath("$.reply").value(containsString("128.5")));

        verify(aiService, times(1)).chat(eq(testUserId), eq("超市买东西花了128.5"));
    }

    /**
     * Mock AI 返回：发送无效内容「今天天气不错」，验证返回解析失败标识（无 expenseCreated 字段）
     */
    @Test
    @Order(13)
    @DisplayName("Mock AI 返回：发送无效内容「今天天气不错」，验证返回解析失败标识")
    void testAiParseInvalidContent() throws Exception {
        // Mock AI 无法解析该内容，不创建支出
        when(aiService.chat(eq(testUserId), eq("今天天气不错")))
                .thenReturn(Map.of("reply", "这好像和记账没什么关系呢～说点花钱的事吧！🐷",
                        "actions", List.of()));

        mockMvc.perform(post("/api/ai/chat")
                        .header("Authorization", "Bearer " + testToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"今天天气不错\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.expenseCreated").doesNotExist());

        verify(aiService, times(1)).chat(eq(testUserId), eq("今天天气不错"));
    }

    // ==================== AI 对话 ====================

    /**
     * Mock AI 返回：模拟发送消息，验证返回内容不为空
     */
    @Test
    @Order(14)
    @DisplayName("Mock AI 返回：模拟发送消息，验证返回内容不为空")
    void testAiChat() throws Exception {
        // Mock AI 返回一段普通对话回复
        when(aiService.chat(eq(testUserId), anyString()))
                .thenReturn(Map.of("reply", "省钱小猪提醒你：这个月餐饮花太多了，省着点！🐷💸",
                        "actions", List.of()));

        mockMvc.perform(post("/api/ai/chat")
                        .header("Authorization", "Bearer " + testToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"message\":\"帮我看看这个月花了多少钱\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reply").exists())
                .andExpect(jsonPath("$.reply").isNotEmpty());

        verify(aiService, times(1)).chat(eq(testUserId), anyString());
    }
}
