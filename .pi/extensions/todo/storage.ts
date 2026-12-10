/**
 * T2 持久化模块：/todo 扩展的任务数据模型与会话持久化。
 *
 * 存储策略：每次保存把「整个任务清单」作为一条快照追加到会话
 * （CustomEntry，customType = "todo-list"），不参与 LLM 上下文。
 * 加载时取最后一个 todo-list 条目作为最新状态。
 *
 * 该模块不依赖 Pi 运行时（纯函数 + 最小副作用接口），可独立单测；
 * 真实运行时由扩展入口把 pi 传入 saveTodoList，把会话条目传入 loadTodoList。
 */

/** 单条任务 */
export interface TodoTask {
	id: number;
	description: string;
	status: "pending" | "done";
}

/** 持久化到会话 entry 的完整快照 */
export interface TodoListState {
	/** 数据格式版本。加载时只接受当前版本，旧版本/未知版本一律忽略（向前兼容）。 */
	version: 1;
	tasks: TodoTask[];
}

/** 本扩展写入会话的 entry 类型名（验收：JSONL 中可见 type='todo-list'） */
export const TODO_ENTRY_TYPE = "todo-list";

/** 当前数据格式版本 */
export const TODO_STATE_VERSION = 1;

/** 会话条目最小结构（与 Pi 的 CustomEntry 结构兼容，便于纯函数测试） */
export interface SessionEntryLike {
	type?: unknown;
	customType?: unknown;
	data?: unknown;
}

/** 具备 appendEntry 能力的最小接口（真实运行时传 pi 即可） */
export interface AppendEntrySink {
	appendEntry(customType: string, data?: unknown): void;
}

function isValidTask(value: unknown): value is TodoTask {
	if (!value || typeof value !== "object") return false;
	const task = value as Record<string, unknown>;
	return (
		typeof task.id === "number" &&
		Number.isInteger(task.id) &&
		typeof task.description === "string" &&
		(task.status === "pending" || task.status === "done")
	);
}

/** 解析 entry.data：版本不匹配或结构非法返回空数组，不抛异常。 */
function parseTodoListState(data: unknown): TodoTask[] {
	if (!data || typeof data !== "object") return [];
	const state = data as { version?: unknown; tasks?: unknown };
	if (state.version !== TODO_STATE_VERSION) return [];
	if (!Array.isArray(state.tasks)) return [];

	const tasks: TodoTask[] = [];
	for (const raw of state.tasks) {
		if (!isValidTask(raw)) continue; // 单条非法任务跳过，不拖垮整个清单
		tasks.push({ id: raw.id, description: raw.description, status: raw.status });
	}
	return tasks;
}

/**
 * 从会话条目恢复任务清单。
 * 取最后一个 todo-list 条目（最新快照胜出）；无条目或数据非法返回 []。
 * 调用时机：扩展入口在 session_start 事件里用 ctx.sessionManager.getEntries() 的结果调用本函数。
 */
export function loadTodoList(entries: readonly SessionEntryLike[]): TodoTask[] {
	let latestData: unknown;
	for (const entry of entries) {
		if (entry.type !== "custom" || entry.customType !== TODO_ENTRY_TYPE) continue;
		latestData = entry.data;
	}
	if (latestData === undefined) return [];
	return parseTodoListState(latestData);
}

/** 把整个任务清单作为一条快照追加写入会话。 */
export function saveTodoList(sink: AppendEntrySink, tasks: readonly TodoTask[]): void {
	const state: TodoListState = { version: TODO_STATE_VERSION, tasks: [...tasks] };
	sink.appendEntry(TODO_ENTRY_TYPE, state);
}

/** 分配下一个任务 id：空列表返回 1，否则现有最大 id + 1。 */
export function nextTaskId(tasks: readonly TodoTask[]): number {
	let max = 0;
	for (const task of tasks) {
		if (task.id > max) max = task.id;
	}
	return max + 1;
}
