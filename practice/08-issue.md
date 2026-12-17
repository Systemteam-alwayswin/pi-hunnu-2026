## 基本信息

| 项目 | 内容 |
| --- | --- |
| 组号 | 第 11 组 |
| 小组仓库 | https://github.com/Systemteam-alwayswin/pi-hunnu-2026 |
| 需求 Issue | https://github.com/Systemteam-alwayswin/pi-hunnu-2026/issues/1 |
| Project | https://github.com/Systemteam-alwayswin/pi-hunnu-2026/projects |
| 课程版基线 | `105d0ff61fa8e847dfcdb54d357e072507fb2d51` |
| 小组交付版本 | `bfd6d1ad3cfa3feef1728f0264f10fb9d154d2f4`（main，含 PR #8 合并） |

## 功能简介

会话内多步骤任务清单 `/todo`：`add` / `done` / `list` / `remove` 四个子命令，任务写入会话 JSONL 快照，恢复会话后保持；每次请求前把未完成任务注入模型上下文，并在状态栏显示 `📋 已完成/总数 done` 进度。完全通过 Pi 扩展 API 实现，位于 `.pi/extensions/todo/`，不修改核心源码。

## 关键 PR

| PR | 内容 | 作者 |
| --- | --- | --- |
| #3 | T1 扩展框架与命令注册骨架 | macy1124 |
| #5 | T2 持久化模块（会话快照读写） | 4everik |
| #7 | T3 命令逻辑（add/done/list/remove） | zhoutiantian616 |
| #8 | T4 AI 上下文注入与状态栏进度 | keyser66 |

## 运行说明

环境：Node.js ≥ 22.19，Windows 11 / macOS / Linux。

```powershell
git clone https://github.com/Systemteam-alwayswin/pi-hunnu-2026.git
cd pi-hunnu-2026
git checkout bfd6d1ad3cfa3feef1728f0264f10fb9d154d2f4
npm install
.\pi-test.ps1          # 首次进入执行 /trust 信任项目，扩展自动加载
```

示例输入与预期：

```
/todo add 实现用户登录      → 已添加 [1] 实现用户登录，状态栏 📋 0/1 done
/todo add 表单校验          → 已添加 [2] 表单校验，状态栏 📋 0/2 done
/todo list                 → 两条 ⬜ 任务，进度 0/2 tasks done
/todo done 1               → 任务 [1] 已完成，状态栏 📋 1/2 done
向我提问"还有哪些任务没完成" → AI 直接引用清单（上下文注入生效）
```

环境与启动截图：<!-- 待补：pi-test.ps1 启动 + /todo list 截图 -->

## 验证记录

完整验收记录（固定版本、复验步骤、三类用例、自动化输出）：
https://github.com/Systemteam-alwayswin/pi-hunnu-2026/blob/main/practice/08-acceptance.md

自动化证据：

- `npx vitest run --config vitest.todo.config.ts` → 4 个测试文件、29 个测试全部通过
- `tsc --noEmit` 扩展源码 0 错误
- `node practice/verify-todo.mjs` 对比基线版与小组版：基线版无 `/todo` 命令，小组版四类操作与注入均符合预期

三类用例结论：

| 类别 | 结果 |
| --- | --- |
| 正常使用 | 原版无该命令；小组版添加/查看/完成/注入均符合预期 ✅ |
| 边界情况 | 不存在编号、空输入、空会话均给出明确提示且不写脏数据 ✅ |
| 回归验证 | 删除后重新编号、无 UI 模式不调用 setStatus、会话恢复、与其他命令共存均正常 ✅ |

## 组员账号与贡献

| 账号 | 贡献 |
| --- | --- |
| macy1124（组长） | 需求分析（实践 06）、T1 扩展框架与命令注册、评审 T4、合并与集成验收、课程材料提交 |
| 4everik | T2 持久化模块（storage.ts + 9 个单测）、评审 T1 |
| zhoutiantian616 | T3 命令逻辑（commands.ts + 8 个单测）、评审 T2 |
| keyser66 | T4 AI 上下文注入与状态栏（context.ts / statusbar.ts + 12 个单测）、评审 T3 |
