/**
 * Todo Extension —— 扩展入口：命令注册与参数解析
 *
 * 位置：.pi/extensions/todo/index.ts（项目级扩展，需在可信项目中才会加载）
 * 加载：pi 启动时自动发现；改动后在会话里执行 /reload 即可热重载
 *
 * 模块分工：
 *   T1 本文件：命令注册、参数解析、帮助文本
 *   T2 storage.ts：session 持久化（Task 类型、saveTodoList / loadTodoList）
 *   T3 commands.ts：add / done / list / remove 的具体逻辑
 *   T4 context.ts / statusbar.ts：AI 上下文注入与状态栏
 *
 * 使用方式：
 *   /todo add 实现用户登录
 *   /todo done 1
 *   /todo list
 *   /todo remove 1
 */

import type { ExtensionAPI, ExtensionCommandContext, ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { AutocompleteItem } from "@earendil-works/pi-tui";
import { handleAdd, handleDone, handleList, handleRemove } from "./commands";

/** 支持的子命令 */
const SUB_COMMANDS = ["add", "done", "list", "remove", "help"] as const;

type SubCommand = (typeof SUB_COMMANDS)[number];

const HELP_TEXT = [
	"用法：",
	"  /todo add <任务描述>     添加一条任务",
	"  /todo done <编号>        把任务标记为已完成",
	"  /todo list               列出全部任务与进度",
	"  /todo remove <编号>      删除一条任务",
].join("\n");

/**
 * 把 `/todo` 后面的原始参数拆成「子命令 + 剩余内容」。
 * 例如 "add 实现登录" -> { sub: "add", rest: "实现登录" }
 */
export function parseArgs(raw: string): { sub: SubCommand; rest: string } {
	const trimmed = raw.trim();
	if (!trimmed) return { sub: "help", rest: "" };

	const spaceIndex = trimmed.indexOf(" ");
	const head = (spaceIndex === -1 ? trimmed : trimmed.slice(0, spaceIndex)).toLowerCase();
	const rest = spaceIndex === -1 ? "" : trimmed.slice(spaceIndex + 1).trim();

	if ((SUB_COMMANDS as readonly string[]).includes(head)) {
		return { sub: head as SubCommand, rest };
	}

	// 未知子命令按 help 处理，把原文带上方便提示
	return { sub: "help", rest: trimmed };
}

/** 更新底部状态栏的任务进度（T4 会接入真实的 done/total） */
function updateStatus(ctx: ExtensionContext, done = 0, total = 0): void {
	if (!ctx.hasUI) return;
	ctx.ui.setStatus("todo", total > 0 ? `todo ${done}/${total}` : "todo");
}

export default function todoExtension(pi: ExtensionAPI): void {
	pi.registerCommand("todo", {
		description: "会话内多步骤任务清单：add / done / list / remove",
		getArgumentCompletions: (prefix: string): AutocompleteItem[] | null => {
			const items = SUB_COMMANDS.map((sub) => ({ value: sub, label: sub }));
			const filtered = items.filter((item) => item.value.startsWith(prefix));
			return filtered.length > 0 ? filtered : null;
		},
		handler: async (args: string, ctx: ExtensionCommandContext) => {
			const { sub, rest } = parseArgs(args);

			switch (sub) {
				case "add":
					handleAdd(rest, pi, ctx);
					return;
				case "done":
					handleDone(rest, pi, ctx);
					return;
				case "list":
					handleList(ctx);
					return;
				case "remove":
					handleRemove(rest, pi, ctx);
					return;
				default:
					ctx.ui.notify(HELP_TEXT, "info");
			}
		},
	});

	// 会话启动 / 恢复 / 重载时触发：T4 在这里读取 storage 并刷新状态栏进度
	pi.on("session_start", async (_event, ctx) => {
		updateStatus(ctx);
	});
}
