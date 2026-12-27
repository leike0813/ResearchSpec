import assert from "node:assert/strict";
import test from "node:test";
import { compareBlocks } from "../review-workspace/src/core/diff.js";
import type { ReviewBlock } from "../review-workspace/src/core/types.js";

function block(text: string, extra: Partial<ReviewBlock> = {}): ReviewBlock {
  return { id: "b", kind: "paragraph", text, runs: [], level: null, note: null, resource_id: null, source_path: null, ...extra };
}

void test("edition comparison preserves both reading orders and exact inline text", () => {
  const cases: [string[], string[], string][] = [
    [["300 m 估计值 0.24。"], ["300 m 估计值 0.17。"], "changed"],
    [["  alpha, β\n"], [" alpha， 新 β\n"], "changed"],
    [["a", "b", "c"], ["a", "c"], "removed"],
    [["a"], ["", "a"], "added"],
    [["a", "b"], ["b", "a"], "uncertain"],
    [["a", "a"], ["a"], "uncertain"],
    [["one two"], ["one", "two"], "uncertain"],
    [["one", "two"], ["one two"], "uncertain"],
    [[""], [""], "equal"],
  ];
  for (const [a, b, kind] of cases) {
    const left = a.map((text, i) => block(text, { id: "a" + String(i) }));
    const right = b.map((text, i) => block(text, { id: "b" + String(i) }));
    const groups = compareBlocks(left, right);
    assert.deepEqual(groups.flatMap(g => g.before), left);
    assert.deepEqual(groups.flatMap(g => g.after), right);
    assert.ok(groups.some(g => g.kind === kind));
    if (kind === "changed") {
      const parts = groups[0].segments;
      assert.ok(parts);
      assert.equal(parts.filter(p => p.kind !== "added").map(p => p.text).join(""), a[0]);
      assert.equal(parts.filter(p => p.kind !== "removed").map(p => p.text).join(""), b[0]);
    }
  }
});

void test("frozen objects and exhausted comparison budgets remain visible without false equality", () => {
  const pairs: ReviewBlock[][] = [
    ["old", "new"].map(resource_id => block("图", { kind: "image", resource_id })),
    ["", ""].map(text => block(text, { kind: "image" })),
    ["x", "y"].map(text => block(text, { kind: "formula" })),
    ["1", "2"].map(text => block(text, { kind: "table-cell", table: { id: 1, row: 0, column: 0, header: false, colspan: 2 } })),
    ["[1]", "[2]"].map(text => block("文献 " + text)),
    ["1", "2"].map(text => block("文".repeat(1000) + text)),
  ];
  for (const [before, after] of pairs) {
    const [group] = compareBlocks([before], [after]);
    assert.notEqual(group.kind, "equal");
    assert.ok(group.reason);
    assert.equal(group.segments, undefined);
  }
  const many = Array<ReviewBlock>(11000).fill(block("重复"));
  const [group] = compareBlocks(many, many);
  assert.equal(group.kind, "uncertain");
  assert.equal(group.before.length, many.length);
  assert.equal(group.after.length, many.length);
});
