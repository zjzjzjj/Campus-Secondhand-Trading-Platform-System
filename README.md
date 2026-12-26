# 青禾集市 · 校园二手交易平台

面向高校校园的响应式 Web 二手闲置交易与内容社区系统。学生完成校园认证后可以发布闲置、按多级分类浏览与搜索、收藏、站内聊天，并通过**面交预约（申请 → 卖家确认 → 线下验货 → 交接码核验）**或**余额直购（余额支付 → 卖家确认 → 站内协商交付 → 确认收货）**完成交易；支付成功后商品立即下架并显示已卖出，买家余额扣减、买家确认收货后卖家余额增加。「校园圈」提供类似小红书的双列瀑布流刷帖体验，支持分享学习、工作、日常、交友内容与在售闲置笔记；逛闲置页内置 **AI 选品助手**，输入身份与目标即可获得选品方向和商品推荐；个人中心提供**余额直购、演示充值与提现、余额流水**，买卖双方均展示 **5 分制信誉评分与交易评价**。管理员负责认证审核、举报处置、商品与用户治理以及校园圈内容管理。

系统支持站内余额直购的真实扣款、卖家入账与订单流转；充值与提现仅作演示展示，不接入真实支付渠道、银行卡、资金托管与物流，也不会产生真实扣款或打款，适合作为课程设计、毕业设计与作品集项目。

> 本项目以 [jackblatch/OneStopShop](https://github.com/jackblatch/OneStopShop) 的市场产品结构与 MIT 许可为工程起点，重新设计数据模型、认证会话、实时通信、面交状态机、内容治理与界面，详见 [docs/upstream.md](docs/upstream.md)。

![青禾集市首页](docs/screenshots/tide-home-1440.png)

| 逛闲置与搜索 | 商品详情 |
| --- | --- |
| ![闲置列表](docs/screenshots/tide-list-1440.png) | ![商品详情](docs/screenshots/desktop-listing-detail.png) |
| **交易订单 · 待卖家确认** | **站内实时聊天** |
| ![交易订单](docs/screenshots/tide-buyer-order.png) | ![聊天](docs/screenshots/desktop-chat.png) |
| **余额购买确认弹窗** | **卖家视角 · 待收货与冻结款项** |
| ![余额购买弹窗](docs/screenshots/tide-payment.png) | ![卖家订单](docs/screenshots/tide-seller-order.png) |
| **我的钱包 · 可用余额与待结算金额** | **手机端 · 余额购买弹窗** |
| ![我的钱包](docs/screenshots/tide-wallet-390.png) | ![手机端余额购买](docs/screenshots/tide-payment-390.png) |
| **管理后台 · 举报处理** | **移动端首页** |
| ![举报处理](docs/screenshots/desktop-admin-reports.png) | ![移动端首页](docs/screenshots/tide-home-390.png) |
| **校园圈 · 刷帖瀑布流** | **校园圈 · 笔记详情与同款闲置** |
| ![校园圈](docs/screenshots/tide-community-1440.png) | ![笔记详情](docs/screenshots/desktop-community-market.png) |
| **校园圈 · 发布笔记** | **校园圈 · 个人主页** |
| ![发布笔记](docs/screenshots/desktop-community-new.png) | ![个人主页](docs/screenshots/desktop-community-profile.png) |
| **AI 选品助手** | **交易完成 · 确认收货后可互评** |
| ![AI 选品助手](docs/screenshots/desktop-ai-advisor.png) | ![交易完成](docs/screenshots/tide-completed.png) |
| **发布页 · 多级分类** | **用户主页 · 双信誉与交易评价** |
| ![发布页分类](docs/screenshots/desktop-sell-categories.png) | ![用户主页评价](docs/screenshots/desktop-profile-reviews.png) |
| **商品详情 · 卖家评价** | **后台 · 分类树管理** |
| ![商品详情评价](docs/screenshots/desktop-listing-reviews.png) | ![后台分类树](docs/screenshots/desktop-admin-taxonomy.png) |
| **移动端校园圈** | **后台 · 校园圈管理** |
| ![移动端校园圈](docs/screenshots/mobile-community.png) | ![校园圈管理](docs/screenshots/desktop-admin-community.png) |

## 核心功能

- **账号与校园认证**：邮箱验证码注册、登录、数据库会话、封禁拦截；提交学校与学号后由管理员审核，未认证用户不能发布闲置或发起面交。
- **校园圈内容社区**：`/community` 图片优先瀑布流，移动端双列、桌面端四列；支持「发现 / 关注」双流、学习 / 工作 / 日常 / 交友 / 闲置分类、搜索、无限下拉、游标分页；支持发布与编辑 1–6 图笔记、点赞、收藏、评论、关注作者、用户主页（笔记与在售闲置）、举报与通知；「闲置」笔记可关联作者自己的在售商品，卡片与详情展示价格并直达商品详情页；卖家可在闲置详情页一键带入发布。
- **多级分类与闲置发布**：6 个顶层大类 + 36 个子分类（如数码电子 → 手机 / 平板 / 笔记本电脑 / 耳机音箱），发布与编辑页采用「大类 → 子分类」级联选择，服务端只接受启用中的叶子分类；支持发布、编辑、草稿、上下架、恢复、删除草稿；多图上传并统一转码为 WebP；首页推荐、分类子树筛选、关键词搜索（MySQL ngram 全文索引）、成色/区域筛选、排序与分页。
- **信誉评价体系**：完成交易订单（面交预约或余额直购）后买卖双方可互评 1–5 分并填写文字评价；按「作为卖家收到」与「作为买家收到」分别计算 5 分制信誉分与评价数，展示在商品卡片、商品详情、订单卡片、个人主页与校园圈用户主页；用户主页提供双信誉卡、评价进度条与最近 12 条交易评价。
- **AI 选品助手**：展开逛闲置页顶部的助手后输入自然语言需求（如「我是大三计算机专业的，准备考研」）， AI 结合分类子树、关键词与在售闲置给出选品摘要、推荐方向、可点击分类/搜索词与最多 8 件商品卡片；接口带频率限制与 10 分钟缓存，调用失败时由本地规则兜底，界面不展示模型型号。
- **账户余额、余额直购与演示充提**：个人中心「我的钱包」展示可用余额、充值/提现卡片、快捷金额与最近 30 条流水（充值、赠送、订单支付、订单退款、售出货款、余额提现等）。余额可直接购买在售闲置，支付时扣减买家余额并锁定商品，余额不足返回 402。卖家确认交易后款项冻结，买家确认收货后才结算给卖家。充值、提现（1–5000 元）仅作演示，不接真实支付或银行卡，但余额扣减、入账与流水均真实落库。
- **收藏与浏览**：收藏/取消收藏、最近浏览、相似推荐、浏览计数。
- **实时聊天**：独立 Socket.IO 服务，支持文本、图片与系统消息、未读数、已读状态；发送敏感词自动打码；Socket 不可用时自动降级为 6 秒轮询。
- **交易订单状态机（面交 + 余额直购）**：统一复用 `meetup_orders` 与订单列表。面交预约支持申请、卖家确认/拒绝、双方取消、交接码核验完成、超时自动关闭；余额直购支付后进入 `balance_pending`，卖家确认后进入 `frozen`，买家确认收货后进入 `completed`。升级前已给卖家入账的 `paid` 订单沿用原收货流程，避免重复入账。两类订单完成后均可互评并累加卖家信用分，订单卡片展示对方买卖信誉并直达评价主页。
- **退款与客服介入**：卖家确认前买家可直接退款。确认后买家需填写原因申请全额退款，双方可通过站内消息协商交付或退货。买家可撤回，卖家可同意或说明拒绝原因。拒绝后或满 48 小时未处理，买家可申请客服介入。管理员在 /admin/refunds 查看申请和下单后的沟通记录，填写理由并裁决。驳回后恢复待收货，同意后全额退回买家余额，正常锁定的商品重新上架。协商和仲裁期间禁止结算，交易完成后无法退款。
- **并发安全**：同一商品在 20 个并发面交预约请求下只有 1 个成功，其余返回 409；余额直购 10 个并发请求同样仅 1 个成功、9 个返回 409，且买家只扣款一次、卖家只入账一次。通过事务内 `SELECT ... FOR UPDATE` 行锁与活跃订单检查实现。
- **AI 发布助手与识图写作**：接入智谱开放平台语言模型与视觉模型（密钥与模型名仅保留在服务端环境变量中，界面不展示型号）。语言模型负责写商品描述、优化描述与估算价格；在闲置发布页上传实物图后，视觉模型识图，再由语言模型自动生成标题、描述、叶子分类与成色建议；校园圈发布页同样支持上传分享图自动生成笔记标题、分类与分段正文。服务端做登录校验、频率限制、图片压缩与 JSON 结果校验。
- **内容治理**：发布敏感词拦截、举报、管理员认证审核、商品下架/恢复、举报结案/下架/封禁、用户封禁/解封、分类树管理（支持新增大类或子分类）、敏感词管理、公告与审计日志；举报与后台处置覆盖笔记、评论、商品、用户与消息，校园圈笔记支持隐藏、恢复与删除。
- **管理后台**：数据概览、认证审核、商品管理、校园圈管理、举报处理、用户管理、分类与治理。
- **响应式体验**：1440px、768px、375px 三档宽度均无横向溢出，移动端提供类似小红书的五栏底部导航（首页 / 校园圈 / ＋发布 / 消息 / 我的）；移动端商品详情页将标题、价格与「余额购买 / 申请面交」操作卡前置到图片之后，确认弹窗自适应手机视口；演示数据包含 520 件目录商品（每个子类 15 件，覆盖 6 大类 36 子类）与 30 件核心闲置，共 574 条闲置记录、42 个分类、16 个演示账号、50 条双向交易评价；图片均托管在本地 `public/demo` 目录，不依赖外链图床，来源与许可记录见 `apps/web/public/demo/catalog/CREDITS.md`。
- **青蓝流光首页**采用可暂停的薄荷绿与蓝色动态渐变。首页首屏直达分类、搜索与最新商品，手机底栏独立于通知入口。详见[体验优化与验收](docs/design-plan.md)。

## 技术栈

| 层次 | 选型 |
| --- | --- |
| 前端与服务端 | Next.js 15 App Router、React 19、TypeScript 5.9、Tailwind CSS 3.4、lucide-react、sonner |
| 数据层 | MySQL 8、Drizzle ORM、mysql2、Drizzle Kit 迁移 |
| 认证与会话 | 自托管数据库会话（`campus_session` Cookie，SHA-256 存储会话 ID）、bcryptjs 密码哈希、RBAC |
| 实时通信 | Socket.IO 4、可选 Redis Adapter、内部 `/internal/emit` 推送接口 |
| 文件存储 | sharp 转 WebP；本地文件或 S3/MinIO 双驱动 |
| 校验与领域逻辑 | Zod、共享状态机与权限纯函数（`@campus/shared`） |
| AI 助手 | 智谱开放平台语言模型（文案、估价、AI 选品推荐）+ 视觉模型（二手图 / 分享图识图），OpenAI 兼容 Chat Completions 接口，服务端代理调用；模型名通过环境变量配置，不在页面展示 |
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
# 如需启用 AI 助手、识图写作与 AI 选品，在 .env 中填写 ZHIPU_API_KEY
# 模型名通过 ZHIPU_MODEL、ZHIPU_VISION_MODEL、ZHIPU_VISION_FALLBACK_MODEL 配置；未配置时 AI 相关功能不可用或走本地兜底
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
| `pnpm --filter @campus/web exec node scripts/api-smoke.mjs` | 60 项核心 API 集成冒烟测试（需服务与种子数据） |
| `pnpm --filter @campus/web exec node scripts/community-smoke.mjs` | 51 项校园圈 API 集成冒烟测试（需服务与种子数据） |
| `pnpm --filter @campus/web exec node scripts/ui-check.mjs` | 三档宽度 32 张截图与溢出/控制台错误检查 |
| `pnpm --filter @campus/web exec node scripts/visual-check.mjs` | 新功能界面验收：多级分类级联、AI 选品、钱包充值、信誉评价与后台分类树（会执行一次演示充值，结束后可 `pnpm db:seed` 重置） |
| `pnpm --filter @campus/web exec node scripts/payment-smoke.mjs` | 余额直购、退款仲裁与演示提现接口冒烟：前置校验、扣款与入账、流水、下架、待收货/确认收货、互评、并发抢购与提现校验（需种子数据） |
| `pnpm --filter @campus/web exec node scripts/payment-visual.mjs` | 余额购买界面验收：桌面与手机端购买弹窗、订单待收货、确认收货、卖家入账与演示提现（建议先 `pnpm db:seed`） |

## 演示账号

统一密码：`Demo123456!`。登录页在演示模式下提供买家、卖家、管理员一键登录按钮。

| 邮箱 | 姓名 | 角色 | 状态 | 说明 |
| --- | --- | --- | --- | --- |
| `buyer@demo.edu.cn` | 林小满 | 学生 | 已认证 | 有收藏、聊天会话、交易订单，账户余额 520 元，也是校园圈活跃作者 |
| `seller@demo.edu.cn` | 陈予安 | 学生 | 已认证 | 有多件在售商品与待确认申请，发布考研与闲置笔记 |
| `chen@demo.edu.cn` | 沈清和 | 学生 | 已认证 | 卖家，有已完成订单与评价，发布数码与宿舍改造笔记 |
| `tang@demo.edu.cn` | 唐可 | 学生 | 已认证 | 在售商品被举报，便于演示后台处置；发布实习与设计笔记 |
| `pending@demo.edu.cn` | 周知夏 | 学生 | 审核中 | 可在管理后台演示认证审核 |
| `seller01@demo.edu.cn` … `seller10@demo.edu.cn` | 许嘉木等 10 位 | 学生 | 已认证 | 目录商品卖家，均有历史成交与双方评价，用于展示 520 件商品与信誉评分；余额从 260 元到 1580 元不等 |
| `admin@demo.edu.cn` | 集市管理员 | 管理员 | 已认证 | 进入 `/admin` 管理后台与校园圈管理 |

演示数据包含 30 件核心闲置与 520 件目录商品（合并为 574 条闲置记录，其中 545 件在售，覆盖 6 大类 36 个子类，每个子类 15 件）、42 个分类、16 个演示账号、24 条历史成交订单与 50 条双向交易评价、17 条校园圈笔记（学习 4、工作 3、日常 3、交友 2、闲置 5，包含 27 条评论与 9 条关注关系）、3 个不同状态的当前订单、3 个会话与 2 条举报记录。账户余额方面，买家林小满 520 元、卖家陈予安 1280 元，其他账号各有余额与充值/赠送流水。详细演示流程见 [docs/demo-script.md](docs/demo-script.md)。

## 质量验证

青蓝流光版的本地检查使用 Node 24、MySQL 8 和 Chromium。其余历史检查保留作参考，具体范围见[测试说明](docs/testing.md)。

| 检查项 | 结果 |
| --- | --- |
| `pnpm lint` | 通过，0 error 0 warning |
| `pnpm typecheck` | 通过 |
| `pnpm test` | shared 22 项 + web 3 项，共 25 项全部通过 |
| `pnpm build` | Next.js 15.5.31 生产构建通过（含无数据库环境构建验证） |
| 核心 API 冒烟 | `api-smoke.mjs` 60 通过 / 0 失败，覆盖注册认证、上传、叶子分类发布、搜索、收藏、聊天打码、20 并发预约、状态机、交接码权限、评价、举报、封禁、退出 |
| 校园圈 API 冒烟 | `community-smoke.mjs` 51 通过 / 0 失败，覆盖游标分页、分类搜索、关注流、发布校验与关联闲置、点赞收藏评论、关注、举报与后台隐藏恢复删除 |
| Playwright E2E | 18 通过 / 0 失败（9 个关键场景 × 桌面与移动 Chromium，含校园圈刷帖互动与带图发布） |
| 视觉与响应式检查 | 32 张截图覆盖 1440 / 768 / 375，全部页面水平溢出 0、无 console/page error |
| 新功能验收 | `visual-check.mjs` 全通过：首页 AI 选品入口、逛闲置 AI 选品（含桌面与手机端）、大类子类级联、分类子树筛选、演示充值 520→570 元、订单/主页双信誉与评价列表、后台分类树；全部页面水平溢出 0 |
| 余额支付与提现接口冒烟 | `payment-smoke.mjs` 80 项通过，覆盖支付、冻结、直接退款、协商退款、客服裁决、确认收货与提现 |
| 余额支付界面验收 | `payment-visual.mjs` 33 通过 / 0 问题：桌面与手机端余额购买弹窗、订单待收货与确认收货、卖家等待收货提示与 1375 元入账、买家提现 20 元后 405 元与「余额提现」流水，全部页面零横向溢出 |
| AI 助手 | 手工实测通过：文字助手写描述/优化/估价；视觉模型识别二手图与分享图后生成建议，闲置发布由用户确认采用；AI 选品助手对「我是大三计算机专业的，准备考研」返回考研资料、公共课/专业课教材与 8 件相关商品 |

> 本机未安装 Docker，因此 `docker compose up` 未在本地实际运行；Compose 与 Dockerfile 按相同的运行时环境变量编写，并以无数据库构建、S3 驱动代码路径与同构本地进程进行了验证。在具备 Docker 的全新机器上首次启动后，建议执行一次 `docker compose logs migrate` 确认迁移与种子数据完成。

## 项目结构

```text
campus-market/
├─ apps/
│  ├─ web/                   # Next.js App Router 页面、Route Handlers、UI 组件、测试
│  │  ├─ e2e/                # Playwright 关键路径用例
│  │  ├─ scripts/            # 核心/校园圈/余额支付 API 冒烟、视觉巡检、新功能与余额支付界面验收脚本
│  │  └─ src/
│  │     ├─ app/             # 用户端、校园圈、认证、管理后台页面与 API 路由
│  │     ├─ components/      # UI、站点、校园圈、发布、消息、订单、后台组件
│  │     └─ lib/             # 认证、订单、聊天、校园圈、存储、管理员服务端逻辑
│  └─ realtime/              # Socket.IO 实时服务（可选 Redis Adapter）
├─ packages/
│  ├─ db/                    # Drizzle schema、0000–0003 迁移、520 件目录商品数据与种子数据
│  └─ shared/                # 常量、Zod 校验、状态机、权限与工具函数
├─ docker/                   # Caddyfile
├─ docs/                     # 架构、ER、接口、测试、演示脚本、开发日志、上游说明、截图
├─ scripts/                  # 原创 SVG 演示素材生成器（历史过程稿）
├─ docker-compose.yml
├─ Dockerfile
└─ README.md
```

## 文档

- [docs/architecture.md](docs/architecture.md) — 系统架构、模块职责、关键流程与安全设计
- [docs/development-log.md](docs/development-log.md) — 完整开发过程、问题复盘、验证基线与提交记录
- [docs/er.md](docs/er.md) — 24 张数据表与实体关系图
- [docs/api.md](docs/api.md) — REST 接口、请求体、状态码与权限
- [docs/testing.md](docs/testing.md) — 测试策略、覆盖范围与复现步骤
- [docs/demo-script.md](docs/demo-script.md) — 8–10 分钟演示脚本
- [docs/upstream.md](docs/upstream.md) — 上游项目信息、校验值与改造说明
- [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) — 第三方依赖与许可清单

## 许可证

MIT License，保留上游 OneStopShop 版权声明，详见 [LICENSE](LICENSE)。界面文案、品牌名与演示数据为原创虚构；实物商品照片与校园圈场景照片来自公开网络，仅用于非商业课程演示，逐张来源与许可见 `apps/web/public/demo/real/CREDITS.md`（含校园圈演示图片章节）。

## 已知边界

- 不接入真实支付渠道、银行卡、资金托管、快递物流、微信小程序与原生 App；余额直购在站内完成真实落库的扣款、入账与订单流转，支付成功后不支持取消或退款，线下交付由买卖双方自行协商；充值与提现仅作演示，不产生真实资金往来。发布页的 AI 小助手与识图写作仅用于文案、分类、成色与价格估算辅助，生成结果需用户自行核对后发布。
- 校园圈首版聚焦图文笔记，不含视频、直播、陌生人私信、群聊、话题主页与楼中楼评论；发现流按发布时间倒序，关注流展示已关注作者的最新笔记，不做个性化推荐。
- AI 助手与识图写作依赖智谱开放平台 API，未配置 `ZHIPU_API_KEY` 时页面会给出提示但不影响其余发布流程；模型名通过环境变量配置且不在页面展示，高峰期可能出现瞬时 429 限流，服务端会自动退避重试（识图写作约 10–35 秒完成，若仍失败会提示稍后重试）。
- 演示模式的邮箱验证码通过接口返回并自动填入，不依赖外部邮件服务；配置 SMTP 后可切换到真实发送。
- 接口限流为进程内存储，适合单实例演示；多实例部署时应替换为 Redis 限流。
- 未认证用户可浏览与搜索，也可在校园圈发布图文笔记与互动（展示未认证标识）；发布闲置与发起面交需要已通过校园认证。