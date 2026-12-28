const assert = require("node:assert/strict");
const plan = require("./web/plan.js");
assert.deepEqual([0, 1, 2, 4, 8, 16].map(plan.beesForEggs), [0, 6, 11, 20, 38, 73]);
const { bees, warnings } = JSON.parse(
  require("node:fs").readFileSync(0, "utf8"),
);
assert.deepEqual(warnings, []);
assert(Object.keys(bees).length > 0, "没有解析到蜜蜂");
for (const k of Object.keys(bees)) {
  assert.equal(typeof bees[k].selfBreed, "boolean", k);
  const nests = bees[k].routes.filter((r) => r.kind === "诱集");
  for (const [i, nest] of nests.entries()) {
    assert(Number.isInteger(nest.competition) && nest.competition >= 0, k);
    if (i) assert(nest.competition >= nests[i - 1].competition, k);
  }
  const result = plan(bees, k, 3);
  assert.equal(result.steps.at(-1), k);
  for (const v of Object.values(result.materials))
    assert(Number.isFinite(v) && v >= 0);
  for (const row of Object.values(result.rows)) {
    assert.notEqual(row.r.id, "无可展开配方", k);
    for (const { k: child } of row.children)
      assert(result.rows[child].step < row.step);
  }
  const usesEgg = bees[k].selfBreed && Object.values(bees).some((b) => b.routes.some((r) =>
    r.deps.some(([id, , role]) => id === k && ["蜂蛋", "制蛋"].includes(role))));
  assert.equal(result.rows[k].requested, usesEgg ? 3 : 0);

  const order = (options = {}, stock = {}) =>
    plan(bees, k, 3, stock, {}, options);
  const auto = order();
  if (usesEgg) {
    assert.equal(order({ eggStock: { [k]: 3 } }).steps.length, 0);
    assert.equal(order({ eggStock: { [k]: 1 } }).rows[k].missing, 2);
  } else {
    assert.equal(plan(bees, k, 1).rows[k].total, 1);
    assert.equal(plan(bees, k, 1, { [k]: 1 }).steps.length, 0);
    assert.equal(auto.rows[k].total, 3);
    assert.equal(order({ eggStock: { [k]: 1 } }).rows[k].hatch, 1);
  }
  assert.equal(new Set(auto.setup).size, auto.setup.length);
  for (const [id, n] of Object.entries(auto.eggs)) {
    const row = auto.rows[id];
    assert.equal(row.requested, n);
    assert.equal(row.line, bees[id].selfBreed);
    if (row.line) assert.equal(row.total, 2);
    else if (row.direct) assert.equal(row.direct, n);
    else assert.equal(row.convert, plan.beesForEggs(n));
    assert.equal(row.geneBees, row.direct ? 0 : plan.beesForEggs(n));
  }
  for (const id of auto.steps) {
    const row = auto.rows[id];
    for (const child of row.children)
      assert(auto.rows[child.k].step < row.step, id);
  }
  if (bees[k].selfBreed && usesEgg) {
    const pair = order({ eggStock: { [k]: 1 } }, { [k]: 2 });
    assert.equal(pair.rows[k].missing, 2);
    assert.equal(pair.rows[k].pending, true);
    assert.deepEqual(pair.materials, {});
    const ready = order({ lines: { [k]: true } });
    assert.deepEqual(ready.steps, [k]);
    assert.equal(ready.rows[k].missing, 3);
    assert.deepEqual(ready.materials, {});
  }
}
console.log(`通过 ${Object.keys(bees).length} 种蜜蜂的成品蛋、活蜂和库存检查`);
