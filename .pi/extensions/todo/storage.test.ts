import { describe, expect, it } from "vitest";
import {
	loadTodoList,
	nextTaskId,
	saveTodoList,
	TODO_ENTRY_TYPE,
	type AppendEntrySink,
	type SessionEntryLike,
	type TodoTask,
} from "./storage";

function makeTasks(): TodoTask[] {
	return [
		{ id: 1, description: "创建数据库 schema", status: "pending" },
		{ id: 2, description: "实现 REST API", status: "pending" },
		{ id: 3, description: "编写单元测试", status: "done" },
	];
}

function captureSink(): { sink: AppendEntrySink; calls: Array<{ customType: string; data?: unknown }> } {
	const calls: Array<{ customType: string; data?: unknown }> = [];
	const sink: AppendEntrySink = {
		appendEntry(customType, data) {
			calls.push({ customType, data });
		},
	};
	return { sink, calls };
}

/** 把捕获的写入转成会话条目，模拟真实 JSONL 的 CustomEntry */
function callsToEntries(calls: Array<{ customType: string; data?: unknown }>): SessionEntryLike[] {
	return calls.map((call) => ({ type: "custom", customType: call.customType, data: call.data }));
}

describe("todo storage", () => {
	it("创建任务 → 保存 → 重新加载 → 数据一致（round-trip）", () => {
		const { sink, calls } = captureSink();
		const tasks = makeTasks();
		saveTodoList(sink, tasks);

		expect(calls).toHaveLength(1);
		expect(calls[0].customType).toBe(TODO_ENTRY_TYPE);

		const restored = loadTodoList(callsToEntries(calls));
		expect(restored).toEqual(tasks);
	});

	it("加载空 session 返回空数组，不崩溃", () => {
		expect(loadTodoList([])).toEqual([]);
	});

	it("没有 todo-list 条目的 session 返回空数组", () => {
		const entries: SessionEntryLike[] = [
			{ type: "message" },
			{ type: "custom", customType: "status-card", data: { title: "其他扩展" } },
		];
		expect(loadTodoList(entries)).toEqual([]);
	});

	it("旧版本（version 缺失）的 todo 条目被忽略", () => {
		const entries: SessionEntryLike[] = [
			{
				type: "custom",
				customType: TODO_ENTRY_TYPE,
				data: { tasks: [{ id: 1, description: "旧任务", status: "done" }] }, // 没有 version 字段
			},
		];
		expect(loadTodoList(entries)).toEqual([]);
	});

	it("未知 version 的条目被忽略（向前兼容，不崩溃）", () => {
		const entries: SessionEntryLike[] = [
			{ type: "custom", customType: TODO_ENTRY_TYPE, data: { version: 99, tasks: [] } },
		];
		expect(loadTodoList(entries)).toEqual([]);
	});

	it("data 非法（字符串 / null）不崩溃，返回空数组", () => {
		const entries: SessionEntryLike[] = [
			{ type: "custom", customType: TODO_ENTRY_TYPE, data: "garbage" },
			{ type: "custom", customType: TODO_ENTRY_TYPE, data: null },
		];
		expect(loadTodoList(entries)).toEqual([]);
	});

	it("tasks 中单条非法任务被跳过，合法任务保留", () => {
		const entries: SessionEntryLike[] = [
			{
				type: "custom",
				customType: TODO_ENTRY_TYPE,
				data: {
					version: 1,
					tasks: [
						{ id: 1, description: "合法任务", status: "pending" },
						{ id: "2", description: "id 不是数字" },
						{ id: 3, description: "状态非法", status: "archived" },
						null,
					],
				},
			},
		];
		expect(loadTodoList(entries)).toEqual([{ id: 1, description: "合法任务", status: "pending" }]);
	});

	it("多次保存后加载最后一次快照（最新状态胜出）", () => {
		const { sink, calls } = captureSink();
		saveTodoList(sink, [{ id: 1, description: "a", status: "pending" }]);
		saveTodoList(sink, [{ id: 1, description: "a", status: "done" }]);

		const restored = loadTodoList(callsToEntries(calls));
		expect(restored).toEqual([{ id: 1, description: "a", status: "done" }]);
	});

	it("nextTaskId：空列表返回 1，否则最大 id + 1", () => {
		expect(nextTaskId([])).toBe(1);
		expect(nextTaskId(makeTasks())).toBe(4);
	});
});
