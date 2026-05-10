# 🐷 省钱小管家 — SmartAccountingTool

一个可爱风格的多用户智能记账工具，帮你养成省钱好习惯。支持自然语言记账、AI 智能分析、预算超限恐吓提醒。

## ✨ 功能

- **🔐 用户系统** — 注册/登录/退出，Token 认证，多用户数据隔离，自带演示账号
- **📝 智能记账** — 手动记录或 AI 对话自然语言记账（"午饭花了25块" 直接入账）
- **🤖 AI 助手** — 悬浮球唤起聊天面板，自动解析消费、分析支出、给出省钱建议
- **📊 多维报表** — 分类饼图、月/周支出对比柱状图、月份对比
- **🎯 预算管控** — 按分类设置 月/周 预算，实时进度条（绿色 → 黄色 → 红色）
- **💀 超限威胁** — 超预算时全屏弹窗，按超出金额分级恐吓（轻度 → 中度 → 重度 → 极度）
- **🎨 可爱 UI** — 粉色系配色、圆角卡片、弹跳动画、全中文界面

## 🛠 技术栈

| 层 | 技术 |
|---|------|
| 前端 | HTML5 + CSS3 + Vanilla JS + Chart.js |
| 后端 | Java 17 + Spring Boot 3.4 + JPA |
| 安全 | Spring Security Crypto (BCrypt) |
| 数据库 | MySQL 8.0 |
| AI | DeepSeek API（OpenAI 兼容格式） |
| 测试 | JUnit + H2 内存数据库 |
| 构建 | Maven |

## 📋 环境要求

- **JDK 17** 或以上
- **MySQL 8.0** 或以上
- **Maven 3.6** 或以上
- **DeepSeek API Key**（用于 AI 助手功能，可选）

## 🚀 快速启动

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

AI 助手功能需要 DeepSeek API Key。

#### 获取 API Key

1. 访问 [platform.deepseek.com](https://platform.deepseek.com/) 注册账号
2. 在 **API Keys** 页面创建一个 Key
3. 新用户通常有免费额度

#### 方式一：环境变量（推荐）

```bash
# Windows PowerShell
$env:DEEPSEEK_API_KEY = "sk-xxxxxxxxxxxxxxxx"

# Linux / macOS
export DEEPSEEK_API_KEY="sk-xxxxxxxxxxxxxxxx"
```

然后启动应用即可，无需修改配置文件。

#### 方式二：直接修改配置文件

编辑 `src/main/resources/application.yml`：

```yaml
ai:
  api-key: sk-xxxxxxxxxxxxxxxx  # 替换为你的 DeepSeek API Key
  model: deepseek-chat          # 模型名称，一般不需要改
```

> ⚠️ **注意**：不要将包含真实 API Key 的配置文件提交到 Git！推荐使用环境变量方式。

### 4. 启动应用

```bash
cd SmartAccountingTool
mvn spring-boot:run
```

### 5. 打开浏览器

访问 `http://localhost:8080`

首次启动 JPA 会自动建表，并预置 8 个支出分类（餐饮、交通、购物、娱乐、住房、医疗、教育、其他）和一个演示账号。

### 6. 登录

系统启动后会自动创建一个演示账号：

| 用户名 | 密码 |
|--------|------|
| `demo` | `demo` |

也可以点击「注册」创建自己的账号，每个用户的数据完全隔离。

## 📖 使用指南

### 认证

- 点击右上角「🔑 登录」进行登录或注册
- 未登录时，操作任何功能都会自动弹出登录提示
- 登录后右上角显示当前用户名，登录按钮自动隐藏，点击退出可注销

![登录页面](images/screenshot1.png)
![登录提醒页面](images/screenshot6.png)

### 记账页

- 填写金额、选择/输入分类、日期、备注，点击「记录支出」
- 分类支持下拉选择已有分类，也支持键盘输入自定义新分类名
- 支出列表支持按日期范围和分类筛选
- 每条记录可 ✏️ **编辑** 或 🗑️ **删除**

![记账页面](images/screenshot2.png)

### 报表页

- **月度报表** — 饼图显示当月各分类占比 + 柱状图
- **周报表** — 按周汇总的柱状图
- **月对比** — 两个月份的消费柱状图对比

![报表页面](images/screenshot3.png)

### 预算页

- 为每个分类设置月度或每周预算上限
- 彩色进度条实时显示支出占比：绿色（安全）→ 黄色（80%+）→ 红色（超支）
- 超预算后，记账时会触发威胁弹窗（按超支金额分四个等级恐吓）
- 每条预算可 ✏️ **编辑** 或 🗑️ **删除**

![预算页面](images/screenshot4.png)
![超预算威胁弹窗](images/screenshot7.png)
![超预算威胁弹窗](images/screenshot10.png)
![超预算威胁弹窗](images/screenshot8.png)
![超预算威胁弹窗](images/screenshot9.png)

### AI 助手

点击右下角 🐷 悬浮球打开 AI 聊天面板，直接用自然语言对话：

| 你说 | AI 做什么 |
|------|----------|
| "今天午饭吃面花了25" | 自动创建一笔餐饮支出 |
| "帮我分析本月消费" | 读取真实数据，指出超支项，给省钱建议 |
| "哪些地方超预算了" | 对比预算，批评乱花钱的习惯 |

也支持快捷按钮一键唤起常用指令。

![AI助手](images/screenshot5.png)

## ⚙️ AI 配置说明

AI 功能使用 **DeepSeek API**，相关配置：

| 文件 | 作用 |
|------|------|
| `application.yml` 中的 `ai:` 段 | API Key 和模型名称配置 |
| `AiService.java` | API 调用逻辑（可改 endpoint 换成其他兼容 OpenAI 格式的服务） |

**配置项说明：**

```yaml
ai:
  api-key: ${DEEPSEEK_API_KEY:your-deepseek-api-key}
  # 优先读取环境变量 DEEPSEEK_API_KEY，未设置时使用冒号后的默认值
  model: deepseek-chat
  # DeepSeek 模型，可选 deepseek-chat / deepseek-reasoner
```

**切换到其他 AI 服务：**

如果你的服务兼容 OpenAI 的 `/v1/chat/completions` 格式（如 OpenAI、通义千问、Moonshot 等），只需修改 `AiService.java` 中的 API 地址：

```java
// DeepSeek 地址
.uri(URI.create("https://api.deepseek.com/v1/chat/completions"))
```

## 📁 项目结构

```
SmartAccountingTool/
├── pom.xml
├── README.md
└── src/
    ├── main/java/com/accounting/
    │   ├── SmartAccountingApplication.java
    │   ├── config/             # 配置（拦截器、异常处理、Web MVC）
    │   │   ├── LoginInterceptor.java       # 登录拦截器
    │   │   ├── WebConfig.java              # 注册拦截器
    │   │   └── GlobalExceptionHandler.java # 全局异常处理
    │   ├── entity/             # JPA 实体
    │   │   ├── User.java       # 用户
    │   │   ├── Category.java   # 支出分类
    │   │   ├── Expense.java    # 支出记录
    │   │   └── Budget.java     # 预算
    │   ├── repository/         # 数据访问层
    │   ├── service/            # 业务逻辑
    │   │   ├── AuthService.java      # 认证 + 演示账号初始化
    │   │   ├── AiService.java        # AI 对话 + DeepSeek API
    │   │   ├── ReportService.java    # 报表生成 + 预算检查
    │   │   └── ...
    │   └── controller/         # REST API
    │       ├── AuthController.java   # 注册/登录/退出
    │       └── ...
    ├── main/resources/
    │   ├── application.yml     # 配置文件
    │   └── static/             # 前端静态资源
    │       ├── index.html
    │       ├── css/style.css
    │       └── js/app.js
    └── test/                   # 测试代码
```

## 🐛 常见问题

**Q: 启动报 Access denied for user 'root'@'localhost'**
A: MySQL 用户名或密码不对，检查 `application.yml` 中的数据库配置。

**Q: AI 助手报 "AI 服务返回错误（HTTP 401）"**
A: DeepSeek API Key 不正确或未设置，检查环境变量 `DEEPSEEK_API_KEY` 或配置文件。

**Q: AI 助手报 "AI 暂时无法连接"**
A: 网络无法访问 `api.deepseek.com`，可能需要配置代理。

**Q: 页面打开是空白**
A: 确保通过 `http://localhost:8080` 访问（Spring Boot 托管静态资源），不要直接打开 `index.html` 文件。

**Q: 未登录点击功能没反应**
A: 系统要求先登录才能使用。点击右上角「登录」，使用演示账号 `demo` / `demo` 快速体验。
