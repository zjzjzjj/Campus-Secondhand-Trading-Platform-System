# 测试说明

> 运行演示数据脚本前，请确认 Web、Realtime 与脚本指向同一独立测试库。`pnpm db:seed` 会清空并重建数据，请勿对已有交易的数据库执行。

## 青蓝流光版本

本轮使用 Windows、Node 24、独立 MySQL 8 测试库和 Playwright Chromium。完成 25 项单元测试、80 项支付退款接口检查、33 项交易界面检查、18 项双端关键路径检查及生产构建。前台实测与截图见[设计与验收记录](design-plan.md)。未调用外部 AI 生成服务。

## 1. 测试策略

项目采用四层验证，覆盖领域逻辑、接口行为、浏览器关键路径与视觉响应式：

| 层次 | 工具 | 位置 | 覆盖内容 |
| --- | --- | --- | --- |
| 领域单元测试 | Vitest | `packages/shared/src/__tests__/domain.test.ts` | 22 项：交易订单状态机迁移（含 `paid` 待收货与 `receive`）、权限判断（含仅买家可确认收货、`paid` 不可取消）、闲置与笔记校验、钱包充值/提现金额校验、余额购买参数校验、AI 选品 query 校验、分类树构建/子树/路径/叶子判断、游标编解码、价格与敏感词工具 |
| Web 单元测试 | Vitest | `apps/web/src/lib/__tests__/utils.test.ts` | 站内跳转白名单、价格格式、文本截断、类名合并、头像渐变 |
| 核心接口集成冒烟 | Node 脚本 `fetch` | `apps/web/scripts/api-smoke.mjs` | 60 项断言：注册登录、认证审核、上传、发布、搜索、收藏、聊天打码、拒绝/取消、并发预约、交接码权限、评价、举报、封禁、退出 |
| 校园圈接口冒烟 | Node 脚本 `fetch` | `apps/web/scripts/community-smoke.mjs` | 51 项断言：发现/关注流、分类搜索、游标分页、发布校验、关联闲置权限、点赞收藏评论幂等、关注、举报、后台隐藏恢复删除 |
| 余额支付与提现接口冒烟 | Node 脚本 `fetch` | `apps/web/scripts/payment-smoke.mjs` | 80 项断言：直接退款、协商退款、客服介入与裁决、未认证/本人购买/余额不足拦截、余额直购扣款与卖家入账、双向流水、商品立即下架、订单待收货/买家确认收货/卖家无权确认/互评、10 并发抢购、演示提现与超余额/零金额校验 |
| 浏览器 E2E | Playwright | `apps/web/e2e/smoke.spec.ts` | 9 个关键场景 × 桌面 Chromium 与移动 Chromium，共 18 项；新增校园圈刷帖互动与带图发布关联闲置 |
| 视觉与响应式 | Playwright 脚本 | `apps/web/scripts/ui-check.mjs` | 1440 / 768 / 375 三档宽度，32 张截图，覆盖首页、闲置、社区、发布、个人主页、后台，检查横向溢出与 console/page error |
| 新功能验收 | Playwright 脚本 | `apps/web/scripts/visual-check.mjs` | 首页 AI 选品入口、AI 选品提交与结果（桌面 + 手机）、多级分类筛选页、发布页大类→子类级联、钱包演示充值（520→570）、订单/用户主页双信誉与评价、后台分类树，检查溢出与模型型号不外露 |
| 余额支付界面验收 | Playwright 脚本 | `apps/web/scripts/payment-visual.mjs` | 33 项检查，覆盖付款、卖家确认、冻结、直接退款、申请与撤回、收货结算、角色与进度筛选、钱包流水与聊天跳转 |

另有静态检查与构建验证：`pnpm lint`、`pnpm typecheck`、`pnpm build`，以及关闭数据库连接（指向无效端口）验证 Next.js 生产构建不依赖构建期数据库查询。

AI 发布助手与识图写作依赖外部智谱 API，未纳入 CI 自动化断言；本地已通过接口脚本与 Playwright 实测。原有文字助手实测 `estimate`、`generate`、`optimize` 三个动作以及“采用建议价 / 采用描述”交互，截图见 `.data/screenshots/sell-ai-*.png`。新增识图写作的验证如下：

- `listing` 模式（`/demo/real/ipad-air-5.webp`）：接口返回 200，标题“银色iPad配原装笔，自用一年带壳出”，分类为叶子分类、成色 `like_new`；响应保留模型字段用于排查，前端页面不展示模型型号。
- `post` 模式（`/demo/community/library-window.webp`）：接口返回 200，标题“期末周图书馆三层靠窗座位实测”，分类 `study`，3 段正文约 270 字。
- 闲置发布页：上传实物图后点击“识图生成文案”显示标题、描述、叶子分类与成色建议，用户可选择采用；请求失败时返回 502/503 并在页面提示，不阻断手动发布。
- 校园圈发布页：上传分享图并填写主题后点击“识图生成优质笔记”自动回填标题、分类“学习”与正文。
- AI 选品助手：`POST /api/ai/search-advisor` 输入「我是大三计算机专业的，准备考研」返回选品摘要、考研资料 / 公共课教材 / 专业课教材 / 键盘鼠标等分类链接与 8 件商品；手机视口下同样展示；模型超时或限流时使用本地规则兜底。
- 余额演示充值与提现：`POST /api/wallet/recharge` 充 88 元后余额 520→608 元并生成流水；`visual-check.mjs` 通过 UI 快捷充值 50 元验证 520→570 元并刷新流水列表；`payment-smoke.mjs` 验证提现 50 元生成 `withdraw` 负数流水、超余额与零金额返回 422；`payment-visual.mjs` 通过 UI 快捷提现 20 元验证 425→405 元；种子重置后恢复初始余额。
- 余额直购闭环：`payment-smoke.mjs` 验证买家 520→425、买家确认收货后卖家 1280→1375、商品立即 `sold` 并从搜索移除、订单待收货、卖家不可确认收货、买家确认后完成并可互评；10 并发抢购仅 1 单成功且只扣款/入账一次；`payment-visual.mjs` 在桌面与手机视口验证购买弹窗、待收货订单与确认收货界面。

## 2. 改版前的历史验证记录

环境：Windows 11、Node v22.23.2、pnpm 10.12.4、MySQL 8.0.42 便携版（127.0.0.1:3307）、Chromium 140（Playwright build 1187）。

| 项目 | 命令 | 结果 |
| --- | --- | --- |
| ESLint | `pnpm lint` | 通过，0 error 0 warning |
| TypeScript | `pnpm typecheck` | 通过 |
| 单元测试 | `pnpm test` | shared 20 项 + web 3 项，共 23 项通过 |
| 生产构建 | `pnpm build` | 通过；无效 `DATABASE_URL` 下构建同样通过 |
| 核心 API 冒烟 | `pnpm --filter @campus/web exec node scripts/api-smoke.mjs` | 60 通过 / 0 失败 |
| 校园圈 API 冒烟 | `pnpm --filter @campus/web exec node scripts/community-smoke.mjs` | 51 通过 / 0 失败 |
| 余额支付与提现 API 冒烟 | `pnpm --filter @campus/web exec node scripts/payment-smoke.mjs` | 35 通过 / 0 失败 |
| Playwright E2E | `pnpm test:e2e` | 16 通过 / 0 失败 |
| 响应式检查 | `pnpm --filter @campus/web exec node scripts/ui-check.mjs` | 32 张截图，overflow 全为 0，ISSUES: none |
| 新功能验收 | `pnpm --filter @campus/web exec node scripts/visual-check.mjs` | 全项通过：AI 选品、级联分类、钱包 520→570、双信誉评价、后台分类树；overflow 全为 0，VISUAL ISSUES: none |
| 余额支付界面验收 | `pnpm --filter @campus/web exec node scripts/payment-visual.mjs` | 25 项通过 / 0 问题：桌面买家 520→425→405、卖家 1280→1375、待收货→确认收货→互评入口、手机端详情/弹窗/钱包/订单；overflow 全为 0 |

## 3. 复现步骤

### 3.1 单元测试与静态检查

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

### 3.2 API 冒烟测试

脚本需要一个已迁移、已灌入种子数据的运行中 Web 服务（默认 `http://localhost:3000`，可用 `BASE_URL` 覆盖）：

```bash
pnpm db:seed
# 另开终端启动 Web（或直接使用正在运行的服务）：pnpm --filter @campus/web start
pnpm --filter @campus/web exec node scripts/api-smoke.mjs
pnpm --filter @campus/web exec node scripts/community-smoke.mjs
```

`api-smoke.mjs` 使用唯一时间戳邮箱创建临时用户、临时闲置与订单，不依赖固定测试数据；`community-smoke.mjs` 以买家、卖家、管理员与唐可的演示账号登录，创建一条带图笔记并验证互动与治理后将其删除。两份脚本都会污染演示数据（新增测试用户、商品、订单、举报、消息、通知，部分种子点赞/关注状态会被切换），演示或截图前请执行 `pnpm db:seed` 重置。

> 注意：登录接口的进程内限流为「同一 IP + 邮箱 10 分钟 10 次」。连续多轮运行 E2E、`ui-check.mjs` 与冒烟脚本时，同一演示账号可能触发 429，导致一键登录停留在登录页。此时重启 Web 服务清空内存限流桶后再运行即可。

### 3.3 Playwright E2E

```bash
pnpm --filter @campus/web exec playwright install chromium
pnpm db:seed
# 确保 Web(3000) 与 Realtime(4001) 正在运行
pnpm test:e2e
```

`playwright.config.ts` 配置了 `chromium`（1440×1000）与 `mobile`（390×844，Chromium 内核）两个项目；`webServer` 会复用已运行的 3000 端口服务，不存在时自动执行 `pnpm start`。E2E 会在聊天会话写入新消息、在校园圈点赞/收藏/评论/关注切换并发布一条带图闲置笔记，运行后同样建议执行 `pnpm db:seed`。

单独运行某一端：

```bash
pnpm --filter @campus/web test:e2e -- --project=chromium
pnpm --filter @campus/web test:e2e -- --project=mobile
```

### 3.4 三档宽度视觉检查

```bash
pnpm db:seed
pnpm --filter @campus/web exec node scripts/ui-check.mjs
```

脚本输出到 `.data/screenshots`，打印每个页面的标题、水平溢出像素与控制台问题；存在任何溢出或 console/page error 时以非零状态退出。

### 3.5 新功能验收脚本

```bash
pnpm db:seed
pnpm --filter @campus/web exec node scripts/visual-check.mjs
```

脚本覆盖 AI 选品（真实调用一次，桌面与手机各一次）、多级分类筛选、发布页大类→子类级联、钱包快捷充值 50 元、订单与用户主页信誉评价、后台分类树，并检查页面不出现任何模型型号；输出 `new-*.png` 到 `.data/screenshots`。脚本会真实执行一次演示充值，结束后执行 `pnpm db:seed` 恢复初始数据。

### 3.6 余额直购与提现验收脚本

```bash
# 接口冒烟：会真实扣款、下单与提现，并产生评价；运行后重新 seed 恢复演示数据
pnpm db:seed
pnpm --filter @campus/web exec node scripts/payment-smoke.mjs

# 界面验收：会真实完成一笔 l_06 余额购买并确认收货，再提现 20 元；运行前建议先重启服务清空限流桶
pnpm db:seed
pnpm --filter @campus/web exec node scripts/payment-visual.mjs
```

`payment-smoke.mjs` 固定使用 `l_06`（¥95）与 `l_07`（¥28）两件种子商品，依次验证未认证/本人/余额不足拦截、支付成功与双方余额流水、商品立即售出、重复购买冲突、卖家无权确认收货、买家确认收货与互评、10 并发仅 1 单成功、提现成功与超余额/零金额校验。`payment-visual.mjs` 覆盖桌面端买家、卖家、买家确认收货与手机端 13 张截图，输出 `payment-*.png` 到 `.data/screenshots`；两套脚本结束后请执行 `pnpm db:seed` 恢复初始余额 520 / 1280 元。

## 4. 验收点与测试对应

| 验收点 | 自动化或人工验证 |
| --- | --- |
| 未认证用户不能发布闲置、不能发起面交 | API 冒烟第 2 节；E2E「未认证用户进入发布页会看到认证引导」 |
| 普通用户不能访问管理接口 | API 冒烟第 3、7 节（403） |
| 卖家不能预约自己的商品 | API 冒烟第 4 节（409） |
| 同一商品 20 个并发预约只有 1 个成功 | API 冒烟第 6 节：`Promise.all` 20 并发，1 个 201、19 个 409 |
| 卖家拒绝/买家取消后商品恢复在售并可再次预约 | API 冒烟第 6 节：拒绝后重新检索到商品、取消后再次预约成功 |
| 交接码只在确认后对买家可见，只有卖家能核验完成 | API 冒烟第 6 节：待确认阶段双方无码、确认后买家有码/卖家无码、买家核验 403、错误码 422、正确码完成 |
| 订单完成后商品已卖出且不能再次预约 | API 冒烟第 6 节：详情页含“已卖出”，再次预约返回 409 |
| 双方各评价一次，卖家信用分 +1，重复评价 409 | API 冒烟第 7 节 |
| 超时订单自动关闭并释放商品 | 惰性回收逻辑位于 `lib/orders.ts`；通过将测试订单 `expires_at` 置于过去后访问订单接口验证商品恢复 `active`（见下方手工验证记录） |
| 校园圈访客浏览与分类/搜索/关注流 | 社区接口冒烟第 1 节；E2E「校园圈可以刷帖、按分类筛选并点赞收藏评论」 |
| 校园圈点赞、收藏、评论、关注与计数幂等 | 社区接口冒烟第 3、4 节：重复点赞/收藏/关注保持幂等，评论数同步，无关用户删除评论 403 |
| 校园圈发布校验、关联闲置权限与敏感词 | 社区接口冒烟第 2 节：未登录 401、站外图片 422、敏感词 422、关联他人闲置 422、非作者编辑 403；E2E「卖家可以发布带图片并关联闲置的笔记」 |
| 校园圈举报、隐藏、恢复与删除 | 社区接口冒烟第 5 节：举报去重、管理员结案隐藏笔记/评论、隐藏后详情 404、恢复可见、删除后不可访问 |
| 登录注册、聊天、订单、举报、校园圈、后台关键页面可用 | Playwright E2E 18 项 |
| 375 / 768 / 1440 无横向溢出和遮挡 | `scripts/ui-check.mjs` 与 `scripts/visual-check.mjs` 截图，人工复看首页、登录、订单、详情、校园圈、发布页级联分类、钱包、信誉主页、AI 选品与后台分类树 |
| 多级分类与叶子校验 | `api-smoke.mjs` 发布用叶子分类 `31`（宿舍电器）；单元测试覆盖子树/路径/叶子函数；`visual-check.mjs` 验证「数码电子 → 手机 / 耳机音箱」级联 |
| 买卖信誉与 5 分评价 | `getReviewsForUser` 展示在商品详情、用户主页、个人中心；订单卡片显示对方信誉；历史 24 组双向评价 + 2 条核心评价，信誉分保留 1 位小数 |
| AI 选品推荐 | `search-advisor` 接口与 `visual-check.mjs` 双端验证，返回考研资料 / 教材 / 8 件商品，响应不泄漏模型字段到界面 |
| 演示余额充值与提现 | `rechargeWallet` / `withdrawWallet` 事务行锁 + 流水；API 实测充值 520→608，UI 实测充值 520→570；提现 50 元后生成 `withdraw` 负数流水，UI 提现 20 元后 425→405；超余额与零金额返回 422；种子后重置为 520 |
| 余额直购：买家扣款、卖家入账与双方流水 | `payment-smoke.mjs`：买家 520→425（`payment` -95 流水），卖家 1280→1375（`income` +95 流水）；余额不足返回 402 且双方余额不变 |
| 余额直购：支付后商品下架并显示已卖出 | `payment-smoke.mjs` 检查详情页出现「已卖出」、搜索列表不再包含 `l_06`、重复购买返回 409；`payment-visual.mjs` 验证界面 |
| 余额直购：待收货、协商交付与确认收货 | `payment-smoke.mjs` 与 `payment-visual.mjs`：卖家确认交易后买家订单为待收货，显示协商与申请退款入口，卖家看到「等待买家确认收货」；卖家调用确认收货返回 403，买家确认后订单完成并可评价 |
| 余额直购：并发抢购不超卖、不重复扣款 | `payment-smoke.mjs` 第 5 节：`l_07` 10 并发请求 1 个 201、9 个 409，买家只扣 28 元、卖家只入账 28 元、仅 1 笔支付流水 |

### 超时回收手工验证记录

在测试库中执行时间旅行后访问接口，确认惰性回收生效（验证后已重新执行 `pnpm db:seed`）：

```sql
-- 将待卖家确认订单 o_pending 的过期时间改到过去
-- 连接池以 UTC 读写 DATETIME（timezone: "Z"），手工 SQL 需使用 UTC_TIMESTAMP()
UPDATE meetup_orders
SET expires_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 MINUTE)
WHERE id = 'o_pending';
```

随后以买家身份请求 `GET /api/orders`，实测结果：`o_pending` 状态变为 `expired`，对应商品 `l_26` 的 `status` 从 `reserved` 恢复为 `active`，可在商品列表中重新检索到。验证后已重新执行 `pnpm db:seed` 恢复初始演示数据。

## 5. 手工验收清单

- 浏览器分别以 375px、768px、1440px 宽度访问 `/`、`/listings`、`/listings/l_01`、`/orders`、`/messages/c_1`、`/community`、`/community/p_01`、`/community/new`、`/community/user/u_chen`、`/admin/reports`、`/admin/community`，确认无横向滚动、无底部导航遮挡内容。
- 手机端 `/community` 为双列瀑布流，滚动可自动加载剩余 5 条笔记至「已经刷到底啦」；点击底部中央 ＋ 进入发布笔记，离开校园圈后恢复为发布闲置。
- 表单校验错误以中文提示展示；图片上传非法文件返回明确错误；发布含敏感词内容被拦截并提示具体词语。
- 登录页演示账号一键登录、验证码自动填入、退出登录后访问 `/orders` 跳转登录页。
- 管理后台处置举报、认证、封禁后可在概览页最近操作中看到对应中文动作与操作人。
- 手机端（390px）打开商品详情，确认标题、价格与「余额购买 / 申请面交」操作卡位于图片之后、描述与同类闲置之前；点击「余额购买」弹出确认弹窗，展示当前余额、支付后余额、三步流程与选填留言，且无横向滚动；在手机端订单页可查看待收货与已完成订单。

## 6. 已知验证限制

- 本机无 Docker，`docker compose up` 未实机运行；已通过无效端口构建验证与本地进程同构验证覆盖镜像内构建、迁移、种子与运行时逻辑，CI 工作流也包含 MySQL 服务下的完整 E2E 步骤。
- 邮件验证码在演示模式下通过接口返回；SMTP 真实发送路径需配置 `SMTP_*` 后自测。
- 接口限流按 IP 或用户存于单进程内存（含登录 10 次/10 分钟、发笔记 8 次/10 分钟、评论 20 次/分钟、余额购买与提现各 20 次/10 分钟），多实例部署需改为 Redis 实现；连续高频自动化测试时需重启服务或在脚本中控制登录次数。
- 余额购买在卖家确认前可直接退款，确认后需卖家同意或由客服裁决。确认收货后不再提供退款。充值与提现为演示操作，不接入真实支付渠道或银行卡，不会产生真实资金往来。