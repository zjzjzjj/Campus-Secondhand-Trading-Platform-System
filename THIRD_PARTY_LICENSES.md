# 第三方项目与许可说明

本项目以 [jackblatch/OneStopShop](https://github.com/jackblatch/OneStopShop) 的市场型产品结构和工程思路为起点，重新搭建为校园二手交易系统。上游项目采用 MIT License，原始版权声明已保留在根目录 `LICENSE` 中。

## 上游项目

- **OneStopShop** — Copyright (c) 2023 @jackblatch — MIT License
  - 上游仓库：<https://github.com/jackblatch/OneStopShop>
  - 上游源码获取日期：2026-12-23
  - 上游分支：`main`
  - 上游最新提交：`31208da07043b369e02f55d3a77ecebb64056577`（2024-07-02）
  - 上游源码包 SHA-256：`43815C2FED2694C11C24D5FBC5A958B0091F53CEB6096B290117659F326BD922`
  - 详细记录见 `docs/upstream.md`
  - 本项目保留其 MIT 许可文本，移除了 Clerk、Stripe Connect、UploadThing、PlanetScale、Upstash 相关依赖与设计，并新增校园认证、闲置发布、搜索、聊天、面交订单、评价、举报与管理后台等模块。

## 运行时依赖

主要运行时依赖及其许可证如下，完整版本锁定见 `pnpm-lock.yaml`：

| 依赖 | 用途 | 许可证 |
| --- | --- | --- |
| Next.js / React | Web 框架与界面 | MIT |
| Drizzle ORM / drizzle-kit | 数据访问与迁移 | Apache-2.0 |
| mysql2 | MySQL 驱动 | MIT |
| Tailwind CSS | 样式系统 | MIT |
| Zod | 输入校验 | MIT |
| Socket.IO / socket.io-client | 实时通信 | MIT |
| Sharp | 图片压缩与转码 | Apache-2.0 |
| bcryptjs | 密码哈希 | MIT |
| MinIO SDK | S3 兼容对象存储 | Apache-2.0 |
| lucide-react | 图标 | ISC |
| sonner | 消息提示 | MIT |

## 演示素材

- `apps/web/public/demo/real` 下的 30 张实物商品照片覆盖全部演示闲置，来自公开网络图片（Unsplash、Pixabay、Vecteezy 等免费图源及部分公开商品实拍），经裁切压缩为 WebP，仅用于非商业课程与作品集演示，版权归原作者所有。逐张来源与许可说明见 `apps/web/public/demo/real/CREDITS.md`，正式上线请替换为自有实拍或已授权素材。
- `apps/web/public/demo` 下其余 29 张原创 SVG 插图仅作为设计过程稿保留，当前种子数据不再引用。
- 界面文案、品牌名“青禾集市”与演示数据均为虚构，仅用于课程与作品集展示。