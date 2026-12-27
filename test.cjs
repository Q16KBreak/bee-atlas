const assert = require("node:assert/strict");
const plan = require("./web/plan.js");
const { bees, warnings } = JSON.parse(
  require("node:fs").readFileSync(0, "utf8"),
);
assert.deepEqual(warnings, []);
assert(Object.keys(bees).length > 0, "没有解析到蜜蜂");
for (const k of Object.keys(bees)) {
  assert.equal(typeof bees[k].selfBreed, "boolean", k);
  const result = plan(bees, k, 3);
  assert.equal(result.steps.at(-1), k);
  for (const v of Object.values(result.materials))
    assert(Number.isFinite(v) && v >= 0);
  for (const row of Object.values(result.rows)) {
    assert.notEqual(row.r.id, "无可展开配方", k);
    for (const { k: child } of row.children)
      assert(result.rows[child].step < row.step);
  }
  assert.equal(plan(bees, k, 3, { [k]: 3 }).steps.length, 0);
}
console.log(
  `通过 ${Object.keys(bees).length} 种蜜蜂的路径、库存及资源数值检查`,
);
