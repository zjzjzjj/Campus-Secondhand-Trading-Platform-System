# 青禾集市 · 校园二手交易平台

面向高校校园的响应式 Web 二手闲置交易系统。学生完成校园认证后可以发布闲置、搜索筛选、收藏、站内聊天，并通过**面交申请 → 卖家确认 → 线下验货 → 交接码核验 → 双方互评**完成交易；管理员负责认证审核、举报处置、商品与用户治理。

在线交易环节全部在线下当面完成，系统不接入支付、资金托管与物流，适合作为课程设计、毕业设计与作品集项目。

> 本项目以 [jackblatch/OneStopShop](https://github.com/jackblatch/OneStopShop) 的市场产品结构与 MIT 许可为工程起点，重新设计数据模型、认证会话、实时通信、面交状态机、内容治理与界面，详见 [docs/upstream.md](docs/upstream.md)。

![青禾集市首页](docs/screenshots/desktop-home.png)

| 逛闲置与搜索 | 商品详情 |
| --- | --- |
| ![闲置列表](docs/screenshots/desktop-listings.png) | ![商品详情](docs/screenshots/desktop-listing-detail.png) |
| **面交订单与交接码** | **站内实时聊天** |
| ![面交订单](docs/screenshots/desktop-orders.png) | ![聊天](docs/screenshots/desktop-chat.png) |
| **管理后台 · 举报处理** | **移动端首页** |
| ![举报处理](docs/screenshots/desktop-admin-reports.png) | ![移动端首页](docs/screenshots/mobile-home.png) |

## 核心功能

- **账号与校园认证**：邮箱验证码注册、登录、数据库会话、封禁拦截；提交学校与学号后由管理员审核，未认证用户不能发布闲置或发起面交。
- **闲置发布与检索**：发布、编辑、草稿、上下架、恢复、删除草稿；多图上传并统一转码为 WebP；首页推荐、分类、关键词搜索（MySQL ngram 全文索引）、成色/区域/价格筛选、排序与分页。
- **收藏与浏览**：收藏/取消收藏、最近浏览、相似推荐、浏览计数、卖家信用与评价展示。
- **实时聊天**：独立 Socket.IO 服务，支持文本、图片与系统消息、未读数、已读状态；发送敏感词自动打码；Socket 不可用时自动降级为 6 秒轮询。
- **面交订单状态机**：申请预约、卖家确认/拒绝、双方取消、交接码核验完成、超时自动关闭、双方评价与信用分累加。交接码只在确认后仅对买家可见，卖家完成订单时才进行核验。
- **并发安全**：同一商品在 20 个并发预约请求下只有 1 个成功，其余返回 409。通过事务内 `SELECT ... FOR UPDATE` 行锁与活跃订单检查实现。
- **AI 发布助手**：在发布/编辑闲置页接入智谱 `GLM-4.7-Flash`，支持根据标题、成色、原价与补充信息一键生成商品描述、优化已有描述、估算合理成交价区间，并可一键采用到表单；关闭深度思考以降低响应延迟，服务端做登录校验、频率限制与 JSON 结果校验。
- **内容治理**：发布敏感词拦截、举报、管理员认证审核、商品下架/恢复、举报结案/下架/封禁、用户封禁/解封、分类与敏感词管理、公告与审计日志。
- **管理后台**：数据概览、认证审核、商品管理、举报处理、用户管理、分类与治理。
- **响应式体验**：1440px、768px、375px 三档宽度均无横向溢出，移动端提供底部导航；全部 30 件演示闲置均使用实物商品照片，全部托管在本地 `public/demo/real` 目录，不依赖外链图床。

## 技术栈

| 层次 | 选型 |
| --- | --- |
| 前端与服务端 | Next.js 15 App Router、React 19、TypeScript 5.9、Tailwind CSS 3.4、lucide-react、sonner |
| 数据层 | MySQL 8、Drizzle ORM、mysql2、Drizzle Kit 迁移 |
| 认证与会话 | 自托管数据库会话（`campus_session` Cookie，SHA-256 存储会话 ID）、bcryptjs 密码哈希、RBAC |
| 实时通信 | Socket.IO 4、可选 Redis Adapter、内部 `/internal/emit` 推送接口 |
| 文件存储 | sharp 转 WebP；本地文件或 S3/MinIO 双驱动 |
| 校验与领域逻辑 | Zod、共享状态机与权限纯函数（`@campus/shared`） |
| AI 发布助手 | 智谱开放平台 `GLM-4.7-Flash`（OpenAI 兼容 Chat Completions 接口，服务端代理调用） |
| 测试 | Vitest、Playwright（桌面 Chromium + 移动 Chromium）、自研 API 冒烟脚本与三档宽度视觉检查脚本 |
| 部署 | Docker 多阶段构建、Docker Compose（MySQL、Redis、MinIO、Web、Realtime、Caddy）、GitHub Actions |

## 快速开始

### 方式一：Docker Compose（推荐用于全新环境）

要求本机已安装 Docker Desktop 或 Docker Engine（含 Compose v2）。

```bash
docker compose up -d --build
```

启动后访问：

- 演示站点：<http://localhost:3000>
- Caddy 反向代理入口：<http://localhost:8080>
- 实时服务健康检查：<http://localhost:4001/health>
- MinIO 控制台：<http://localhost:9001>（`minioadmin` / `minioadmin`）

Compose 会启动 MySQL 8.4、Redis、MinIO、一次性执行迁移与种子数据的 `migrate` 服务，以及 Web、Realtime、Caddy。MySQL 映射到宿主机 `3307` 端口以避免与本机已有 3306 实例冲突。

```bash
# 重新灌入演示数据
docker compose run --rm migrate

# 查看日志与停止
docker compose logs -f web
docker compose down          # 保留数据卷
docker compose down -v       # 连同数据卷一起清理
```

### 方式二：本地开发

要求 Node.js 22、pnpm 10.12.4、MySQL 8.0 及以上版本。

```bash
pnpm install
cp .env.example .env         # Windows PowerShell: Copy-Item .env.example .env
# 编辑 .env，将 DATABASE_URL 指向本机 MySQL，并设置 SESSION_SECRET
# 如需启用发布页 AI 助手，在 .env 中填写 ZHIPU_API_KEY（未配置时仅 AI 助手不可用）
pnpm db:setup                # 执行迁移并灌入演示数据
pnpm dev                     # 同时启动 Web(3000) 与 Realtime(4001)
```

生产模式本地启动：

```bash
pnpm build
pnpm start
```

### 方式三：手机通过局域网访问

电脑与手机连接同一 Wi-Fi，查看电脑局域网 IP（如 `192.168.1.10`），在手机浏览器访问 `http://<电脑局域网IP>:3000`。聊天页会自动把实时服务地址从 `localhost:4001` 替换为当前访问主机的 `4001` 端口；需要在根 `.env` 中把该来源加入 `REALTIME_ALLOWED_ORIGINS`（例如 `http://192.168.1.10:3000`）并重启实时服务，同时允许系统防火墙放行 Node 的 3000/4001 端口。完整公网访问请使用 Docker Compose 部署到服务器并配置域名。

常用命令：

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 同时启动 Web 与 Realtime 开发进程 |
| `pnpm build` / `pnpm start` | 构建并启动 Web 生产服务 |
| `pnpm db:generate` | 根据 Drizzle schema 生成迁移 |
| `pnpm db:migrate` | 执行数据库迁移 |
| `pnpm db:seed` | 清空并重置演示数据（会清空登录会话） |
| `pnpm db:setup` | 迁移 + 种子数据 |
| `pnpm lint` | Web ESLint 检查 |
| `pnpm typecheck` | 全仓 TypeScript 严格检查 |
| `pnpm test` | shared 与 web 单元测试 |
| `pnpm test:e2e` | Playwright 端到端测试（桌面 + 移动） |
| `pnpm --filter @campus/web exec node scripts/api-smoke.mjs` | 60 项 API 集成冒烟测试（需服务与种子数据） |
| `pnpm --filter @campus/web exec node scripts/ui-check.mjs` | 三档宽度截图与溢出/控制台错误检查 |

## 演示账号

统一密码：`Demo123456!`。登录页在演示模式下提供买家、卖家、管理员一键登录按钮。

| 邮箱 | 姓名 | 角色 | 状态 | 说明 |
| --- | --- | --- | --- | --- |
| `buyer@demo.edu.cn` | 林小满 | 学生 | 已认证 | 有收藏、聊天会话、待确认与待面交订单 |
| `seller@demo.edu.cn` | 陈予安 | 学生 | 已认证 | 有多件在售商品与一笔待卖家确认的申请 |
| `chen@demo.edu.cn` | 沈清和 | 学生 | 已认证 | 卖家，有已完成订单与评价 |
| `tang@demo.edu.cn` | 唐可 | 学生 | 已认证 | 在售商品被举报，便于演示后台处置 |
| `pending@demo.edu.cn` | 周知夏 | 学生 | 审核中 | 可在管理后台演示认证审核 |
| `admin@demo.edu.cn` | 集市管理员 | 管理员 | 已认证 | 进入 `/admin` 管理后台 |

演示数据包含 30 件闲置（25 件在售、2 件预约中、1 件已售出、2 件草稿，全部使用实物商品照片，其中 10 件主推商品排在首页新鲜上架与本周精选前列）、3 个不同状态的订单（待卖家确认、待面交、已完成并互评）、3 个会话与 2 条举报记录。详细演示流程见 [docs/demo-script.md](docs/demo-script.md)。

## 质量验证

以下为本地最终验证结果（Windows 11、Node 22.23.2、pnpm 10.12.4、MySQL 8.0.42 便携版，端口 3307）：

| 检查项 | 结果 |
| --- | --- |
| `pnpm lint` | 通过，0 error 0 warning |
| `pnpm typecheck` | 通过 |
| `pnpm test` | shared 12 项 + web 3 项，全部通过 |
| `pnpm build` | Next.js 15.5.31 生产构建通过（含无数据库环境构建验证） |
| API 冒烟测试 | 51 通过 / 0 失败，覆盖注册认证、上传、发布、搜索、收藏、聊天打码、20 并发预约、状态机、交接码权限、评价、举报、封禁、退出 |
| Playwright E2E | 12 通过 / 0 失败（6 个关键场景 × 桌面与移动 Chromium） |
| 视觉与响应式检查 | 22 张截图覆盖 1440 / 768 / 375，全部页面水平溢出 0、无 console error |

> 本机未安装 Docker，因此 `docker compose up` 未在本地实际运行；Compose 与 Dockerfile 按相同的运行时环境变量编写，并以无数据库构建、S3 驱动代码路径与同构本地进程进行了验证。在具备 Docker 的全新机器上首次启动后，建议执行一次 `docker compose logs migrate` 确认迁移与种子数据完成。

## 项目结构

```text
campus-market/
├─ apps/
│  ├─ web/                   # Next.js App Router 页面、Route Handlers、UI 组件、测试
│  │  ├─ e2e/                # Playwright 关键路径用例
│  │  ├─ scripts/            # API 冒烟测试与视觉检查脚本
│  │  └─ src/
│  │     ├─ app/             # 用户端、认证、管理后台页面与 API 路由
│  │     ├─ components/      # UI、站点、发布、消息、订单、后台组件
│  │     └─ lib/             # 认证、订单、聊天、存储、管理员服务端逻辑
│  └─ realtime/              # Socket.IO 实时服务（可选 Redis Adapter）
├─ packages/
│  ├─ db/                    # Drizzle schema、迁移、种子数据
│  └─ shared/                # 常量、Zod 校验、状态机、权限与工具函数
├─ docker/                   # Caddyfile
├─ docs/                     # 架构、ER、接口、测试、演示脚本、上游说明、截图
├─ scripts/                  # 原创 SVG 演示素材生成器
├─ docker-compose.yml
├─ Dockerfile
└─ README.md
```

## 文档

- [docs/architecture.md](docs/architecture.md) — 系统架构、模块职责、关键流程与安全设计
- [docs/development-log.md](docs/development-log.md) — 完整开发过程、问题复盘、验证基线与提交记录
- [docs/er.md](docs/er.md) — 18 张数据表与实体关系图
- [docs/api.md](docs/api.md) — REST 接口、请求体、状态码与权限
- [docs/testing.md](docs/testing.md) — 测试策略、覆盖范围与复现步骤
- [docs/demo-script.md](docs/demo-script.md) — 5–8 分钟演示脚本
- [docs/upstream.md](docs/upstream.md) — 上游项目信息、校验值与改造说明
- [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) — 第三方依赖与许可清单

## 许可证

MIT License，保留上游 OneStopShop 版权声明，详见 [LICENSE](LICENSE)。原创 SVG 插图、界面文案、品牌名与演示数据均为原创虚构；实物商品照片来自公开网络，仅用于非商业课程演示，逐张来源与许可见 `apps/web/public/demo/real/CREDITS.md`。

## 已知边界

- 不包含在线支付、资金托管、快递物流、微信小程序、原生 App 与 AI 智能推荐算法；发布页的 AI 小助手仅用于描述文案与价格估算辅助，生成结果需用户自行核对后发布。
- AI 发布助手依赖智谱开放平台 API，未配置 `ZHIPU_API_KEY` 时页面会给出提示但不影响其余发布流程；模型繁忙时接口会自动重试并返回“使用人数较多，请稍后再试”。
- 演示模式的邮箱验证码通过接口返回并自动填入，不依赖外部邮件服务；配置 SMTP 后可切换到真实发送。
- 接口限流为进程内存储，适合单实例演示；多实例部署时应替换为 Redis 限流。
- 未认证用户可浏览与搜索，发布闲置与发起面交需要已通过校园认证。