/**
 * T3 命令实现：/todo add / done / list / remove 的真实逻辑。
 *
 * 依赖 T2 的 storage 模块：
 *   读取：ctx.sessionManager.getBranch() → loadTodoList()
 *   写回：saveTodoList(pi, tasks) → pi.appendEntry("todo-list", 整体快照)
 *
 * 每次命令都从会话分支重新读取，不在内存里缓存：
 * 分支切换（/tree）或会话恢复后，清单自动跟随当前分支的最新快照。
 */

import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { loadTodoList, nextTaskId, saveTodoList, type TodoTask } from "./storage";

const ADD_USAGE = "用法：/todo add <任务描述>";
const DONE_USAGE = "用法：/todo done <编号>，编号需为正整数";
const REMOVE_USAGE = "用法：/todo remove <编号>，编号需为正整数";
const EMPTY_HINT = "暂无任务，使用 /todo add 添加";

/** 读取当前分支上的任务清单 */
function loadTasks(ctx: ExtensionCommandContext): TodoTask[] {
	return loadTodoList(ctx.sessionManager.getBranch());
}

/** 解析参数中的任务编号，非正整数返回 null */
function parseTaskId(rest: string): number | null {
	const id = Number(rest);
	return Number.isInteger(id) && id > 0 ? id : null;
}

/** /todo add <描述>：分配自增编号，状态 pending，写回会话 */
export function handleAdd(rest: string, pi: ExtensionAPI, ctx: ExtensionCommandContext): void {
	const description = rest.trim();
	if (!description) {
		ctx.ui.notify(ADD_USAGE, "warning");
		return;
	}

	const tasks = loadTasks(ctx);
	const task: TodoTask = { id: nextTaskId(tasks), description, status: "pending" };
	saveTodoList(pi, [...tasks, task]);
	ctx.ui.notify(`已添加 [${task.id}] ${task.description}`, "info");
}

/** /todo done <编号>：把指定任务置为已完成并写回会话 */
export function handleDone(rest: string, pi: ExtensionAPI, ctx: ExtensionCommandContext): void {
	const id = parseTaskId(rest);
	if (id === null) {
		ctx.ui.notify(DONE_USAGE, "warning");
		return;
	}

	const tasks = loadTasks(ctx);
	const target = tasks.find((task) => task.id === id);
	if (!target) {
		ctx.ui.notify(`Task #${id} 不存在`, "error");
		return;
	}
	if (target.status === "done") {
		ctx.ui.notify(`任务 [${id}] 已经是完成状态：${target.description}`, "info");
		return;
	}

	const updated = tasks.map((task): TodoTask => (task.id === id ? { ...task, status: "done" } : task));
	saveTodoList(pi, updated);
	ctx.ui.notify(`任务 [${id}] 已完成：${target.description}`, "info");
}

/** /todo list：列出全部任务并显示进度汇总 */
export function handleList(ctx: ExtensionCommandContext): void {
	const tasks = loadTasks(ctx);
	if (tasks.length === 0) {
		ctx.ui.notify(EMPTY_HINT, "info");
		return;
	}

	const done = tasks.filter((task) => task.status === "done").length;
	const lines = tasks.map((task) => `[${task.id}] ${task.status === "done" ? "✅" : "⬜"} ${task.description}`);
	ctx.ui.notify([...lines, "", `进度：${done}/${tasks.length} tasks done`].join("\n"), "info");
}

/** /todo remove <编号>：删除任务后重新编号（保持 1..N 连续），写回会话 */
export function handleRemove(rest: string, pi: ExtensionAPI, ctx: ExtensionCommandContext): void {
	const id = parseTaskId(rest);
	if (id === null) {
		ctx.ui.notify(REMOVE_USAGE, "warning");
		return;
	}

	const tasks = loadTasks(ctx);
	const target = tasks.find((task) => task.id === id);
	if (!target) {
		ctx.ui.notify(`Task #${id} 不存在`, "error");
		return;
	}

	const remaining = tasks
		.filter((task) => task.id !== id)
		.map((task, index): TodoTask => ({ ...task, id: index + 1 }));
	saveTodoList(pi, remaining);
	ctx.ui.notify(`已删除 [${id}] ${target.description}，剩余 ${remaining.length} 条`, "info");
}
