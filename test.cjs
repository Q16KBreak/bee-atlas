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

  const order = (options = {}, stock = {}) =>
    plan(bees, k, 3, stock, {}, { goal: "eggs", ...options });
  const auto = order();
  assert.equal(auto.rows[k].requested, 3);
  assert.equal(order({ eggStock: { [k]: 3 } }).steps.length, 0);
  assert.equal(order({ eggStock: { [k]: 1 } }).rows[k].missing, 2);
  assert.equal(new Set(auto.setup).size, auto.setup.length);
  for (const [id, n] of Object.entries(auto.eggs)) {
    const row = auto.rows[id];
    assert.equal(row.requested, n);
    assert.equal(row.line, bees[id].selfBreed);
    if (row.line) assert.equal(row.total, 2);
    else assert.equal(row.direct + row.convert / 4, n);
  }
  for (const id of auto.steps) {
    const row = auto.rows[id];
    for (const child of row.children)
      assert(auto.rows[child.k].step < row.step, id);
  }
  if (bees[k].selfBreed) {
    const setup = order({ goal: "line" });
    assert.equal(setup.rows[k].total, 2);
    assert.equal(
      order({ goal: "line", eggStock: { [k]: 1 } }, { [k]: 1 }).rows[k].left,
      0,
    );
    assert.deepEqual(order({ goal: "line" }, { [k]: 2 }).setup, [k]);
    const ready = order({ lines: { [k]: true } });
    assert.deepEqual(ready.steps, []);
    assert.equal(ready.rows[k].missing, 3);
    assert.deepEqual(ready.materials, {});
  }
}
console.log(
  `通过 ${Object.keys(bees).length} 种蜜蜂的手工、成品蛋、建线和库存检查`,
);
