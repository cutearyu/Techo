# Techo · 成长手帐

记录每日计划和实际发生的小事，通过情绪日历与每周主题看见自己的变化。支持手机和电脑布局。

**当前交付是 RYU-5 / RYU-6 的可运行交互原型。** 首次打开显示虚构示例，点击「保存更改」后存入当前浏览器的 localStorage；尚未实现真实登录、云端数据库和跨设备同步。登录页仅展示交互，不会发送账号或密码。

- 源码：[cutearyu/Techo](https://github.com/cutearyu/Techo)
- 需求：[PRD v0.2](https://linear.app/cutea/document/成长手帐-prd-v02-f56380f0d8cb)
- 当前任务：[RYU-5 页面原型](https://linear.app/cutea/issue/RYU-5)、[RYU-6 工程初始化](https://linear.app/cutea/issue/RYU-6)
- [页面流程与设计取舍](docs/prototype.md) · [技术方案与后续接入](docs/architecture.md) · [验证记录](docs/verification.md)

## 本地启动

需要 Node.js 22.18+、npm 和 Git。CI 使用 Node.js 22。依赖通过 `package-lock.json` 锁定。

```sh
git clone https://github.com/cutearyu/Techo.git
cd Techo
git checkout feat/RYU-6-foundation
npm ci
npm run dev
```

打开终端打印的 `http://127.0.0.1:3000`。原型无需环境变量。`.env.example` 仅预留后续云端接入的公开配置名称，不能填写服务端密钥并提交。

```sh
npm run check   # TypeScript
npm test        # 日期、提醒、金额、导出、实际记录等领域测试
npm run build  # 生成静态站点 out/
npm run verify # 顺序执行上述检查
```

`out/` 可由任意支持 HTTPS 的静态托管服务提供；请通过 HTTP/HTTPS 打开，不要双击 HTML 文件。GitHub Actions 会在 PR 和 main 分支推送时执行安装、类型检查、测试、构建。

## 可以体验

- 今日手帐：天气、五级心情、一句话、每日计划、实际记录、饮食、人民币开销。
- 计划可完成、取消、改期，保留原计划日期；「记入实际」需要填写实际日期，完成计划不会自动生成实际记录。
- 月历显示心情、重要日期和计划数量；空白日不虚构心情，未来日期只允许提前安排。
- 重要日期支持单日、跨月范围、预计标记、公历年度生日和提前提醒；2 月 29 日生日需选择非闰年日期。
- 每周主题、每日「有行动 / 今天没有」与一句记录、计划和实际对照、三项周回顾。
- 应用内提醒及已处理状态、账户时区、JSON 导出和开销 CSV 导出。
- 日记 JSON 导入：完整原文、按日期合并、重复保护和导入前备份，见 [导入说明](docs/import.md)。
- 原型状态菜单可演示保存失败、编辑冲突；删除日记、计划、重要日期会先确认。

## 使用边界

本地存储与浏览器、网站地址绑定，清理浏览器数据会删除记录。原型没有账号隔离，也没有云端备份；可使用设置中的导出保留输入。手机和电脑暂不共享记录。不同站点地址的原型数据也不互通。

后续按 Linear 任务接入数据库与用户隔离（RYU-8）、真实登录和同步（RYU-9），再完成各功能的云端实现与正式验收。公开仓库只存代码、虚构示例和开发文档。
