// Resolve dependency choices first, then combine all requests before expanding a bee.
function plan(book, root, quantity, stock = {}, choices = {}) {
  const graph = {},
    path = new Set(),
    order = [],
    needs = {},
    materials = {},
    gear = new Set(),
    eggs = {};
  const retained = (role) => role === "亲本" || role === "协作";
  function visit(id) {
    if (path.has(id)) return false;
    if (graph[id]) return true;
    path.add(id);
    const source = book[id];
    const routes = source.routes.slice();
    // Reciprocal mushroom conversions need one wild founder, not a chain
    // of detours through other colours before reaching the same wild nest.
    const founder =
      path.size > 1 &&
      routes.some(
        (r) => r.kind === "喂养转换" && r.deps.some(([k]) => path.has(k)),
      );
    const priority = (r) =>
      r.id === choices[id]
        ? -10
        : founder &&
            r.kind === "特殊" &&
            !r.deps.length &&
            !routes.some((x) => x.deps.some(([k]) => stock[k] && !path.has(k)))
          ? -1
          : [
              "繁殖",
              "喂养转换",
              "蜂蛋",
              "诱集",
              "钓鱼",
              "交易",
              "特殊",
            ].indexOf(r.kind);
    const rank = (r) =>
      r.deps.reduce(
        (sum, [k]) =>
          sum +
          (stock[k] ? 0 : book[k].routes.some((x) => !x.deps.length) ? 1 : 2),
        0,
      );
    routes.sort((a, b) => priority(a) - priority(b) || rank(a) - rank(b));
    const r = routes.find((r) => r.deps.every(([k]) => visit(k)));
    path.delete(id);
    if (!r && routes.length && id !== root) return false;
    graph[id] = r || {
      id: "无可展开配方",
      kind: "特殊",
      deps: [],
      notes: ["无可用的非循环路径，请核对 JEI 或补录库存。"],
      items: {},
      gear: [],
    };
    order.push(id);
    return true;
  }
  visit(root);
  const need = (k) => (needs[k] ??= { consume: 0, keep: 0 });
  need(root).keep = quantity;
  const rows = {};
  for (const id of order.slice().reverse()) {
    if (!needs[id]) continue;
    const { consume, keep } = needs[id],
      total = consume + keep,
      have = stock[id] || 0,
      left = Math.max(0, total - have);
    const r = graph[id],
      times = Math.ceil(left / (r.yield || 1));
    const row = (rows[id] = {
      id,
      total,
      have,
      left,
      r,
      times,
      keep,
      consume,
      children: [],
      items: {},
    });
    if (!left) continue;
    for (const [k, n, role] of r.deps) {
      let count = retained(role) ? n : n * times;
      if (retained(role)) need(k).keep = Math.max(need(k).keep, count);
      else need(k).consume += count;
      if (role === "制蛋") eggs[k] = (eggs[k] || 0) + count / 4;
      row.children.push({ k, count, role });
    }
    for (const [k, n] of Object.entries(r.items)) {
      row.items[k] = n * times;
      materials[k] = (materials[k] || 0) + n * times;
    }
    r.gear.forEach((g) => gear.add(g));
  }
  const steps = order.filter((k) => rows[k]?.left);
  steps.forEach((k, i) => (rows[k].step = i + 1));
  return { rows, steps, materials, gear: [...gear], eggs };
}
if (typeof module !== "undefined") module.exports = plan;
