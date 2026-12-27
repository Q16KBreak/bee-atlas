const assert = require("node:assert/strict");
const plan = require("./web/plan.js");
const { bees, warnings } = JSON.parse(
  require("node:fs").readFileSync(0, "utf8"),
);
const prefix = "productivebees:";
const run = (key, n = 1, stock = {}) => plan(bees, prefix + key, n, stock);
assert.deepEqual(warnings, []);
assert(Object.keys(bees).length > 0, "没有解析到蜜蜂");
for (const k of Object.keys(bees)) {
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
if (!process.argv.includes("--tiangong-2.2")) process.exit(0);
assert(!bees[prefix + "myriadcreations"]);
const steel = run("energized_steel", 2);
assert.equal(steel.rows[prefix + "iron"].total, 16);
assert.equal(steel.eggs[prefix + "gold"], 2);
assert.equal(steel.rows[prefix + "crystalline"].total, 1);
assert.equal(steel.materials["花（任选）"], 48);
assert.equal(steel.materials["充能钢块"], 4);
assert.equal(steel.materials["能量 FE"], 200000);
const half = run("energized_steel", 2, { [prefix + "iron"]: 8 });
assert.equal(half.rows[prefix + "iron"].left, 8);
assert.equal(half.materials["花（任选）"], 32);
const nether = run("netherite", 4, { [prefix + "diamond"]: 4 });
assert.deepEqual(nether.steps, [prefix + "netherite"]);
assert.deepEqual(nether.materials, { 下界合金块: 4 });
assert.equal(run("gold").rows[prefix + "gold"].r.kind, "繁殖");
assert.equal(run("brown_shroom").steps.length, 2);
assert(bees[prefix + "diamond"].products.some(([x]) => x === "钻石"));
assert.equal(run("skeletal").rows[prefix + "skeletal"].r.kind, "特殊");
console.log(
  "通过：",
  Object.keys(bees).length,
  "种蜜蜂的路径、库存、蛋换算和资源汇总",
);
