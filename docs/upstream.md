# 上游项目说明

## 1. 调研与选型

调研日期：2026-12-23。目标是寻找一个现代技术栈、许可证清晰、可直接改造为校园二手交易系统的开源项目。对比后没有发现同时满足“现代栈 + 许可清晰 + 持续维护 + 直接贴合校园场景”的项目，因此选择 **通用高质量市场骨架 + 校园业务自研模块** 的路线，以 [jackblatch/OneStopShop](https://github.com/jackblatch/OneStopShop) 作为工程思路和 MIT 许可起点。

| 项目 | 技术栈与定位 | 社区与维护（调研时） | 许可证 | 结论 |
| --- | --- | --- | --- | --- |
| [jackblatch/OneStopShop](https://github.com/jackblatch/OneStopShop) | Next.js App Router、Drizzle + MySQL 多卖家市场 | 约 591 stars、44 forks，最后推送 2024-07 | MIT | **选为工程起点**，升级依赖并替换海外 SaaS |
| [vancece/secondHandMiniprogram](https://github.com/vancece/secondHandMiniprogram) | 微信小程序 + 云开发校园二手 | 7 stars，最后推送 2026-03 | MIT | 业务贴合但绑定小程序与云开发，作为功能参考 |
| [wsk1103/Used-Trading-Platform](https://github.com/wsk1103/Used-Trading-Platform) | Java SSM + JSP 校园二手 | 1781 stars，最后推送 2023-04 | MIT | 业务完整但技术栈过旧，仅参考领域模型 |
| [lvr1997/kd-second-hand-workshop](https://github.com/lvr1997/kd-second-hand-workshop) | Java SSM 校园二手 | 468 stars | 无许可证 | 不复制代码，仅参考功能清单 |
| [xuhuai66/used-book-pro](https://github.com/xuhuai66/used-book-pro) | 微信云开发二手书商城 | 1819 stars，最后推送 2022-12 | 无许可证 | 品类过窄且不能合法复用，排除 |
| [medusajs/medusa](https://github.com/medusajs/medusa) | TypeScript 电商核心 | 约 3.8 万 stars，持续高频维护 | MIT（核心） | 面向 B2C 标品交易，改造成 C2C 面交偏重，排除 |
| [sharetribe/sharetribe](https://github.com/sharetribe/sharetribe) | Ruby 点对点市场 | 已停止主动维护 | Sharetribe Community Public License | 维护状态与许可证均不合适，排除 |

## 2. 上游快照信息

- 仓库地址：<https://github.com/jackblatch/OneStopShop>
- 分支：`main`
- 获取日期：2026-12-23
- 最新提交：`31208da07043b369e02f55d3a77ecebb64056577`（2024-07-02T21:45:15Z，`Merge pull request #62 from jackblatch/chore/bump-ut`）
- 获取方式：通过 Codeload 下载源码压缩包
  - URL：<https://codeload.github.com/jackblatch/OneStopShop/zip/refs/heads/main>
  - 本地文件名：`onestopshop-main.zip`
  - 大小：859,968 字节
  - SHA-256：`43815C2FED2694C11C24D5FBC5A958B0091F53CEB6096B290117659F326BD922`

本地复核命令：

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath 'onestopshop-main.zip'
```

```bash
sha256sum onestopshop-main.zip
```

本仓库未保留上游 `.git` 历史，因此没有直接 `git rebase` 上游；上游快照与提交信息记录在此处，便于追溯。

## 3. 保留与替换

OneStopShop 在 README 中自述仍在开发中，依赖版本偏旧，且集成 Clerk、Stripe Connect、PlanetScale、UploadThing、Upstash 等海外服务，无法在国内直接部署。本项目保留其工程思路与 MIT 许可，按校园业务重新搭建代码库，未直接复制其页面素材或第三方服务集成代码。

| 处理方式 | 内容 |
| --- | --- |
| 保留并升级 | pnpm workspace 单仓库结构、Next.js App Router 工程结构、Drizzle ORM + MySQL 数据层、卖家商品管理思路、后台表格与表单模式、Tailwind CSS 设计基础 |
| 移除或替换 | Clerk 替换为自研数据库会话 + Cookie 认证；Stripe Connect 移除，改为线下面交状态机与交接码；PlanetScale 替换为本地/自建 MySQL；UploadThing 替换为服务端 sharp 转码 + 本地/S3 存储；Upstash 替换为可选自建 Redis；删除购物车、多件库存与平台抽成逻辑 |
| 新增自研 | 校园认证与审核、闲置发布/草稿/上下架、分类与中文搜索、收藏与最近浏览、站内实时聊天、面交预约与交接码、超时回收、双方互评与信用分、举报与敏感词、通知中心、管理后台与审计日志、原创 SVG 演示素材生成器 |
| 界面与文案 | 全新原创品牌“青禾集市”、奶油/深绿/lime 视觉系统、29 张原创 SVG 商品插图、全部演示数据与文案，不复制上游或无许可证项目的素材 |

## 4. 许可证合规

- 上游项目采用 MIT License，Copyright (c) 2023 @jackblatch。
- 本项目在根目录 `LICENSE` 中保留上游版权与许可声明，并补充本项目版权。
- 第三方依赖清单见 `THIRD_PARTY_LICENSES.md`；仅使用 MIT、Apache-2.0、ISC 等宽松许可证依赖。
- 未复制无许可证仓库（如 `lvr1997/kd-second-hand-workshop`、`xuhuai66/used-book-pro`）的代码、图片或文案。