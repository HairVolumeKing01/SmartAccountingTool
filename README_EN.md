# SmartAccountingTool

A cute, luxury-style multi-user smart accounting tool. Supports natural language bookkeeping, AI-powered analysis, and budget overrun scare alerts.

## Features

- **User System** — Register / Login / Logout, Token authentication + expiry, multi-user data isolation, built-in demo account
- **Security** — Password complexity validation (uppercase + lowercase + digit, ≥8 chars), duplicate login prevention, login/register rate limiting, BCrypt encryption
- **Smart Bookkeeping** — Manual entry or AI natural language bookkeeping ("spent 25 on lunch" → auto-recorded)
- **AI Assistant** — Floating ball opens chat panel, auto-parses spending, analyzes expenses, gives saving tips. Floating ball with rotating tooltip bubbles
- **Multi-dimensional Reports** — Category pie chart, monthly/weekly expense comparison bar chart, month-over-month comparison, friendly guidance when no records exist
- **Budget Management** — Set monthly/weekly budgets per category, real-time progress bar (green → yellow → red), capped at 100%
- **Overrun Threats** — Full-screen popup when budget exceeded, graded scare by overspend amount (mild → moderate → severe → extreme)
- **Login Animation** — 5-second full-screen animation (deflated wallet → inflate → coin explosion → "Welcome to SmartAccountingTool"), skippable
- **Luxury Design** — Gold color theme, global coin-texture background, Font Awesome icons, Inter font, rounded cards

## Screenshots

### Login Modal
![Login](images/screenshot1.png)

### Login Animation
![Login Animation](images/screenshot2.png)

### Welcome Page
![Welcome](images/screenshot3.png)

### Bookkeeping Page
![Bookkeeping](images/screenshot4.png)

### Reports Page
![Reports](images/screenshot5.png)

### Reports Empty State
![Reports Empty](images/screenshot6.png)

### Budget Page
![Budget](images/screenshot7.png)

### Overrun Threat
![Overrun Threat](images/screenshot8.png)

### AI Chat
![AI Chat](images/screenshot9.png)

### Login Reminder
![Login Reminder](images/screenshot10.png)

## Tech Stack

| Layer | Technology |
|---|------|
| Frontend | HTML5 + CSS3 + Vanilla JS + Chart.js + Font Awesome 6 |
| Backend | Java 17 + Spring Boot 3.4 + JPA |
| Security | Spring Security Crypto (BCrypt) + Guava RateLimiter |
| Database | MySQL 8.0 |
| AI | DeepSeek API (OpenAI-compatible format) |
| Testing | JUnit + Mockito + H2 in-memory database |
| Build | Maven |

## Requirements

- **JDK 17** or above
- **MySQL 8.0** or above
- **Maven 3.6** or above
- **DeepSeek API Key** (for AI assistant, optional)

## Quick Start

### 1. Create Database

```sql
CREATE DATABASE smart_accounting DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Configure Database Connection

Edit `src/main/resources/application.yml`:

```yaml
spring:
  datasource:
    url: jdbc:mysql://localhost:3306/smart_accounting?useSSL=false&serverTimezone=Asia/Shanghai&allowPublicKeyRetrieval=true&characterEncoding=utf-8
    username: root             # Change to your MySQL username
    password: your-password    # Change to your MySQL password
```

### 3. Configure AI Assistant (Optional)

#### Get API Key

1. Visit [platform.deepseek.com](https://platform.deepseek.com/) to register
2. Create a key on the **API Keys** page
3. New users typically get free credits

#### Set Environment Variable (Recommended)

```bash
# Windows PowerShell
$env:DEEPSEEK_API_KEY = "sk-xxxxxxxxxxxxxxxx"

# Linux / macOS
export DEEPSEEK_API_KEY="sk-xxxxxxxxxxxxxxxx"
```

### 4. Start the Application

```bash
cd SmartAccountingTool
mvn spring-boot:run
```

### 5. Open Browser

Visit `http://localhost:8080`

JPA auto-creates tables on first startup, with 8 preset expense categories and a demo account.

### 6. Login

| Username | Password |
|--------|------|
| `demo` | `Demo1234` |

> The demo account automatically clears all data on each login — feel free to test around. You can also register your own account with fully isolated data.

## User Guide

### Login Animation

After clicking login, a 5-second full-screen animation plays: a brown wallet at screen center gradually inflates → coins burst and scatter across the screen → background transitions to cream → "Welcome to SmartAccountingTool" fades in. A skip button + countdown is at the top right. Click skip or wait for the animation to end to enter the main interface.

### Bookkeeping Page

- Fill in amount, select/enter category, date, note, click "Record Expense"
- Category supports dropdown selection or direct text input for new categories
- List supports filtering by date and category
- New records appear at the top (reverse chronological order)
- Each record can be edited or deleted

### Reports Page

- **Monthly Report** — Pie chart + bar chart showing category proportions
- **Weekly Report** — Weekly summary bar chart
- **Month Comparison** — Compare expenses across two months
- Friendly guidance to use AI chat bookkeeping when no records exist

### Budget Page

- Set monthly or weekly budget caps for each category
- Real-time progress bar: green (safe) → yellow (80%+) → red (overspent), capped at 100%
- Budget overrun triggers threat popup (four-level scare)
- Each budget can be edited or deleted

### AI Assistant

Click the floating ball at the bottom right to open the AI chat panel. The floating ball auto-displays guide prompts (rotates every 60 seconds), also shown on mouse hover.

| You Say | AI Does |
|------|----------|
| "Spent 25 on noodles for lunch" | Auto-creates a dining expense |
| "Analyze my spending this month" | Reads real data, flags overspent items |
| "Which categories are over budget" | Compares budgets, advises spending control |

## Configuration

```yaml
auth:
  rate-limit: 0.5    # Login/register rate limit (requests per second), set to 100 for testing

ai:
  api-key: ${DEEPSEEK_API_KEY:your-key}
  model: deepseek-chat
```

## Project Structure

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
    │   ├── repository/       # Data access layer
    │   ├── service/          # AuthService / AiService / ReportService etc.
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

## FAQ

**Q: Startup error "Access denied for user 'root'@'localhost'"**
A: MySQL username or password is wrong. Check `application.yml` config.

**Q: AI assistant returns "AI service error (HTTP 401)"**
A: DeepSeek API Key is incorrect or not set.

**Q: Blank page**
A: Make sure to access via `http://localhost:8080`. Do not open `index.html` directly.

**Q: No response when clicking before login**
A: Login is required first. Use demo account `demo` / `Demo1234` for a quick trial.
