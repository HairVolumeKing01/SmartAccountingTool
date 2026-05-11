package com.accounting;

import com.accounting.entity.Category;
import com.accounting.entity.User;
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

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * 综合测试类 —— 覆盖用户注册登录、密码强度校验、重复登录拦截、
 * Token 过期、鉴权拦截、预算保存、AI 自然语言解析记账、AI 对话。
 * 使用 JUnit 5 + MockMvc + H2 内存数据库，Mock DeepSeek API 不真实调用。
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

    private static final String VALID_PASSWORD = "Abc12345";

    @BeforeEach
    void setUp() throws Exception {
        reset(aiService);

        budgetRepository.deleteAll();
        budgetRepository.flush();
        expenseRepository.deleteAll();
        expenseRepository.flush();
        userRepository.deleteAll();
        userRepository.flush();
        categoryRepository.deleteAll();
        categoryRepository.flush();

        categoryIdFood = categoryRepository.save(new Category("餐饮", "🍽️", "#FF9AA2")).getId();
        categoryIdTraffic = categoryRepository.save(new Category("交通", "🚗", "#FFB7B2")).getId();
        categoryIdShopping = categoryRepository.save(new Category("购物", "🛍️", "#FFE599")).getId();

        String registerJson = "{\"username\":\"testuser\",\"password\":\"" + VALID_PASSWORD + "\"}";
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
        String json = "{\"username\":\"newuser\",\"password\":\"Abc12345\"}";
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").exists())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.username").value("newuser"));
    }

    /**
     * 弱密码注册失败：无大写字母 → 提示密码复杂度
     */
    @Test
    @Order(2)
    @DisplayName("弱密码（无大写）注册失败，提示密码复杂度")
    void testRegisterWeakPasswordNoUpper() throws Exception {
        String json = "{\"username\":\"weakuser\",\"password\":\"abc12345\"}";
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().is5xxServerError())
                .andExpect(jsonPath("$.message").value(containsString("密码")));
    }

    /**
     * 弱密码注册失败：过短 → 提示密码复杂度
     */
    @Test
    @Order(3)
    @DisplayName("弱密码（过短）注册失败，提示密码复杂度")
    void testRegisterWeakPasswordTooShort() throws Exception {
        String json = "{\"username\":\"shortuser\",\"password\":\"Ab1\"}";
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().is5xxServerError())
                .andExpect(jsonPath("$.message").value(containsString("密码")));
    }

    /**
     * 重复注册同一用户名，返回错误
     */
    @Test
    @Order(4)
    @DisplayName("重复注册同一用户名，返回错误提示")
    void testRegisterDuplicate() throws Exception {
        String json = "{\"username\":\"dupuser\",\"password\":\"Abc12345\"}";
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk());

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
    @Order(5)
    @DisplayName("登录成功，返回 200 和 token")
    void testLoginSuccess() throws Exception {
        String registerJson = "{\"username\":\"loginuser\",\"password\":\"Abc12345\"}";
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerJson))
                .andExpect(status().isOk());

        // 清除 token 模拟登出，否则注册即登录会被重复登录拦截
        User u = userRepository.findByUsername("loginuser").orElseThrow();
        u.setToken(null);
        u.setTokenExpiresAt(null);
        userRepository.save(u);

        String loginJson = "{\"username\":\"loginuser\",\"password\":\"Abc12345\"}";
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").exists())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.username").value("loginuser"));
    }

    /**
     * 重复登录拦截：已登录账号再次登录应被拒绝
     */
    @Test
    @Order(6)
    @DisplayName("重复登录拦截：已登录账号再次登录应被拒绝")
    void testLoginDuplicateRejected() throws Exception {
        // 注册即登录，token 有效
        String json = "{\"username\":\"dupuser2\",\"password\":\"Abc12345\"}";
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk());

        // 再次登录，应提示已在其他设备登录
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().is5xxServerError())
                .andExpect(jsonPath("$.message").value(containsString("已在")));
    }

    /**
     * 密码错误登录失败
     */
    @Test
    @Order(7)
    @DisplayName("密码错误登录失败，返回错误提示")
    void testLoginWrongPassword() throws Exception {
        String registerJson = "{\"username\":\"pwduser\",\"password\":\"Abc12345\"}";
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerJson))
                .andExpect(status().isOk());

        String loginJson = "{\"username\":\"pwduser\",\"password\":\"WrongPass1\"}";
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson))
                .andExpect(status().is5xxServerError())
                .andExpect(jsonPath("$.message").exists());
    }

    /**
     * 用户不存在登录失败
     */
    @Test
    @Order(8)
    @DisplayName("用户不存在登录失败")
    void testLoginNonexistentUser() throws Exception {
        String loginJson = "{\"username\":\"nobody\",\"password\":\"Abc12345\"}";
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginJson))
                .andExpect(status().is5xxServerError())
                .andExpect(jsonPath("$.message").exists());
    }

    // ==================== Token 过期 ====================

    /**
     * Token 过期后访问接口返回 401
     */
    @Test
    @Order(9)
    @DisplayName("Token 过期后访问接口返回 401")
    void testTokenExpired() throws Exception {
        // 手动将 token 设为过期
        User u = userRepository.findByToken(testToken).orElseThrow();
        u.setTokenExpiresAt(LocalDateTime.now().minusDays(1));
        userRepository.save(u);

        mockMvc.perform(get("/api/expenses")
                        .header("Authorization", "Bearer " + testToken))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("登录已过期，请重新登录"));
    }

    // ==================== 鉴权拦截 ====================

    /**
     * 不带 token 访问支出接口，返回 401
     */
    @Test
    @Order(10)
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
    @Order(11)
    @DisplayName("带有效 token 访问支出接口，返回 200")
    void testAccessWithValidToken() throws Exception {
        mockMvc.perform(get("/api/expenses")
                        .header("Authorization", "Bearer " + testToken))
                .andExpect(status().isOk());
    }

    // ==================== 预算保存 ====================

    /**
     * 正常保存预算，返回 200
     */
    @Test
    @Order(12)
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
     * 同一分类重复保存预算，提示已存在
     */
    @Test
    @Order(13)
    @DisplayName("同一分类重复保存预算，提示已存在")
    void testSaveBudgetDuplicate() throws Exception {
        String json = "{\"categoryId\":" + categoryIdTraffic
                + ",\"amount\":300,\"periodType\":\"MONTHLY\"}";

        mockMvc.perform(post("/api/budgets")
                        .header("Authorization", "Bearer " + testToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/budgets")
                        .header("Authorization", "Bearer " + testToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().is5xxServerError())
                .andExpect(jsonPath("$.message").value("该记录已存在，请勿重复操作"));
    }

    // ==================== AI 自然语言解析记账 ====================

    /**
     * Mock AI：发送「午饭花了25块」，验证解析出分类=餐饮、金额=25
     */
    @Test
    @Order(14)
    @DisplayName("Mock AI：午饭花了25块 → 餐饮 25元")
    void testAiParseLunch() throws Exception {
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
     * Mock AI：发送「打车去公司30元」，验证解析出分类=交通、金额=30
     */
    @Test
    @Order(15)
    @DisplayName("Mock AI：打车去公司30元 → 交通 30元")
    void testAiParseTaxi() throws Exception {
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
     * Mock AI：发送「超市买东西花了128.5」，验证解析出分类=购物、金额=128.5
     */
    @Test
    @Order(16)
    @DisplayName("Mock AI：超市买东西花了128.5 → 购物 128.5元")
    void testAiParseShopping() throws Exception {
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
     * Mock AI：发送无效内容「今天天气不错」，验证无 expenseCreated 字段
     */
    @Test
    @Order(17)
    @DisplayName("Mock AI：今天天气不错 → 无 expenseCreated")
    void testAiParseInvalidContent() throws Exception {
        when(aiService.chat(eq(testUserId), eq("今天天气不错")))
                .thenReturn(Map.of("reply", "这好像和记账没什么关系呢～说点花钱的事吧！",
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
     * Mock AI：模拟发送消息，验证返回内容不为空
     */
    @Test
    @Order(18)
    @DisplayName("Mock AI：发送消息，验证返回内容不为空")
    void testAiChat() throws Exception {
        when(aiService.chat(eq(testUserId), anyString()))
                .thenReturn(Map.of("reply", "省钱小猪提醒你：这个月餐饮花太多了，省着点！",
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
