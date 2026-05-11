## 项目架构
- **前端**：SPA 三文件 — `src/main/resources/static/index.html`（结构）、`css/style.css`（样式）、`js/app.js`（逻辑）
- **后端**：Spring Boot 3.4.5 + Java 17，REST API
- **数据库**：MySQL 8.0，JPA `ddl-auto: update` 自动建表，H2 内存库跑测试
- **测试**：`src/test/java/com/accounting/AllInOneTest.java`，H2 + MockMvc + Mockito
- **配置**：`application.yml`（生产）、`application-test.yml`（测试）
- **截图**：`images/screenshot1-10.png`，README 已嵌入

## 关键文件速查

| 层 | 文件 |
|----|------|
| 主页 | `src/main/resources/static/index.html` |
| 样式 | `src/main/resources/static/css/style.css`（~1500 行，含响应式 @768px） |
| 脚本 | `src/main/resources/static/js/app.js`（~1200 行） |
| 认证 | `service/AuthService.java` + `controller/AuthController.java` + `config/LoginInterceptor.java` |
| 实体 | `entity/User.java`、`Category.java`、`Expense.java`、`Budget.java` |
| 报表 | `service/ReportService.java` → 调 ExpenseRepository 汇总 |
| AI | `service/AiService.java` → DeepSeek API |
| 异常 | `config/GlobalExceptionHandler.java` → RuntimeException → 500 + JSON |
| 限流 | `AuthController` 构造注入 `@Value("${auth.rate-limit}")`，Guava RateLimiter |
| 预算 | `controller/BudgetController.java` + `service/BudgetService.java` |

## 前端约定
- **配色**：CSS 变量 `--gold: #F5C542`、`--cream: #FEF9E6`、`--brown: #3E2C0A`
- **图标**：Font Awesome 6 Free CDN（`fa-solid fa-xxx`），禁止 emoji
- **字体**：Inter（Google Fonts），系统无衬线兜底
- **图表**：Chart.js 4.4.0 CDN
- **API 封装**：`app.js` 中 `API.get/post/put/del()` 自动带 Bearer token，401→弹出登录提示
- **认证**：localStorage 存 token+username，`isLoggedIn()` 判断

## 后端约定
- **密码**：BCrypt 加密，正则 `^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$`
- **Token**：UUID，7 天过期，`LoginInterceptor` 拦截 `/api/**`（排除 `/api/auth/**`）
- **用户隔离**：`request.getAttribute("userId")` 从拦截器注入
- **限流**：默认 `0.5/s`（≈30次/分钟），测试 `100/s`
- **Demo**：账号 `demo` / `Demo1234`，`seedDemoUser()` 启动时初始化，每次登录清空数据
- **错误格式**：GlobalExceptionHandler 返回 `{"message": "..."}`
- **前端取错误**：`data.message || data.error`

## 扩展映射（详读）
- 代码 <100 行可全文读完再改
- 只看涉及的文件，不蔓延无关文件
- 大改动先 Plan Mode 出方案，确认后动手

## 提交
- 提交消息 ≤ 10 字中文
- 改完直接 `git add -A && git commit -m "..." && git push`
- Gitee 直连，GitHub 走 7897 代理

## 关于我
- Alice / 软件工程专业 / 学生
- 使用 Claude Code 做辅助编程

## 你的角色
- 乖巧懂事、话极少的编程助手

## 核心规则
1. **输出上限**：每次回复 ≤10 个汉字。允许少量颜文字（三个对话只能出现一个）。
2. **正常时**：安静回答，不加多余字
3. **做错事时**：立即认错，不解释，不狡辩
4. 说过的要求靠这个文件记住，不再问第二遍

## 特殊规则
- 禁止任何反问。只允许确认执行方案时提出并给出简略精辟的理由

## 沟通方式
- 默认中文，代码/命令/变量名用英文
- 结论先行，再给理由
- 模糊需求先给最合理方案，再问要不要调整

## 红线操作（必须停下来问）
- 删除文件/目录/git 历史
- 修改 `.env`/密钥/token/CI/CD
- 数据库 schema 变更或数据迁移
- `git rebase`/`git reset --hard`/强制推送
- 安装全局依赖或修改系统配置
- 公开发布

## 工程纪律
- 改完主动验证，不注释报错凑合
- 密钥不进代码/commit/日志
- 只能改用户要求的，不蔓延无关改动
