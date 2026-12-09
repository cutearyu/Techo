# Techo 项目约定

- 需求以 Linear PRD v0.2 和对应任务验收标准为准。分支和 PR 带上 RYU 编号。
- 当前是本地交互原型；不要将模拟登录、本地存储或示例界面描述成真实云端功能。
- 保留计划与实际记录的独立性；不得自动伪造实际记录、心情或每日 check。
- 日期使用日历日期，金额使用整数分。缺失 check 与 acted=false 严格区分。
- 变更领域逻辑时运行有意义的边界测试；交付前运行 npm run verify。
- 真实凭据、个人手帐、数据库导出不进入公开 Git 历史。只提交虚构示例。
- PR 写清问题、最终行为、Linear 任务、验证结果与未完成项；等待用户 review 后再合并。
- 未完成浏览器或服务验证时如实记录，不能用构建成功代替。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
