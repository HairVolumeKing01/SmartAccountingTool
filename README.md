# 省钱小管家 — SmartAccountingTool

一个可爱豪华风格的多用户智能记账工具。支持自然语言记账、AI 智能分析、预算超限恐吓提醒。

## 功能

- **用户系统** — 注册/登录/退出，Token 认证+过期机制，多用户数据隔离，自带演示账号
- **安全防护** — 密码复杂度校验（大小写+数字≥8位）、重复登录拦截、登录/注册请求限流、BCrypt 加密
- **智能记账** — 手动记录或 AI 对话自然语言记账（"午饭花了25块" 直接入账）
- **AI 助手** — 悬浮球唤起聊天面板，自动解析消费、分析支出、给出省钱建议。悬浮球带提示气泡轮播
- **多维报表** — 分类饼图、月/周支出对比柱状图、月份对比，无记录时友好引导
- **预算管控** — 按分类设置月/周预算，实时进度条（绿→黄→红），上限 100%
- **超限威胁** — 超预算时全屏弹窗，按超出金额分级恐吓（轻度→中度→重度→极度）
- **登录动画** — 5 秒全屏动画（瘪钱包→膨胀→金币爆炸→"欢迎使用省钱小管家"），可跳过
- **豪华设计** — 黄色系主题配色、全局硬币纹理背景、Font Awesome 图标、Inter 字体、圆角卡片

## 截图

### 登录弹窗
![登录页](images/screenshot1.png)

### 登录动画
![登录动画](images/screenshot2.png)

### 欢迎页
![欢迎页](images/screenshot3.png)

### 记账页
![记账页](images/screenshot4.png)

### 报表页
![报表页](images/screenshot5.png)

### 报表空态
![报表空态](images/screenshot6.png)

### 预算页
![预算页](images/screenshot7.png)

### 超限威胁
![超限威胁](images/screenshot8.png)

### AI 聊天
![AI 聊天](images/screenshot9.png)

### 登录提醒
![登录提醒](images/screenshot10.png)

## 技术栈

| 层 | 技术 |
|---|------|
| 前端 | HTML5 + CSS3 + Vanilla JS + Chart.js + Font Awesome 6 |
| 后端 | Java 17 + Spring Boot 3.4 + JPA |
| 安全 | Spring Security Crypto (BCrypt) + Guava RateLimiter |
| 数据库 | MySQL 8.0 |
| AI | DeepSeek API（OpenAI 兼容格式） |
| 测试 | JUnit + Mockito + H2 内存数据库 |
| 构建 | Maven |

## 环境要求

- **JDK 17** 或以上
- **MySQL 8.0** 或以上
- **Maven 3.6** 或以上
- **DeepSeek API Key**（用于 AI 助手功能，可选）

## 快速启动

### 1. 创建数据库

```sql
CREATE DATABASE smart_accounting DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. 配置数据库连接

编辑 `src/main/resources/application.yml`：

```yaml
spring:
  datasource:
    url: jdbc:mysql://localhost:3306/smart_accounting?useSSL=false&serverTimezone=Asia/Shanghai&allowPublicKeyRetrieval=true&characterEncoding=utf-8
    username: root             # 改为你的 MySQL 用户名
    password: your-password    # 改为你的 MySQL 密码
```

### 3. 配置 AI 助手（可选）

#### 获取 API Key

1. 访问 [platform.deepseek.com](https://platform.deepseek.com/) 注册账号
2. 在 **API Keys** 页面创建一个 Key
3. 新用户通常有免费额度

#### 设置环境变量（推荐）

```bash
# Windows PowerShell
$env:DEEPSEEK_API_KEY = "sk-xxxxxxxxxxxxxxxx"

# Linux / macOS
export DEEPSEEK_API_KEY="sk-xxxxxxxxxxxxxxxx"
```

### 4. 启动应用

```bash
cd SmartAccountingTool
mvn spring-boot:run
```

### 5. 打开浏览器

访问 `http://localhost:8080`

首次启动 JPA 自动建表，预置 8 个支出分类和一个演示账号。

### 6. 登录

| 用户名 | 密码 |
|--------|------|
| `demo` | `Demo1234` |

> Demo 账号每次登录自动清空所有数据，可随意测试玩耍。也可注册自己的账号，数据完全隔离。

## 使用指南

### 登录动画

点击登录后播放 5 秒全屏动画：屏幕中央褐色钱包逐渐膨胀→金币爆开飞溅满屏→背景转为奶油色→"欢迎使用省钱小管家"浮现。右上角有跳过按钮+倒计时。点击跳过或动画结束自动进入主界面。

### 记账页

- 填写金额、选择/输入分类、日期、备注，点击「记录支出」
- 分类支持下拉选择或直接输入新分类名
- 列表支持按日期和分类筛选
- 新记录插入在最上方（按时间倒序）
- 每条记录可编辑或删除

### 报表页

- **月度报表** — 饼图+柱状图显示各分类占比
- **周报表** — 按周汇总柱状图
- **月对比** — 两个月份消费对比
- 无记录时显示引导文案提示使用 AI 聊天记账

### 预算页

- 为每个分类设置月度或每周预算上限
- 实时进度条：绿色（安全）→ 黄色（80%+）→ 红色（超支），上限 100%
- 超预算后触发威胁弹窗（四级恐吓）
- 每条预算可编辑或删除

### AI 助手

点击右下角悬浮球打开 AI 聊天面板。悬浮球会自动弹出引导提示词（每 60 秒轮换），鼠标悬停也弹出。

| 你说 | AI 做什么 |
|------|----------|
| "今天午饭吃面花了25" | 自动创建一笔餐饮支出 |
| "帮我分析本月消费" | 读取真实数据，指出超支项 |
| "哪些地方超预算了" | 对比预算，提醒控制消费 |

## 配置说明

```yaml
auth:
  rate-limit: 0.5    # 登录/注册限流（每秒允许次数），测试环境设为 100

ai:
  api-key: ${DEEPSEEK_API_KEY:your-key}
  model: deepseek-chat
```

## 项目结构

```
SmartAccountingTool/
├── pom.xml
├── README.md
└── src/
    ├── main/java/com/accounting/
    │   ├── SmartAccountingApplication.java
    │   ├── config/
    │   │   ├── LoginInterceptor.java
    │   │   ├── WebConfig.java
    │   │   └── GlobalExceptionHandler.java
    │   ├── entity/           # User / Category / Expense / Budget
    │   ├── repository/       # 数据访问层
    │   ├── service/          # AuthService / AiService / ReportService 等
    │   └── controller/       # REST API
    ├── main/resources/
    │   ├── application.yml
    │   └── static/
    │       ├── index.html
    │       ├── css/style.css
    │       └── js/app.js
    └── test/
        ├── java/com/accounting/AllInOneTest.java
        └── resources/application-test.yml
```

## 常见问题

**Q: 启动报 Access denied for user 'root'@'localhost'**
A: MySQL 用户名或密码错误，检查 `application.yml` 配置。

**Q: AI 助手报 "AI 服务返回错误（HTTP 401）"**
A: DeepSeek API Key 不正确或未设置。

**Q: 页面空白**
A: 确保通过 `http://localhost:8080` 访问，不要直接打开 `index.html` 文件。

**Q: 未登录点击没反应**
A: 系统要求先登录。使用演示账号 `demo` / `Demo1234` 快速体验。
