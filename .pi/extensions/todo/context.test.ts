import { describe, expect, it } from "vitest";
import { buildTodoContextBlock, TODO_CONTEXT_HEADING } from "./context";
import type { TodoTask } from "./storage";

function task(id: number, description: string, status: "pending" | "done" = "pending"): TodoTask {
	return { id, description, status };
}

describe("todo context injection", () => {
	it("空任务清单返回 null，不注入空段落", () => {
		expect(buildTodoContextBlock([])).toBeNull();
	});

	it("两条待办任务 → 生成含标题与 [ ] 复选框的清单", () => {
		const block = buildTodoContextBlock([task(1, "实现用户登录"), task(2, "添加表单验证")]);
		expect(block).not.toBeNull();
		expect(block).toContain(TODO_CONTEXT_HEADING);
		expect(block).toContain("- [ ] 实现用户登录");
		expect(block).toContain("- [ ] 添加表单验证");
		expect(block).toContain("进度 0/2");
	});

	it("已完成项用 [x]，待办用 [ ]，进度汇总正确", () => {
		const block = buildTodoContextBlock([
			task(1, "创建数据库 schema", "done"),
			task(2, "实现 REST API", "pending"),
		]);
		expect(block).toContain("- [x] 创建数据库 schema");
		expect(block).toContain("- [ ] 实现 REST API");
		expect(block).toContain("进度 1/2");
	});

	it("全部完成时进度显示 N/N", () => {
		const block = buildTodoContextBlock([task(1, "a", "done"), task(2, "b", "done")]);
		expect(block).toContain("进度 2/2");
	});

	it("注入文本以标题开头，任务按顺序逐行排列", () => {
		const block = buildTodoContextBlock([task(1, "第一"), task(2, "第二")]);
		const lines = (block ?? "").split("\n");
		expect(lines[0]).toContain(TODO_CONTEXT_HEADING);
		expect(lines[1]).toBe("- [ ] 第一");
		expect(lines[2]).toBe("- [ ] 第二");
	});
});
