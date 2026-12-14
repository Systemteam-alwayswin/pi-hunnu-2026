/**
 * T4 AI 上下文注入模块。
 *
 * 职责：把当前会话的任务清单变成一段可注入到 system prompt 的文本，
 * 让模型在每次请求前都能看到「已完成 / 待完成」的任务，从而在回复中参考它。
 *
 * 设计要点：
 * - 纯函数 buildTodoContextBlock：输入任务数组、输出注入文本，不依赖 Pi 运行时，可独立单测。
 * - 注入内容始终包含全部任务（含已完成项），已完成项用 [x]、待办用 [ ]，
 *   这样模型既能看到待办，也能知道哪些已经做完，避免重复劳动。
 * - 无任务时返回 null，调用方据此跳过注入，不往 prompt 里塞空段落。
 *
 * 注入时机由扩展入口负责：pi.on("before_agent_start", ...)。
 * 注意本版本 Pi 没有 beforeModelRequest 事件，正确事件是 before_agent_start，
 * 通过返回 { systemPrompt } 注入（见 packages/coding-agent/docs/extensions.md）。
 */

import type { TodoTask } from "./storage";

/** 注入到 system prompt 的段落标题，固定不变，方便测试与模型识别 */
export const TODO_CONTEXT_HEADING = "## 当前任务清单（供你参考执行）";

/**
 * 根据任务清单生成要注入 system prompt 的文本块。
 *
 * @param tasks 当前会话的任务清单（来自 loadTodoList）
 * @returns 注入文本；无任务时返回 null
 */
export function buildTodoContextBlock(tasks: readonly TodoTask[]): string | null {
	if (tasks.length === 0) return null;

	const lines = tasks.map((task) => {
		const box = task.status === "done" ? "x" : " ";
		return `- [${box}] ${task.description}`;
	});

	const done = tasks.filter((task) => task.status === "done").length;
	const summary = `（进度 ${done}/${tasks.length}）`;

	return [TODO_CONTEXT_HEADING + summary, ...lines].join("\n");
}
