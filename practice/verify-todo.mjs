// 实践课8 验收脚本：对比原版（课程基线）与小组版（/todo 扩展）
// 用法：node practice/verify-todo.mjs
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { createJiti } from "jiti";

// 可选参数：项目根目录（默认当前目录），用于在基线 worktree 上复验
const ROOT = resolve(process.argv[2] ?? ".");
const EXT = resolve(ROOT, ".pi/extensions/todo/index.ts");
const line = (s) => console.log(s);
const head = (s) => line(`\n=== ${s} ===`);

if (!existsSync(EXT)) {
	head("原版（课程基线 105d0ff61）");
	line("todo 扩展目录: 不存在");
	line("注册的 /todo 命令: 无");
	line("执行 /todo add 实现登录 → Pi 报未知命令（命令未注册）");
	process.exit(0);
}

head("小组版（/todo 扩展）");
const jiti = createJiti(import.meta.url);
const mod = await jiti.import(EXT);

const commands = [];
const events = new Map();
const entries = [];
const pi = {
	registerCommand: (name, opts) => commands.push({ name, opts }),
	on: (evt, handler) => events.set(evt, handler),
	appendEntry: (customType, data) => entries.push({ type: "custom", customType, data }),
};
const notices = [];
const statuses = [];
const mkCtx = (hasUI = true) => ({
	hasUI,
	ui: {
		notify: (m, l = "info") => notices.push(`[${l}] ${String(m).replace(/\n/g, " ⏎ ")}`),
		setStatus: (k, v) => statuses.push(`${k}=${v === undefined ? "(清除)" : v}`),
	},
	sessionManager: { getBranch: () => entries },
});

mod.default(pi);
const cmd = commands[0]?.opts.handler;
const ctx = mkCtx();

line(`注册命令: ${commands.map((c) => c.name).join(", ")}`);
line(`注册事件: ${[...events.keys()].join(", ")}`);

async function step(label, fn) {
	notices.length = 0;
	await fn();
	line(`\n[${label}]`);
	for (const n of notices) line(`  ${n}`);
	if (statuses.length) line(`  状态栏: ${statuses.join(" | ")}`);
}

// 用例 1-3：正常使用
await step("正常使用 1/4：添加两条任务", async () => {
	await cmd("add 实现用户登录", ctx);
	await cmd("add 表单校验", ctx);
});
await step("正常使用 2/4：查看清单", () => cmd("list", ctx));
await step("正常使用 3/4：完成任务 #1", () => cmd("done 1", ctx));
await step("正常使用 4/4：AI 上下文注入", async () => {
	const res = await events.get("before_agent_start")({ systemPrompt: "BASE" }, ctx);
	line(`  注入是否发生: ${res ? "是" : "否"}`);
	if (res) for (const l of res.systemPrompt.split("\n").slice(1)) line(`  ${l}`);
});

// 用例 4-6：边界情况
await step("边界 1/3：完成不存在的编号 #999", () => cmd("done 999", ctx));
await step("边界 2/3：add 不带描述（空输入）", () => cmd("add", ctx));
await step("边界 3/3：空会话不注入、状态栏清除", async () => {
	const empty = { ...mkCtx(), sessionManager: { getBranch: () => [] } };
	const res = await events.get("before_agent_start")({ systemPrompt: "BASE" }, empty);
	line(`  空清单注入: ${res === undefined ? "不注入（正确）" : "错误注入"}`);
	statuses.length = 0;
	await events.get("session_start")({ reason: "resume" }, empty);
	line(`  空会话状态栏: ${statuses.join(" | ") || "(未调用)"}`);
});

// 用例 7-8：回归验证
await step("回归 1/2：删除任务后重新编号", async () => {
	await cmd("remove 1", ctx);
	await cmd("list", ctx);
});
await step("回归 2/2：无 UI 模式（print/json）不调用 setStatus", async () => {
	const noUi = { hasUI: false, ui: { notify: () => {}, setStatus: () => statuses.push("NOUI") }, sessionManager: { getBranch: () => entries } };
	statuses.length = 0;
	await events.get("session_start")({ reason: "resume" }, noUi);
	line(`  setStatus 调用次数: ${statuses.length}（应为 0）`);
});

line(`\n会话快照条目数: ${entries.length}（customType=todo-list）`);
