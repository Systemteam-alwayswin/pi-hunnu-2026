# 实践 08｜第 11 组交付与集成验收记录

## 一、固定版本

| 项目 | 提交号 |
| --- | --- |
| 课程版基线 | `105d0ff61fa8e847dfcdb54d357e072507fb2d51`（105d0ff61） |
| 小组交付版本 | `bfd6d1ad3cfa3feef1728f0264f10fb9d154d2f4`（bfd6d1ad3，merge PR #8 后的 main） |

功能：会话内多步骤任务清单 `/todo`（add / done / list / remove + AI 上下文注入 + 状态栏进度）。

需求 Issue：#1（实践课6 需求分析）
关键 PR：#3（T1 框架）、#5（T2 持久化）、#7（T3 命令）、#8（T4 注入与状态栏）

## 二、环境与启动

| 项目 | 要求 |
| --- | --- |
| 操作系统 | Windows 11（macOS / Linux 同样适用） |
| Node.js | ≥ 22.19 |
| 依赖安装 | 仓库根目录 `npm install` |
| 启动 | `.\pi-test.ps1`（Windows）或 `./pi-test.sh`（Linux/macOS） |
| 扩展加载 | 项目级扩展位于 `.pi/extensions/todo/index.ts`，Pi 启动时自动扫描 `.pi/extensions/*/index.ts`；首次进入项目需执行 `/trust` 信任该目录；改代码后用 `/reload` 热重载 |
| AI 能力 | 需要 `/login` 配置任一模型供应商；仅跑单测时不需要 |

### 示例输入与预期

| 输入 | 预期结果 |
| --- | --- |
| `/todo add 实现用户登录` | 提示「已添加 [1] 实现用户登录」，状态栏出现 `📋 0/1 done` |
| `/todo add 表单校验` | 提示「已添加 [2] 表单校验」，状态栏 `📋 0/2 done` |
| `/todo list` | 列出两条 ⬜ 任务，末行 `进度：0/2 tasks done` |
| `/todo done 1` | 提示「任务 [1] 已完成」，状态栏 `📋 1/2 done` |
| 向 AI 提问「我当前还有哪些任务没完成？」 | AI 直接引用清单作答（上下文注入生效） |
| `/todo remove 1` | 删除首条，剩余任务重新编号为 1 |
| 重启后 `.\pi-test.ps1 -c` 恢复会话 | 清单与进度保持，状态栏一致 |

## 三、复验步骤（复验人按此操作）

1. 新建检出目录并切到交付提交：

```powershell
git clone https://github.com/Systemteam-alwayswin/pi-hunnu-2026.git
cd pi-hunnu-2026
git checkout bfd6d1ad3cfa3feef1728f0264f10fb9d154d2f4
npm install
```

2. 启动并信任项目，按上表示例输入逐条执行。
3. 跑自动化验收（不依赖模型密钥）：

```powershell
node practice/verify-todo.mjs
npx vitest run --config vitest.todo.config.ts
```

4. 对比课程基线（原版）：另开一个检出目录切到 `105d0ff61`，执行 `node practice/verify-todo.mjs <基线目录>`，可见 `/todo` 未注册。

## 四、三类用例结果

### 1. 正常使用（同一输入，原版 vs 小组版）

| 输入 | 原版（105d0ff61） | 小组版（bfd6d1ad3） |
| --- | --- | --- |
| `/todo add 实现用户登录` | 无 `/todo` 命令，提示未知命令 | `[info] 已添加 [1] 实现用户登录`，状态栏 `📋 0/1 done` |
| `/todo list` | 无该命令 | `[1] ⬜ 实现用户登录 ⏎ [2] ⬜ 表单校验 ⏎ 进度：0/2 tasks done` |
| `/todo done 1` | 无该命令 | `[info] 任务 [1] 已完成：实现用户登录`，状态栏 `📋 1/2 done` |
| AI 请求前注入 | 无 | 注入 `## 当前任务清单（供你参考执行）（进度 1/2）` + `- [x] 实现用户登录` / `- [ ] 表单校验` |

原版实测输出：

```
=== 原版（课程基线 105d0ff61） ===
todo 扩展目录: 不存在
注册的 /todo 命令: 无
执行 /todo add 实现登录 → Pi 报未知命令（命令未注册）
```

### 2. 边界情况

| 场景 | 实际输出 | 是否符合预期 |
| --- | --- | --- |
| `done 999`（不存在的编号） | `[error] Task #999 不存在`，不写入会话 | ✅ |
| `add`（空输入） | `[warning] 用法：/todo add <任务描述>`，不创建任务 | ✅ |
| 空会话 | 不注入上下文（返回 undefined）；状态栏 `todo=(清除)` | ✅ |
| 空会话 `list` | `暂无任务，使用 /todo add 添加` | ✅ |

### 3. 回归验证

| 场景 | 结果 |
| --- | --- |
| 删除任务后重新编号 | 删除 [1] 后剩余任务编号变为 1，进度 `0/1` ✅ |
| 无 UI 模式（`--print` / `--mode json`） | `setStatus` 调用 0 次，不报错 ✅ |
| 会话恢复 | 每次修改追加 `todo-list` 快照，`session_start` 读最新快照恢复 ✅ |
| 与既有命令共存 | `/todo` 为独立命令，未改动核心源码，其他命令不受影响 ✅ |

## 五、自动化证据

```
npx vitest run --config vitest.todo.config.ts
 Test Files  4 passed (4)
      Tests  29 passed (29)
```

```
npx tsc --noEmit ... .pi/extensions/todo/*.ts
EXIT=0
```

完整交互输出见 `practice/verify-todo.mjs` 运行结果（上表已摘录）。

## 六、结论

三类用例全部通过，交付版本 `bfd6d1ad3` 可用于验收；功能未改动 Pi 核心，删除 `.pi/extensions/todo/` 即可完全回退。
