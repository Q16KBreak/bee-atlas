const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const fmt = (n) => n.toLocaleString("zh-CN"),
  pct = (n) => +(100 * n).toFixed(3) + "%";
const bee = (c = "#ffbe33", s = 38) =>
  `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 22 22" shape-rendering="crispEdges"><path fill="#a4cecf" d="M7 8V3h5v2h2V2h5v5h-3v2z"/><path fill="#f7ffff" d="M8 4h3v3H8zm7-1h3v3h-3z"/><path fill="#46392e" d="M1 5h2v2h2V5h2v3h10v1h2v2h2v2h-2v2h-2v2h-3v2h-2v-2H7v2H5v-2H3v-2H1z"/><path fill="${/^#[a-f0-9]{6}$/i.test(c) ? c : "#ffc447"}" d="M2 8h7v8H4v-2H2zm10 1h2v7h-2zm5 1h1v5h-1z"/><path fill="#fff" opacity=".35" d="M2 8h7v2H2zm10 1h2v2h-2z"/><path fill="#302c2b" d="M3 10h2v3H3zm4 0h2v3H7z"/><path fill="#ef8756" d="M3 13h2v1H3zm4 0h2v1H7z"/><path fill="#fff" d="M3 10h1v1H3zm4 0h1v1H7z"/></svg>`;
$("#logo").innerHTML = bee("#ffbe33", 42);
$("#art").innerHTML =
  `<svg viewBox="0 0 400 226" width="100%" height="100%" preserveAspectRatio="xMaxYMax meet"><defs><pattern id="honey" width="70" height="40" patternUnits="userSpaceOnUse"><path d="M12 0h23l12 20-12 20H12L0 20zM47 20h23" stroke="#e6b651" fill="none" stroke-width="2"/></pattern><g id="flower" shape-rendering="crispEdges"><path fill="#759650" d="M0 0h6v70H0zM-14 22H0v9h-14zm20 17h15v9H6z"/><path fill="#fffefa" d="M-14-5h34V6h-34zM-3-16H9v33H-3z"/><path fill="#eba32a" d="M-3-5H9V6H-3z"/></g></defs><path fill="url(#honey)" opacity=".32" d="M70 84 205 3h195v223H130z"/><circle cx="247" cy="113" r="85" fill="#ffda72"/><path d="M0 160q64-68 90-11t-33 6q-1-58 100-42" fill="none" stroke="#b68832" stroke-width="3" stroke-dasharray="5 7"/><svg x="147" y="15" width="181" height="181">${bee("#ffbb2b", 181)}</svg><path fill="#abc47a" d="M35 226v-14h43v-14h56v12h92v-19h45v-12h64v-14h65v61z"/><use href="#flower" x="116" y="181"/><use href="#flower" x="310" y="164"/><use href="#flower" x="368" y="143"/><path fill="#799955" d="M178 226v-9h63v-9h77v-13h82v31z"/></svg>`;
let book,
  root,
  qty,
  report,
  tab = "tree",
  hits = [],
  focus = -1,
  timer;
const key = "bee-atlas-v1";
let state = {
  stock: {},
  eggStock: {},
  lines: {},
  past: [],
  choice: {},
};
try {
  Object.assign(state, JSON.parse(localStorage.getItem(key)) || {});
} catch {}
delete state.goal;
for (const entry of state.past) delete entry.goal;
const undo = [],
  redo = [];
function snapshot() {
  const { stock, eggStock, lines, choice } = state;
  return structuredClone({ stock, eggStock, lines, choice });
}
function remember() {
  undo.push(snapshot());
  if (undo.length > 100) undo.shift();
  redo.length = 0;
}
function historyButtons() {
  return (
    '<div class="edits"><button data-edit="undo" ' +
    (undo.length ? "" : "disabled") +
    '>↶ 撤销</button><button data-edit="redo" ' +
    (redo.length ? "" : "disabled") +
    ">↷ 重做</button></div>"
  );
}
function restore(back) {
  const from = back ? undo : redo;
  if (!from.length) return;
  (back ? redo : undo).push(snapshot());
  Object.assign(state, from.pop());
  save();
  render(true);
  if (dialog.open && dialog.dataset.mode === "store") syncStoreChecks();
}
document.addEventListener("keydown", (e) => {
  if (
    !(e.ctrlKey || e.metaKey) ||
    e.altKey ||
    e.isComposing ||
    e.target.matches("input:not([type=checkbox]),textarea,[contenteditable]")
  )
    return;
  const key = e.key.toLowerCase();
  if (key === "z" || key === "y") {
    e.preventDefault();
    restore(key === "z" && !e.shiftKey);
  }
});
function toast(t) {
  $("#toast").textContent = t;
  $("#toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").hidden = true), 2600);
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    toast("浏览器不允许保存，请检查隐私设置。");
  }
}
const name = (k) => esc(book[k].name),
  icon = (k, s) => bee(book[k].color, s),
  num = (n, limit = 999999999) =>
    Math.min(limit, Math.max(0, Math.floor(+n || 0)));
const common = /蜜蜡|花粉堆/;
function goods(k) {
  return book[k].products
    .slice()
    .sort((a, b) => +common.test(a[0]) - +common.test(b[0]));
}
function closeMatches() {
  $("#matches").hidden = true;
  $("#q").setAttribute("aria-expanded", "false");
  $("#q").removeAttribute("aria-activedescendant");
  focus = -1;
}
function search() {
  const q = $("#q").value.trim().toLowerCase();
  focus = -1;
  const rank = (s) => {
    s = s.toLowerCase();
    return !q ? 1 : s === q ? 0 : s.startsWith(q) ? 1 : s.includes(q) ? 2 : 10;
  };
  hits = Object.keys(book)
    .map((k) => {
      let b = book[k],
        p = goods(k).sort((a, b) => rank(a[0]) - rank(b[0]));
      let score = Math.min(
        rank(b.name),
        rank(b.name.replace(/蜜蜂$/, "")),
        ...(b.aliases || []).map(rank),
        rank(k),
        ...p.map((v) => rank(v[0])),
      );
      return { k, score, p: p[0]?.[0] || "基础蜂 / 功能蜂" };
    })
    .filter((v) => v.score < 10)
    .sort(
      (a, b) =>
        a.score - b.score || book[a.k].name.length - book[b.k].name.length,
    );
  if (!hits.length && q.length > 1 && /[锭粒粉块矿]$/.test(q)) {
    const base = q.slice(0, -1);
    hits = Object.keys(book)
      .filter(
        (k) =>
          book[k].name.toLowerCase().replace(/蜜蜂$/, "") === base ||
          goods(k).some(([n]) =>
            n
              .split(" / ")
              .some(
                (x) =>
                  x.replace(/^粗/, "").replace(/[锭粒粉块矿]$/, "") === base,
              ),
          ),
      )
      .map((k) => ({ k, p: "相关产物：" + (goods(k)[0]?.[0] || "见详情") }));
  }
  const menu = $("#matches");
  $("#q").setAttribute("aria-expanded", "true");
  $("#q").removeAttribute("aria-activedescendant");
  menu.hidden = false;
  menu.innerHTML =
    hits
      .map(
        ({ k, p }, i) =>
          `<button type="button" id="match-${i}" role="option" aria-selected="false" tabindex="-1" data-go="${esc(k)}">${icon(k, 32)}<strong>${name(k)}</strong><span>${esc(p)}</span></button>`,
      )
      .join("") ||
    '<p role="option" aria-disabled="true">没有找到匹配项。试试简短名称，例如「铁」「末影」。</p>';
}
const expandedBees = new Set();
function go(k, n = 1) {
  if (!book[k]) return;

  expandedBees.clear();
  root = k;
  qty = Math.max(1, num(n, 9999));
  state.past = [{ k, n: qty }, ...state.past.filter((a) => a.k !== k)].slice(
    0,
    200,
  );

  save();
  $("#panel").close();
  $("#q").value = "";
  closeMatches();
  render();
}
function setStock(k, v, store = state.stock) {
  v = num(v);
  if ((store[k] || 0) === v) return;
  remember();
  if (v) store[k] = v;
  else delete store[k];
  save();
  render(true);
}
const kind = (r) =>
  `<em class="k${["繁殖", "喂养转换", "蜂蛋"].indexOf(r.kind) + 1}">${esc(r.kind)}</em>`;
const list = (items) =>
  Object.entries(items)
    .map(
      ([k, n]) =>
        `<div class="line"><span>${esc(k)}</span><b>× ${fmt(n)}</b></div>`,
    )
    .join("");
function inventory(k, inStore = false) {
  const input = (field, store, unit) =>
    `<label>${unit} <input type="number" min="0" max="999999999" aria-label="${name(k)}${unit}库存" data-${field}="${esc(k)}" value="${store[k] || 0}"></label>`;
  const line = book[k].selfBreed
    ? `<select aria-label="${name(k)}产线状态" data-line="${esc(k)}"><option value="0">未建产线</option><option value="1" ${state.lines[k] ? "selected" : ""}>产线已建</option></select>`
    : "<small>无种内繁殖</small>";
  return `<div class="inventory">${input("stock", state.stock, "活蜂")}${input("egg", state.eggStock, "蜂蛋")}${inStore ? line : ""}</div>`;
}
function ownership(k, total) {
  const have = state.stock[k] || 0;
  const need = total || 1;
  return {
    mark: `<label class="owned"><input type="checkbox" aria-label="拥有${name(k)}活蜂" data-done="${esc(k)}" data-total="${need}" ${have >= need ? "checked" : have ? "data-partial" : ""}>拥有</label>`,
    count: `<label class="stock-count">活蜂 <input type="number" inputmode="numeric" min="0" max="999999999" data-stock="${esc(k)}" aria-label="${name(k)}已有活蜂" value="${have}">${total ? " / " + fmt(total) : ""} 只</label>`,
  };
}
function eggEstimate({geneBees}) {
  return geneBees ? `~${fmt(geneBees)}只蜜蜂` : "";
}
function eggCount(k, n) {
  const note = eggEstimate(report.rows[k]);
  const tip = `95百分位期望：用 ${fmt(report.rows[k].geneBees)} 只成年蜂，至少有 95% 的把握凑足剩余 ${fmt(report.rows[k].missing)} 个蛋的类型基因。${report.rows[k].line ? "使用后代制蛋，不含种蜂。" : ""}`;
  return `<div class="egg-quantity"><span class="stock-count egg-count">蜂蛋 <input type="number" inputmode="numeric" min="0" max="999999999" data-egg="${esc(k)}" aria-label="${name(k)}已有蜂蛋" value="${state.eggStock[k] || 0}"> / <button data-fill="${esc(k)}" data-total="${n}" aria-label="补齐${name(k)}蛋至 ${n} 个" title="点击补齐，不减少库存">${fmt(n)}</button></span>${note ? `<small title="${tip}">${note}</small>` : ""}</div>`;
}
function automationSummary() {
  const { rows, eggs, setup } = report;
  const orders = Object.entries(eggs)
    .map(([k, n]) => {
      const a = rows[k];
      const source = !a.missing
        ? "库存足够"
        : a.ready
          ? "产线取蛋"
          : a.line
            ? "建线后取蛋"
            : a.direct
              ? "直接合成"
              : "消耗活蜂制蛋";
      const { mark } = ownership(k, a.total);
      const count = eggCount(k, n);
      return `<div class="line">${mark}<span>${name(k)}蛋<small>${source}${a.missing ? " · " + fmt(a.missing) + " 个" : ""}</small></span>${count}</div>`;
    })
    .join("");
  const tasks = setup
    .map((k) => {
      const { mark, count } = ownership(k, 2);
      const a = rows[k];
      return `<div class="line">${mark}<span>${name(k)}<small>${a.left ? "补种蜂 " + a.left + " 只" : a.hatch ? "孵化库存蛋 × " + a.hatch : "种蜂已齐"}</small></span>${count}</div>`;
    })
    .join("");
  return `<div class="production">${orders ? "<h4>所需成品蛋 · 配方输入</h4>" + orders : ""}${tasks ? "<h4>待补种蜂 · " + setup.length + "</h4>" + tasks : ""}</div>`;
}
function action(row) {
  if (row.ready)
    return row.missing ? `产线取蛋 × ${fmt(row.missing)}` : "产线已就绪";
  const parts = [];
  if (row.hatch) parts.push(`孵化库存蛋 × ${fmt(row.hatch)}`);
  if (row.left)
    parts.push(`${row.line ? "补种蜂" : "补活蜂"} ${fmt(row.left)} 只`);
  if (row.line && row.left) parts.push("留种扩群");
  if (row.missing)
    parts.push(
      `${row.line ? "取蛋" : row.direct ? "直接获取" : "消耗活蜂制蛋"} × ${fmt(row.missing)}`,
    );
  return parts.join(" · ") || "库存足够";
}
const donors = [
  [
    "产量",
    "很高",
    "productivity.very_high",
    "kamikaz",
    "戴蜂巢头盔受击，及时捕捉。",
  ],
  ["耐力", "强", "endurance.strong", "draconic"],
  ["天气", "任何", "weather_tolerance.any", "water"],
  ["性格", "友好", "temper.passive", "slimy"],
  [
    "行为",
    "昼夜双行",
    "behavior.nocturnal",
    "zombie",
    "暗处蜂箱等夜行蜂入住，白天拴在室外训练。",
  ],
];
function traitGuide() {
  const rows = donors
    .map(([label, goal, trait, target, tip]) => {
      const k = "productivebees:" + target,
        b = book[k];
      if (!b?.traits?.includes(trait) || !b.routes.length) return "";
      const route = b.routes[0],
        probability = route.chance;
      const summary =
        tip ||
        [
          route.kind,
          ...route.gear,
          ...Object.keys(route.items),
          ...route.notes,
        ].join(" · ");
      return `<button class="donor" data-go="${k}" ${root === k ? 'aria-current="true"' : ""}>
      ${icon(k, 31)}<span><span class="trait">${label} · ${goal}</span> <strong>${name(k)}</strong>
      <small>${esc(summary)}${probability > 0 && probability < 1 ? " " + pct(probability) : ""}</small></span><span>›</span></button>`;
    })
    .join("");
  if (!rows) return;
  const card = document.createElement("details");
  card.className = "card genetics";
  const mobile = matchMedia("(max-width:850px)").matches;
  card.open = state.traitsOpen ?? !mobile;
  const alternatives = [
    ["obsidian", "endurance.strong", "取强耐力"],
    ["skeletal", "behavior.nocturnal", "训练昼夜双行"],
  ]
    .map(([id, trait, use]) => {
      const k = "productivebees:" + id;
      return book[k]?.traits?.includes(trait)
        ? `可用<button data-go="${k}">${name(k)}</button>${use}。`
        : "";
    })
    .join("");
  card.innerHTML = `<summary>满属性速查 <small>点蜂名看路线</small></summary>${rows}<p class="hint">${alternatives}</p>`;
  card.ontoggle = () => {
    if (card.isConnected) {
      state.traitsOpen = card.open;
      save();
    }
  };
  if (mobile) $(".grid").before(card);
  else $("aside section").after(card);
}
// Reference rows show per-recipe amounts, never a new inventory request.
function reference(k, summary) {
  const routes = book[k].routes;
  if (!routes.length) return `<div class="ref">${summary}</div>`;
  const methods = routes.map((r) => {
    const parts = [
      ...r.deps.map(([id, n, role]) => `${name(id)} · ${esc(role)} × ${fmt(n)}`),
      ...r.gear.map(esc),
      ...Object.entries(r.items).map(([s, n]) => `${esc(s)} × ${fmt(n)}`),
      ...r.notes.map(esc),
      r.chance != null && r.chance < 1 ? `成功率 ${pct(r.chance)}` : "",
      r.yield > 1 ? `产出 × ${fmt(r.yield)}` : "",
    ].filter(Boolean);
    return `<div class="ref-method">${kind(r)} ${parts.join(" · ")}</div>`;
  }).join("");
  return `<details class="ref"><summary><span>${summary}</span><span class="ref-toggle">获取方法</span></summary>${methods}</details>`;
}

// Keep preview branches independent from the active plan and its shared nodes.
function ancestry(k, graph, seen = new Set([k])) {
  return graph[k].deps.map(([id, amount, role]) => {
    if (seen.has(id)) return reference(id, `↳ ${name(id)} · ${esc(role)}`);
    seen.add(id);
    const route = graph[id];
    const children = route ? ancestry(id, graph, seen) : "";
    return `<div class="node ancestor"><div class="nodeTop">${icon(id,35)}<strong>${name(id)}</strong>${route ? kind(route) : ""}<span class="muted">${esc(role)} × ${fmt(amount)}</span></div></div>${children ? `<div class="branch">${children}</div>` : ""}`;
  }).join("");
}
function animateBranches(previous) {
  for (const node of document.querySelectorAll(".tree [data-node]")) {
    const old = previous.get(node.dataset.node);
    if (!old) continue;
    const collapsed = (el) => el.classList.contains("done") && !el.querySelector('[data-ancestry][aria-expanded="true"]');
    if (collapsed(old) === collapsed(node)) continue;
    const closing = collapsed(node);
    const branch = (closing ? old : node).nextElementSibling;
    const timing = { duration: 300, easing: "ease-in-out" };
    node.animate([{ opacity: 0.55 }, { opacity: 1 }], timing);
    if (!branch?.classList.contains("branch")) continue;
    if (closing) {
      branch.inert = true;
      branch.setAttribute("aria-hidden", "true");
      for (const el of branch.querySelectorAll("*")) {
        for (const key of Object.keys(el.dataset)) delete el.dataset[key];
      }
      node.after(branch);
    }
    const full = {
      height: branch.offsetHeight + "px",
      opacity: 1,
      overflow: "hidden",
    };
    const empty = { height: "0px", opacity: 0, overflow: "hidden" };
    const animation = branch.animate(
      closing ? [full, empty] : [empty, full],
      timing,
    );
    if (closing) animation.onfinish = () => branch.remove();
  }
}
function render(animate = false) {
  const previous =
    animate && !matchMedia("(prefers-reduced-motion: reduce)").matches
      ? new Map(
          [...document.querySelectorAll(".tree [data-node]")].map((node) => [
            node.dataset.node,
            node,
          ]),
        )
      : null;
  const focused = document.activeElement;
  const target = $("#view").contains(focused) ? focused : null;
  report = plan(book, root, qty, state.stock, state.choice, state);
  const { rows, steps, materials, gear, eggs } = report;
  $("#stored").textContent = new Set([
    ...Object.keys(state.stock),
    ...Object.keys(state.eggStock),
    ...Object.keys(state.lines),
  ]).size;
  for (const id of expandedBees) if (rows[id]?.pending) expandedBees.delete(id);
  let previewGraph;
  const seen = new Set();
  function row(k, edge = null) {
    const {
      r,
      total,
      left,
      have,
      times,
      items,
      children,
      step,
      keep,
      consume,
    } = rows[k];
    const id = esc(k),
      b = book[k],
      done = !rows[k].pending,
      dup = seen.has(k);
    const item = rows[k];
    const { mark, count } = ownership(k, total);
    const demand = item.requested ? eggCount(k, item.requested) : "";
    seen.add(k);
    const badge =
      tab === "tree" && b.selfBreed
        ? '<span class="self-breed" title="两只同种蜜蜂可繁殖出同种后代，路线用量不计扩群。">种内繁殖</span>'
        : "";
    if (dup)
      return reference(k, `↳ ${name(k)} ${badge} · ${esc(edge.role)} × ${fmt(edge.count)} · ${step ? "已合并至步骤 " + step : item.ready ? "产线已建" : "蜂库已有"}`);
    // Keep the source visible while eggs are outstanding, without charging
    // for parents or ingredients already covered by the live bees.
    const expandable = tab === "tree" && done && r.deps.length > 0;
    const opened = expandable && expandedBees.has(k);
    const toggle = expandable ? `<button class="ancestry-toggle" data-ancestry="${id}" aria-expanded="${opened}" aria-label="${opened ? "收起" : "展开"}${name(k)}的族谱">${opened ? "▾ 收起族谱" : "▸ 展开族谱"}</button>` : "";
    const upstream = opened
      ? ancestry(k, previewGraph ??= plan(book, root, qty, {}, {...state.choice, ...Object.fromEntries(Object.entries(rows).map(([id,row]) => [id,row.r.id]))}).graph)
      : tab !== "tree" || done
        ? ""
        : children.length
          ? children.map((e) => row(e.k, e)).join("")
          : item.missing && !times && !item.ready
            ? r.deps
                .map(
                  ([key]) =>
                    reference(key, `${name(key)} · 无需再备，待收蛋`),
                )
                .join("")
            : "";
    const dep = children
      .map(
        ({ role, count, k }) =>
          `${name(k)}${role === "蜂蛋" ? "蛋 × " + fmt(count) : " × " + fmt(count) + " · " + role}`,
      )
      .join(" ＋ ");
    const info = [
      dep,
      ...r.gear.map(esc),
      ...Object.entries(items).map(([s, n]) => esc(s) + " × " + fmt(n)),
      ...r.notes.map(esc),
      r.chance != null && r.chance < 1 ? "成功率 " + pct(r.chance) : "",
    ].filter(Boolean);
    const feeds =
      r.kind === "繁殖"
        ? "<p>每次喂食：" +
          r.deps
            .map(
              ([id]) =>
                name(id) + " → " + esc(book[id].food) + " × " + book[id].feed,
            )
            .join("；") +
          "</p>"
        : "";
    const matrix = r.grid
      ? "<table><caption>工作台 · 每次合成</caption>" +
        r.grid
          .map(
            (line) =>
              "<tr>" +
              line.map((x) => "<td>" + esc(x) + "</td>").join("") +
              "</tr>",
          )
          .join("") +
        "</table>"
      : "";
    const alt =
      b.routes.length > 1
        ? `<select data-opt="${id}" aria-label="切换${name(k)}配方">${b.routes.map((x, i) => `<option value="${esc(x.id)}" ${x.id === r.id ? "selected" : ""}>${i + 1} · ${esc(x.kind)} ${x.gear.map(esc).join(" / ") || x.deps.map((d) => name(d[0])).join(" + ")}${x.competitionLabel ? " · " + esc(x.competitionLabel) : ""}</option>`).join("")}</select>`
        : "";
    return `<div data-node="${id}" class="node ${done ? "done" : ""}"><div class="nodeTop">${mark}${icon(k, 35)}<strong>${name(k)}</strong>${done ? (item.ready ? "" : '<em class="k1">已完成</em>') : times ? kind(r) : ""}${badge}${toggle}<div class="spacer"></div>${count}${demand}</div>${done ? "" : `<div class="job-action">${action(item)}</div>`}
  ${done ? "" : `<div class="info"><div class="meta">步骤 ${step} · ${!times ? "无需新配方" : r.kind === "特殊" ? "特殊获取" : fmt(times) + " 次"}${have && total ? " · 已有 " + fmt(have) + " / " + fmt(total) : ""}${consume && keep ? " · 另留种 " + keep + " 只" : ""}${item.line ? " · 留种 2 只" : ""}</div>${times ? info.join("　·　") + alt : ""}</div>`}
  <details><summary>${done ? "调整数量" : "库存与配方详情"}</summary>${inventory(k)}${feeds}${matrix}<p>${esc(b.hint)} ${b.flower ? "采蜜条件：" + esc(b.flower) : ""}</p><code>${esc(r.id)}</code></details></div>${upstream ? `<div class="branch">${upstream}</div>` : ""}`;
  }
  const title = book[root];
  const products = goods(root);
  const unit = report.breedingTargets.has(root) ? "蛋" : "活蜂";
  const quantity = `<div class="quantity">目标${unit}数 <div><button data-adjust="-1" aria-label="减少">−</button><input aria-label="目标${unit}数量" type="number" id="qty" value="${qty}" min="1" max="9999"><button data-adjust="1" aria-label="增加">＋</button></div></div>`;
  $("#view").innerHTML =
    `<div class="target"><div class="avatar">${icon(root, 54)}</div><div><h2>${name(root)}</h2><div class="muted">${esc(products[0]?.[0] || "基础蜂 / 功能蜂")} · ${esc(root)}</div></div><div class="spacer"></div>${quantity}</div><div class="modes">${historyButtons()}</div>
 <div class="grid"><section class="card"><div class="bar"><div class="tabs"><button class="${tab === "tree" ? "on" : ""}" data-tab="tree">族谱树</button><button class="${tab === "steps" ? "on" : ""}" data-tab="steps">从头制作</button></div><span class="muted">${steps.length} 步待完成</span></div><p class="hint">「拥有」只记活蜂。点蜂蛋分母补齐，完成后自动收起。</p><div class="tree">${tab === "tree" || !steps.length ? row(root) : steps.map((k) => row(k)).join("")}</div></section>
 <aside><section class="card"><div class="bar"><h3>待备资源</h3><button id="copy">复制清单</button></div>${automationSummary()}${steps.length ? "" : report.rows[root].ready && report.rows[root].missing ? "<p>产线已就绪，按需取蛋。</p>" : "<p>目标已完成。</p>"}${Object.keys(materials).length ? "<h4>消耗材料</h4>" : ""}${list(materials)}${gear.length ? '<h4>需准备 · 可复用</h4><div class="chips">' + gear.map((v) => "<span>" + esc(v) + "</span>").join("") + "</div>" : ""}<p class="hint">只按成功次数统计，不含失败损耗。斜线分隔的同类材料任选其一。</p></section>
 <section class="card"><h3>采蜜与产物</h3><p>${title.flower ? "采蜜条件：" + esc(title.flower) : "未指定采蜜方块，请参考游戏内说明。"}</p>${products.map(([x, m, n, p]) => `<div class="line"><span>${esc(x)}${n !== 1 ? " × " + fmt(n) : ""}</span><small>${esc(m)} · ${pct(p)}</small></div>`).join("")}<p class="hint">${esc(title.hint)}</p></section><button id="rules">查看计算规则与限制 →</button></aside></div>`;
  for (const box of document.querySelectorAll("#view [data-partial]"))
    box.indeterminate = true;
  traitGuide();
  {
    const jump = document.createElement("button");
    jump.id = "show-resources";
    jump.textContent = `查看待备资源 · ${Object.keys(eggs).length} 种配方用蛋 · ${report.setup.length} 种待补种蜂 ↓`;
    jump.onclick = () => $("#copy").focus();
    $(".modes").after(jump);
  }
  for (const button of document.querySelectorAll("[data-tab]"))
    button.setAttribute("aria-pressed", String(button.dataset.tab === tab));
  if (previous) animateBranches(previous);
  if (target) {
    const attr = [
      "data-edit",
      "data-line",
      "data-egg",
      "data-ancestry",
      "data-fill",
      "data-tab",

      "data-done",
      "data-adjust",
      "data-opt",
      "data-stock",
      "id",
    ].find((a) => target.hasAttribute(a));
    if (attr) {
      const scope = target.closest(".production")
        ? ".production"
        : target.closest("details")
          ? ".tree details"
          : ".tree .nodeTop";
      const next =
        $("#view").querySelector(
          `${scope} [${attr}="${CSS.escape(target.getAttribute(attr))}"]`,
        ) ||
        $("#view").querySelector(
          `[${attr}="${CSS.escape(target.getAttribute(attr))}"]`,
        );
      if (next?.closest("details") && target.closest("details"))
        next.closest("details").open = true;
      (next || $(".tabs .on")).focus({ preventScroll: true });
    }
  }
  if (title.training) {
    const tip = document.createElement("p");
    tip.className = "training";
    tip.textContent = "夜行性 → 昼夜双行性：" + title.training;
    $(".tree").before(tip);
  }
}
function syncStoreChecks() {
  for (const button of document.querySelectorAll("#drawer [data-edit]"))
    button.disabled = !(button.dataset.edit === "undo" ? undo : redo).length;
  for (const box of document.querySelectorAll("#stock-list [data-done]")) {
    const k = box.dataset.done;
    const total = report.rows[k]?.total || 1;
    const have = state.stock[k] || 0;
    box.dataset.total = total;
    box.checked = have >= total;
    box.indeterminate = have > 0 && have < total;
    const row = box.closest(".stock-row");
    row.querySelector("[data-stock]").value = have;
    row.querySelector("[data-egg]").value = state.eggStock[k] || 0;
    const line = row.querySelector("[data-line]");
    if (line) line.value = String(state.lines[k] || 0);
  }
}
function panel(mode) {
  const dialog = $("#panel"),
    drawer = $("#drawer");
  dialog.dataset.mode = mode;
  $("#title").textContent = {
    history: "查询历史",
    store: "我的蜂库",
    help: "计算规则与限制",
  }[mode];
  if (mode === "help")
    drawer.innerHTML =
      "<p>只有能种内繁殖且有配方消耗其蜂蛋的蜂种，才按蛋数规划。其他蜂种默认只需 1 只活蜂，不额外留种。点蜂蛋分母只补缺口，库存足够时保持原数。成品蛋优先直接合成，产线已建时直接取蛋；建线保留同种种蜂两只，不计后续扩群和产线运行耗材。</p><p>先扣成品蛋库存，剩余蛋可孵化补活蜂。配方输入蛋可由种内繁殖产线供应；不能种内繁殖时优先用直接蜂蛋配方，否则按同种蛋缺口合并估算：每只成年蜂提供 10%～37% 类型基因，索引器保留余量，按 95% 把握凑足每蛋 100% 纯度。产线用后代制蛋，不额外追溯种蜂。在我的蜂库设置产线已建不等于已有蛋，仍会列出取蛋数。</p><p>默认按异种繁殖 → 喂养转换 → 蜂蛋 → 特殊来源选择。可切换配方；循环依赖会尝试其他路径。</p><p>每次繁殖按两只亲本各喂一次，默认按花估算，有专用饲料时优先计入。亲本和协作蜂跨步骤复用并保留一只。喂养消耗原蜂。不额外计算制蛋设备和辅料。</p><p>勾选只填入活蜂需求，无活蜂需求时记一只。蜂库在此浏览器的不同查询间共享，不会自动扣除游戏中消耗的蜂，请手动校正。取消勾选只清空活蜂。</p><p>仅按成功次数计。巢、机器、采蜜条件单列，不含建造成本。诱集未指定诱饵时按蜜蜂小食估算。特殊机制、空岛可达性、动态脚本与未解析材料请核对 JEI。</p>";
  else if (mode === "store") {
    const saved = new Set([
      ...Object.keys(state.stock),
      ...Object.keys(state.eggStock),
      ...Object.keys(state.lines),
    ]);
    const keys = [
      ...new Set([...saved, ...Object.keys(report.rows), ...Object.keys(book)]),
    ].filter((k) => book[k]);
    drawer.innerHTML = `<p class="muted">勾选「拥有」补齐当前所需活蜂，无需求时记 1 只。取消只清空活蜂，不影响蜂蛋和产线。</p>
      ${historyButtons()}<input id="stock-search" type="search" aria-label="筛选蜂种" placeholder="查找蜂种或 ID">
      <div id="stock-list">${keys.map((k) => `<div class="stock-row" data-key="${esc(k)}"><div class="stock-title">${ownership(k, report.rows[k]?.total || 1).mark}<button class="entry" data-go="${esc(k)}">${icon(k, 24)}${name(k)}</button></div>${inventory(k, true)}</div>`).join("")}</div>
      <button id="clear">清空蜂库</button>`;
    syncStoreChecks();
    $("#stock-search").oninput = (e) => {
      const q = e.target.value.trim().toLowerCase();
      for (const el of document.querySelectorAll(".stock-row"))
        el.hidden = ![el.dataset.key, book[el.dataset.key].name, ...(book[el.dataset.key].aliases || [])]
          .some((text) => text.toLowerCase().includes(q));
    };
  } else {
    const a = state.past;
    drawer.innerHTML =
      '<p class="muted">点击蜂名恢复该次查询的目标。</p>' +
      a
        .filter((x) => book[x.k])
        .map(
          ({ k, n }) =>
            `<div class="line"><button class="entry" data-go="${esc(k)}" data-n="${n}">${icon(k, 29)}${name(k)}</button><b>${fmt(n)} ${report.breedingTargets.has(k) ? "个蛋" : "只活蜂"}</b><button aria-label="移除历史" data-del="${esc(k)}">×</button></div>`,
        )
        .join("") +
      (a.length ? '<button id="clear">清空历史</button>' : "<p>暂无记录</p>");
  }
  if (!dialog.open) dialog.showModal();
}
const dialog = $("#panel");
// A blur would replace the denominator before its click can fire.
document.addEventListener("mousedown", (e) => {
  const fill = e.target.closest("[data-fill]");
  if (fill && document.activeElement?.dataset.egg === fill.dataset.fill)
    e.preventDefault();
});
document.addEventListener("click", async (e) => {
  const el = e.target.closest("button");
  if (!e.target.closest("#search")) closeMatches();
  if (!el) return;
  const d = el.dataset;
  if (d.go) {
    go(d.go, d.n || 1);
    if (el.closest(".genetics")) $(".grid").scrollIntoView({ block: "start" });
    return;
  }
  if (d.ancestry) {
    const k = d.ancestry;
    if (expandedBees.has(k)) expandedBees.delete(k);
    else expandedBees.add(k);
    return render(true);
  }
  if (d.edit) return restore(d.edit === "undo");
  if (d.fill) {
    const input = document.activeElement;
    const have =
      input?.dataset.egg === d.fill
        ? num(input.value)
        : state.eggStock[d.fill] || 0;
    const value = Math.max(have, Number(d.total));
    if (input?.dataset.egg === d.fill) input.value = value;
    setStock(d.fill, value, state.eggStock);
    return;
  }
  if (d.adjust) go(root, qty + Number(d.adjust));
  if (d.tab) {
    tab = d.tab;
    render();
  }
  if (d.del) {
    state.past = state.past.filter((a) => a.k !== d.del);
    save();
    panel("history");
  }
  if (el.classList.contains("close")) dialog.close();
  if (["history", "store"].includes(el.id) && report) panel(el.id);
  if (["help", "rules"].includes(el.id)) panel("help");
  if (el.id === "clear" && confirm("确认清空？")) {
    if (dialog.dataset.mode === "history") state.past = [];
    else {
      remember();
      state.stock = {};
      state.lines = {};
      state.eggStock = {};
    }
    save();
    render();
    panel(dialog.dataset.mode);
  }
  if (el.id === "copy") {
    const text = [
      book[root].name + (report.breedingTargets.has(root) ? "蛋 × " : "活蜂 × ") + qty,
      action(report.rows[root]),
      ...(report.rows[root].geneBees ? [eggEstimate(report.rows[root])] : []),
      ...Object.entries(report.eggs).map(
        ([k, n]) =>
          book[k].name +
          "蛋 × " +
          n +
          " · 缺 " +
          report.rows[k].missing +
          (report.rows[k].ready ? "（产线取蛋）" : "") +
          (report.rows[k].geneBees ? " · " + eggEstimate(report.rows[k]) : ""),
      ),
      ...Object.entries(report.materials).map(([k, n]) => k + " × " + n),
      "设备：" + report.gear.join("、"),
      ...report.steps.map(
        (k, i) =>
          i +
          1 +
          ". " +
          book[k].name +
          " · " +
          action(report.rows[k]) +
          (report.rows[k].times ? " · " + report.rows[k].r.kind : ""),
      ),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast("清单已复制");
    } catch {
      // Clipboard API requires HTTPS or localhost. Keep LAN HTTP usable.
      const a = document.createElement("textarea");
      a.value = text;
      document.body.append(a);
      a.select();
      try {
        if (document.execCommand("copy")) toast("清单已复制");
        else prompt("复制清单", text);
      } finally {
        a.remove();
        el.focus({ preventScroll: true });
      }
    }
  }
});
document.addEventListener("change", (e) => {
  const el = e.target,
    d = el.dataset;
  if (el.id === "qty") go(root, el.value);
  if (d.done) setStock(d.done, el.checked ? d.total : 0);
  if (d.stock) setStock(d.stock, el.value);
  if (d.egg) setStock(d.egg, el.value, state.eggStock);

  if (d.line) setStock(d.line, el.value, state.lines);
  if (d.opt) {
    remember();
    state.choice[d.opt] = el.value;
    save();
    render();
    if (report.rows[d.opt]?.r.id !== el.value)
      toast("该配方会形成循环，已改用其它来源");
  }
  if (dialog.open && dialog.dataset.mode === "history") panel("history");
  if (dialog.open && dialog.dataset.mode === "store") syncStoreChecks();
});
fetch("/data.json")
  .then((r) => r.json())
  .then((data) => {
    book = data.bees;
    $(".pack").textContent = data.pack;
    $("#count").textContent =
      "PRODUCTIVE BEES　/　" + Object.keys(book).length + " 种蜜蜂";
    $("#quick").innerHTML =
      "常用 " +
      ["diamond", "iron", "energized_steel", "allthemodium", "netherite"]
        .map((v) => "productivebees:" + v)
        .filter((k) => book[k])
        .map(
          (k) =>
            `<button data-go="${k}">${name(k).replace(/蜜蜂$/, "")}</button>`,
        )
        .join("");
    const q = $("#q");
    q.oninput = search;
    q.onfocus = search;
    q.onclick = () => {
      if ($("#matches").hidden) search();
    };
    $("#search").addEventListener("focusout", (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) closeMatches();
    });
    q.onkeydown = (e) => {
      if (e.isComposing) return;
      if (e.key === "Escape" || e.key === "Tab") closeMatches();
      if (["ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        if ($("#matches").hidden) search();
        if (!hits.length) return;
        focus =
          focus === -1 && e.key === "ArrowUp"
            ? hits.length - 1
            : (focus + (e.key === "ArrowUp" ? -1 : 1) + hits.length) %
              hits.length;
        let a = [...$("#matches").children];
        a.forEach((el, i) => {
          el.classList.toggle("active", focus === i);
          el.setAttribute("aria-selected", String(focus === i));
        });
        q.setAttribute("aria-activedescendant", a[focus].id);
        a[focus].scrollIntoView({ block: "nearest" });
      }
    };
    $("#search").onsubmit = (e) => {
      e.preventDefault();
      if (!q.value.trim() && focus < 0) {
        q.focus();
        search();
        return;
      }
      if (hits.length) go(hits[Math.max(0, focus)].k);
      else search();
    };
    const last = state.past.find((x) => book[x.k]);
    root =
      last?.k ||
      (book["productivebees:diamond"]
        ? "productivebees:diamond"
        : Object.keys(book)[0]);
    qty = last?.n || 1;
    render();
  })
  .catch((e) => {
    $("#view").textContent = "无法加载配方，请刷新页面或检查服务。";
    console.error(e);
  });
