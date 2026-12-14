/**
 * T4 状态栏进度显示模块。
 *
 * 职责：在 Pi 底部状态栏显示任务完成进度，例如 "📋 2/5 done"。
 *
 * 设计要点：
 * - 纯函数 formatTodoStatus：输入任务数组、输出状态栏文本，不依赖 Pi 运行时，可独立单测。
 * - 无任务时返回 undefined，调用方据此清除状态栏（setStatus(id, undefined)），
 *   满足验收「没有任务时状态栏不显示」。
 * - updateStatusBar 封装了 ctx.hasUI 判断与 setStatus 调用，供扩展入口在
 *   session_start（会话恢复）以及每条命令之后调用，保证进度实时刷新。
 */

import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import { loadTodoList, type SessionEntryLike, type TodoTask } from "./storage";

/** 状态栏条目的固定 id，与 T1 桩函数里的 "todo" 保持一致 */
export const STATUS_KEY = "todo";

/**
 * 根据任务清单生成状态栏文本。
 *
 * @param tasks 当前会话任务清单
 * @returns 形如 "📋 2/5 done" 的文本；无任务返回 undefined（表示不显示）
 */
export function formatTodoStatus(tasks: readonly TodoTask[]): string | undefined {
	if (tasks.length === 0) return undefined;
	const done = tasks.filter((task) => task.status === "done").length;
	return `📋 ${done}/${tasks.length} done`;
}

/**
 * 用会话条目刷新状态栏（供事件回调使用）。
 *
 * @param ctx 扩展上下文
 * @param entries 当前会话分支的条目；传入后内部用 loadTodoList 解析
 */
export function refreshStatusFromEntries(ctx: ExtensionContext, entries: readonly SessionEntryLike[]): void {
	if (!ctx.hasUI) return;
	const text = formatTodoStatus(loadTodoList(entries));
	ctx.ui.setStatus(STATUS_KEY, text);
}
