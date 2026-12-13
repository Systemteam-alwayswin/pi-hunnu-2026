import { describe, expect, it } from "vitest";
import {
	formatTodoStatus,
	refreshStatusFromEntries,
	STATUS_KEY,
} from "./statusbar";
import { TODO_ENTRY_TYPE, type SessionEntryLike, type TodoTask } from "./storage";

function task(id: number, status: "pending" | "done" = "pending"): TodoTask {
	return { id, description: `任务 ${id}`, status };
}

/** 把任务清单包装成一条会话快照条目 */
function entriesOf(tasks: TodoTask[]): SessionEntryLike[] {
	return [
		{
			type: "custom",
			customType: TODO_ENTRY_TYPE,
			data: { version: 1, tasks },
		},
	];
}

describe("todo statusbar formatting", () => {
	it("空任务返回 undefined（状态栏不显示）", () => {
		expect(formatTodoStatus([])).toBeUndefined();
	});

	it("全部待办 → 📋 0/2 done", () => {
		expect(formatTodoStatus([task(1), task(2)])).toBe("📋 0/2 done");
	});

	it("部分完成 → 📋 1/3 done", () => {
		expect(formatTodoStatus([task(1, "done"), task(2), task(3)])).toBe("📋 1/3 done");
	});

	it("全部完成 → 📋 2/2 done", () => {
		expect(formatTodoStatus([task(1, "done"), task(2, "done")])).toBe("📋 2/2 done");
	});
});

describe("refreshStatusFromEntries", () => {
	it("有 UI 时按会话条目刷新状态栏", () => {
		const calls: Array<{ key: string; text: string | undefined }> = [];
		const ctx = {
			hasUI: true,
			ui: {
				setStatus(key: string, text: string | undefined) {
					calls.push({ key, text });
				},
			},
		};
		// 只取 refreshStatusFromEntries 用到的字段，按真实 ExtensionContext 对齐
		const fakeCtx = ctx as unknown as Parameters<typeof refreshStatusFromEntries>[0];
		refreshStatusFromEntries(fakeCtx, entriesOf([task(1, "done"), task(2)]));
		expect(calls).toEqual([{ key: STATUS_KEY, text: "📋 1/2 done" }]);
	});

	it("空会话时清除状态栏（传入 undefined）", () => {
		const calls: Array<string | undefined> = [];
		const ctx = {
			hasUI: true,
			ui: {
				setStatus(_key: string, text: string | undefined) {
					calls.push(text);
				},
			},
		};
		const fakeCtx = ctx as unknown as Parameters<typeof refreshStatusFromEntries>[0];
		refreshStatusFromEntries(fakeCtx, []);
		expect(calls).toEqual([undefined]);
	});

	it("无 UI（print/json 模式）时不调用 setStatus", () => {
		let called = false;
		const ctx = {
			hasUI: false,
			ui: {
				setStatus() {
					called = true;
				},
			},
		};
		const fakeCtx = ctx as unknown as Parameters<typeof refreshStatusFromEntries>[0];
		refreshStatusFromEntries(fakeCtx, entriesOf([task(1)]));
		expect(called).toBe(false);
	});
});
