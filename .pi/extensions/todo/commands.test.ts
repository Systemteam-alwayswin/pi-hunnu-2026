import { describe, expect, it } from "vitest";
import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { handleAdd, handleDone, handleList, handleRemove } from "./commands";
import type { SessionEntryLike } from "./storage";

interface Harness {
	pi: ExtensionAPI;
	ctx: ExtensionCommandContext;
	/** 所有 ctx.ui.notify 的输出，按调用顺序 */
	notices: string[];
	/** 模拟会话条目，pi.appendEntry 写入这里 */
	entries: SessionEntryLike[];
	last(): string;
}

/**
 * 命令层测试替身：commands 只用到 pi.appendEntry 和 ctx.sessionManager.getBranch / ctx.ui.notify，
 * 这里按这两处的真实行为构造最小实现，再用断言把它们对齐到 Pi 的完整类型。
 */
function createHarness(): Harness {
	const entries: SessionEntryLike[] = [];
	const notices: string[] = [];
	const pi = {
		appendEntry(customType: string, data?: unknown) {
			entries.push({ type: "custom", customType, data });
		},
	} as unknown as ExtensionAPI;
	const ctx = {
		hasUI: true,
		sessionManager: { getBranch: () => entries },
		ui: {
			notify(message: string) {
				notices.push(message);
			},
		},
	} as unknown as ExtensionCommandContext;
	return {
		pi,
		ctx,
		notices,
		entries,
		last: () => notices[notices.length - 1] ?? "",
	};
}

describe("todo commands", () => {
	it("连续 add 3 条 → list 显示 3 条，进度 0/3", () => {
		const h = createHarness();
		handleAdd("创建数据库 schema", h.pi, h.ctx);
		handleAdd("实现 REST API", h.pi, h.ctx);
		handleAdd("编写单元测试", h.pi, h.ctx);

		handleList(h.ctx);
		const lines = h.last().split("\n").filter(Boolean);
		expect(lines).toEqual([
			"[1] ⬜ 创建数据库 schema",
			"[2] ⬜ 实现 REST API",
			"[3] ⬜ 编写单元测试",
			"进度：0/3 tasks done",
		]);
	});

	it("done 第 2 条 → list 显示第 2 条 ✅，进度 1/3", () => {
		const h = createHarness();
		handleAdd("创建数据库 schema", h.pi, h.ctx);
		handleAdd("实现 REST API", h.pi, h.ctx);
		handleAdd("编写单元测试", h.pi, h.ctx);

		handleDone("2", h.pi, h.ctx);
		handleList(h.ctx);
		const lines = h.last().split("\n").filter(Boolean);
		expect(lines).toContain("[2] ✅ 实现 REST API");
		expect(lines[lines.length - 1]).toBe("进度：1/3 tasks done");
	});

	it("done 不存在的编号 → 提示 Task #999 不存在，且不写入会话", () => {
		const h = createHarness();
		handleAdd("创建数据库 schema", h.pi, h.ctx);
		const before = h.entries.length;

		handleDone("999", h.pi, h.ctx);
		expect(h.last()).toBe("Task #999 不存在");
		expect(h.entries).toHaveLength(before);
	});

	it("add 不带描述 → 提示用法，不创建任务", () => {
		const h = createHarness();
		handleAdd("", h.pi, h.ctx);
		expect(h.last()).toContain("/todo add <任务描述>");
		expect(h.entries).toHaveLength(0);
	});

	it("remove 第 1 条 → 剩余 2 条重新编号为 1、2（连续）", () => {
		const h = createHarness();
		handleAdd("创建数据库 schema", h.pi, h.ctx);
		handleAdd("实现 REST API", h.pi, h.ctx);
		handleAdd("编写单元测试", h.pi, h.ctx);

		handleRemove("1", h.pi, h.ctx);
		handleList(h.ctx);
		const lines = h.last().split("\n").filter(Boolean);
		expect(lines).toEqual(["[1] ⬜ 实现 REST API", "[2] ⬜ 编写单元测试", "进度：0/2 tasks done"]);
	});

	it("remove 不存在的编号 → 提示 Task #42 不存在", () => {
		const h = createHarness();
		handleRemove("42", h.pi, h.ctx);
		expect(h.last()).toBe("Task #42 不存在");
	});

	it("空会话 list → 提示暂无任务", () => {
		const h = createHarness();
		handleList(h.ctx);
		expect(h.last()).toBe("暂无任务，使用 /todo add 添加");
	});

	it("每次修改都追加一条 todo-list 快照到会话（与会话重启恢复一致）", () => {
		const h = createHarness();
		handleAdd("创建数据库 schema", h.pi, h.ctx);
		handleDone("1", h.pi, h.ctx);

		expect(h.entries).toHaveLength(2);
		expect(h.entries.every((entry) => entry.customType === "todo-list")).toBe(true);

		// 模拟重启：新命令只依赖会话条目，重新加载后状态仍在
		const restored = createHarness();
		restored.entries.push(...h.entries);
		handleList(restored.ctx);
		expect(restored.last()).toContain("[1] ✅ 创建数据库 schema");
	});
});
