import collections
import json
import re
import sys
import tomllib
import zipfile
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else "server")
if not (root / 'mods').is_dir():
    raise SystemExit('请指定含 mods/ 的整合包根目录。')
P = "productivebees:"
config = root / "config/productivebees-server.toml"
settings = tomllib.loads(config.read_text()) if config.is_file() else {}


def setting(key, default):
    return next(
        (
            group[key]
            for group in settings.values()
            if isinstance(group, dict) and key in group
        ),
        default,
    )


mods = {"minecraft", "neoforge", "c", "kubejs"}
language_path = Path(__file__).with_name("vanilla.json")
if not language_path.is_file():
    raise SystemExit('请先运行 python3 prepare_lang.py 生成 vanilla.json。')
lang = json.loads(language_path.read_bytes())
tags = collections.defaultdict(list)
defs = {}
recipes = {}
banned = set()
warnings = []


def load(n, data):
    if not n.endswith(".json"):
        return
    if n.startswith("assets/") and n.endswith("/lang/zh_cn.json"):
        try:
            lang.update(json.loads(data()))
        except (ValueError, TypeError):
            pass
        return
    if not n.startswith("data/") or n.count("/") < 3:
        return
    _, ns, cat, key = n[:-5].split("/", 3)
    if cat == "tags" and key.startswith(("item/", "block/", "fluid/")):
        _kind, name = key.split("/", 1)
        tag = ns + ":" + name
        try:
            a = json.loads(data())
        except ValueError:
            return
        if a.get("replace"):
            tags[tag] = []
        for v in a.get("values", []):
            x = v if isinstance(v, str) else v.get("id", "")
            if x and x not in tags[tag]:
                tags[tag].append(x)
    elif cat == "productivebees" or (
        cat == "recipe" and (ns == "productivebees" or "bee" in key or "bee" in ns)
    ):
        try:
            a = json.loads(data())
        except ValueError:
            warnings.append("JSON 无法解析：" + n)
            return
        if cat == "productivebees":
            defs[P + key.split("/")[-1]] = a
        else:
            recipes[ns + ":" + key] = a


for path in sorted((root / "mods").glob("*.jar")):
    with zipfile.ZipFile(path) as z:
        if "META-INF/neoforge.mods.toml" in z.namelist():
            text = z.read("META-INF/neoforge.mods.toml").decode(errors="replace")
            try:
                mods.update(m["modId"] for m in tomllib.loads(text)["mods"])
            except (ValueError, KeyError):
                mods.update(
                    re.findall(
                        r'(?m)^\s*modId\s*=\s*["\']([\w.-]+)',
                        text.split("[[dependencies")[0],
                    )
                )
        for n in z.namelist():
            load(n, lambda n=n, z=z: z.read(n))
for folder in ["data", "assets"]:
    for f in (root / "kubejs" / folder).rglob("*.json"):
        load(f.relative_to(root / "kubejs").as_posix(), f.read_bytes)
for f in (root / "kubejs/server_scripts").rglob("*.js"):
    s = f.read_text(errors="ignore")
    banned.update(re.findall(r"""event\.remove\(\s*\{\s*id:\s*['"]([^'"]+)""", s))

for name, vanilla in {
    "gems/diamond": "diamond",
    "gems/lapis": "lapis_lazuli",
    "gems/emerald": "emerald",
    "dusts/redstone": "redstone",
    "dusts/glowstone": "glowstone_dust",
    "end_stones": "end_stone",
    "obsidians": "obsidian",
    "ingots/iron": "iron_ingot",
    "ingots/gold": "gold_ingot",
    "gems/quartz": "quartz",
    **{
        "storage_blocks/" + k: k + "_block"
        for k in [
            "lapis",
            "diamond",
            "iron",
            "emerald",
            "redstone",
            "netherite",
            "copper",
            "gold",
            "coal",
        ]
    },
}.items():
    tags["c:" + name].append("minecraft:" + vanilla)
extra = {
    "milk": "牛奶",
    "honey": "蜂蜜",
    "latex": "乳胶",
    "salt": "盐",
    "liquid_chorus": "液态紫颂",
    "life_fluid_source": "生命流体",
    "time_fluid_source": "时间流体",
    "dimensionalshard": "维度碎片",
    "dimensionalshard_overworld": "主世界维度碎片矿石",
    "infused_diamond": "灌注钻石",
    "cinnabar_dust": "朱砂粉",
    "cinnabar_block": "朱砂块",
    "ether_gas": "以太气体",
    "menril_resin": "门瑞欧树脂",
    "royal_jelly_fluid_still": "蜂王浆",
    "fluorite": "氟石",
    "fluorite_block": "氟石块",
    "fluid_xp_juice_still": "液态经验",
    "essence": "精华",
    "xp_fluid_source": "经验流体",
    "sulfur": "硫粉",
    "sulfur_block": "硫块",
    "air_essence": "风之精华",
    "water_essence": "水之精华",
    "earth_essence": "地之精华",
    "fire_essence": "火之精华",
    "withers": "凋灵",
    "magma_cubes": "岩浆怪",
}


def resolve(tag, seen=()):
    if tag in seen or len(seen) > 10:
        return []
    out = []
    for v in tags.get(tag, []):
        if v.startswith("#"):
            out += resolve(v[1:], seen + (tag,))
        elif v.split(":")[0] in mods:
            out.append(v)
        if len(out) > 35:
            break
    return list(dict.fromkeys(out))


def check(c):
    typ = c.get("type", "").split(":")[-1]
    name = c.get("tag", "")
    if typ == "not":
        return not check(c["value"])
    if typ in ("or", "and"):
        return (any if typ == "or" else all)(check(x) for x in c["values"])
    if typ == "mod_loaded":
        return c["modid"] in mods
    if typ == "bee_exists":
        return c["bee"] in active or c["bee"] not in defs and c["bee"].endswith("_bee")
    if typ in ("tag_empty", "fluid_tag_empty"):
        return not resolve(name) and name not in (
            "minecraft:flowers",
            "c:gems/diamond",
            "c:gems/emerald",
            "c:ingots/iron",
            "c:ingots/gold",
        )
    return typ != "false"


active = set(defs)
active = {b for b, r in defs.items() if all(map(check, r.get("conditions", [])))}
if any(i.startswith(P + "bee_breeding/myriadcreations") for i in banned):
    active.discard(P + "myriadcreations")


def label(x):
    if x == "minecraft:music_disc_5":
        return "音乐唱片 5"
    k = x.replace(":", ".", 1)
    for p in ["item.", "block.", "fluid.", "biome.", "entity."]:
        if p + k in lang:
            return lang[p + k]
    return extra.get(x.split(":")[-1], x)


# A client resource pack overrides bundled translations, never server recipes.
original_names = {k: v for k, v in lang.items() if k.startswith("entity.")}
client_pack = Path(__file__).with_name("client-lang.zip")
if client_pack.is_file():
    with zipfile.ZipFile(client_pack) as z:
        for path in sorted(z.namelist()):
            if re.fullmatch(r"assets/[^/]+/lang/zh_cn\.json", path):
                lang.update(json.loads(z.read(path)))


def bee_name(b, translations=lang):
    k = "entity." + b.replace(":", ".")
    return translations.get(k, translations.get(k + "_bee", b.split(":")[-1].replace("_", " ") + "蜂"))


def material(x):
    if not x:
        return "未指定材料"
    if isinstance(x, list):
        return " / ".join(dict.fromkeys(material(i) for i in x))
    if isinstance(x, dict):
        if x.get("tag"):
            return material("#" + x["tag"])
        return material(
            next(
                (
                    x[k]
                    for k in (
                        "ingredient",
                        "item",
                        "items",
                        "id",
                        "fluid",
                        "name",
                        "basePredicate",
                    )
                    if k in x
                ),
                None,
            )
        )
    if not x.startswith("#"):
        return label(x)
    t = x[1:]
    vs = resolve(t)
    key = "tag.item." + t.replace(":", ".").replace("/", ".")
    if t in ("minecraft:flowers", "minecraft:small_flowers", "c:flowers"):
        return "花（任选）"
    if vs:
        return " / ".join(dict.fromkeys(label(v) for v in vs[:3])) + (
            " 等" if len(vs) > 3 else ""
        )
    return lang.get(key, extra.get(t.split(":")[-1], x))


def egg(x):
    if isinstance(x, str):
        x = {"id": x}
    if not isinstance(x, dict):
        return
    for k in ["ingredient", "basePredicate", "result"]:
        if k in x:
            return egg(x[k])
    i = x.get("id") or x.get("items") or x.get("item", "")
    if isinstance(i, dict):
        return egg(i)
    if not isinstance(i, str) or "spawn_egg" not in i:
        return
    if i == "minecraft:bee_spawn_egg":
        return "minecraft:bee"
    if i.startswith(P + "spawn_egg_") and "configurable" not in i:
        return i.replace("spawn_egg_", "")
    return x.get("components", {}).get("minecraft:entity_data", {}).get(
        "type"
    ) or x.get("nbt", {}).get("EntityTag", {}).get("type")


def arr(x):
    return x if isinstance(x, list) else [x]


methods = {
    "minecraft:crafting_shaped": "工作台 · 有序合成",
    "minecraft:crafting_shapeless": "工作台 · 无序合成",
    "powah:energizing": "充能台",
    "ae2:transform": "AE2 流体转化",
    "mysticalagriculture:infusion": "神秘农业 · 灌注祭坛",
    "mysticalagriculture:awakening": "神秘农业 · 觉醒祭坛",
    "enderio:alloy_smelting": "末影接口 · 合金炉",
    "oritech:foundry": "铸造厂",
    "oritech:atomic_forge": "原子锻造炉",
    "oritech:grinder": "粉碎机",
    "draconicevolution:fusion_crafting": "龙之研究 · 聚合装置",
    P + "item_conversion": "特殊 · 蜜蜂转化物品",
    "jdte:life_synthesis": "生命合成",
}
places = {
    "#c:is_overworld": "主世界",
    "#minecraft:is_nether": "下界",
    "#minecraft:is_end": "末地",
    "#minecraft:is_overworld": "主世界",
}
methods.update(
    {
        "jdte:infusion": "JDT 扩展 · 灌注",
        "bigreactors:reprocessor": "反应堆 · 废料再处理器",
    }
)
book = {}
combs = collections.defaultdict(set)
spins = []


# Productive Bees 13.14: these built-in classes override canSelfBreed().
no_self_breed = {
    P + name + "_bee"
    for name in ("cupid", "farmer", "hoarder", "lumber", "quarry", "rancher")
}


def can_self_breed(b):
    if b == "minecraft:bee":
        return True
    if not setting("allowBeeBreeding", True):
        return False
    if b in defs:
        # BeeCreator defaults to true when the definition omits selfbreed.
        return defs[b].get("selfbreed", True) is True
    return b.startswith(P) and b.endswith("_bee") and b not in no_self_breed


def node(b):
    if b not in book:
        a = defs.get(b, {})
        k = b.split(":")[-1]
        key = "productivebees.ingredient.description." + k
        flower = (
            a.get("flowerBlock")
            or a.get("flowerItem")
            or a.get("flowerFluid")
            or ("#" + a["flowerTag"] if a.get("flowerTag") else "")
        )
        book[b] = {
            "name": bee_name(b),
            "color": a.get("primaryColor", "#f3b334"),
            "food": material(a.get("breedingItem", "#minecraft:flowers")),
            "selfBreed": can_self_breed(b),
            "feed": a.get("breedingItemCount", 1),
            "flower": material(flower) if flower else "",
            "hint": lang.get(key, lang.get(key + "_bee", "")),
            "routes": [],
            "products": [],
        }
        old_name = bee_name(b, original_names)
        if old_name != book[b]["name"]:
            book[b]["aliases"] = [old_name]
    return book[b]


def product(b, x, mode):
    if not isinstance(x, dict):
        return
    i = x.get("item") or x.get("fluid") or x
    if isinstance(i, dict) and i.get("items") == P + "configurable_honeycomb":
        return
    title = material(i)
    if title in ("未指定材料", P + "configurable_honeycomb"):
        return
    amount = x.get("amount", x.get("count", 1))
    chance = x.get("chance", 1)
    p = [title, mode, amount, chance]
    if p not in node(b)["products"]:
        node(b)["products"].append(p)


nest_pools = collections.defaultdict(list)
for rid, r in recipes.items():
    if (
        rid in banned
        or not isinstance(r, dict)
        or not all(map(check, r.get("neoforge:conditions", [])))
    ):
        continue
    t = r.get("type", "")
    typ = t.removeprefix(P)
    b = None
    if t.split(":")[0] not in mods:
        continue
    route = {
        "id": rid,
        "kind": "",
        "deps": [],
        "items": {},
        "notes": [],
        "gear": [],
        "chance": r.get("chance", 1),
    }

    def add(x, n=1, route=route):
        key = material(x)
        route["items"][key] = route["items"].get(key, 0) + n

    def dep(x, n=1, role="消耗", route=route):
        for d in route["deps"]:
            if d[0] == x and d[2] == role:
                d[1] += n
                return
        route["deps"].append([x, n, role])

    if t == "farmingforblockheads:market":
        file = root / "kubejs/data/kubejs/market_presets/eggs.json"
        if r.get("preset") != "kubejs:eggs" or not file.exists():
            continue
        pay = json.loads(file.read_bytes())["payment"]
        b = egg(r["result"])
        route["kind"] = "交易"
        route["gear"] = ["市场"]
        add(pay, pay["count"])
        route["notes"].append("购买刷怪蛋并孵出普通蜜蜂。")
    elif typ == "bee_breeding" and "offspring" in r:
        b = r["offspring"]
        p, q = r["parent1"], r["parent2"]
        if p == q or b in (p, q) or not setting("allowBeeBreeding", True):
            continue
        route["kind"] = "繁殖"
        dep(p, 1, "亲本")
        dep(q, 1, "亲本")
        for x in (p, q):
            a = defs.get(x, {})
            add(
                a.get("breedingItem", "#minecraft:flowers"),
                a.get("breedingItemCount", 1),
            )
    elif typ == "bee_conversion":
        b = r["result"]
        route["kind"] = "喂养转换"
        dep(r["source"])
        add(r["item"])
    elif typ in ("bee_spawning", "bee_fishing"):
        fish = typ == "bee_fishing"
        route["kind"] = "钓鱼" if fish else "诱集"
        where = r.get("biomes", [])
        if isinstance(where, str) and where.startswith("the_bumblezone:"):
            route["notes"].append("黄蜂领域")
        route["notes"].append(
            "地点："
            + (
                " / ".join(places.get(v, label(v)) for v in arr(where))
                if where
                else "配方未限制群系"
            )
        )
        if fish:
            route["gear"].append("钓鱼竿")
        else:
            route["gear"].append(material(r["ingredient"]))
            add(r.get("spawn_item", "productivebees:honey_treat"))
        for x in [r["bee"]] if fish else r["results"]:
            if x not in defs or x in active:
                node(x)["routes"].append(route)
                if not fish:
                    pool = json.dumps([r["ingredient"], r.get("spawn_item", {"item": P + "honey_treat"})], sort_keys=True)
                    nest_pools[pool].append((x, route, set(arr(where))))
        continue
    elif typ == "advanced_beehive":
        for x in arr(r["ingredient"]):
            if not isinstance(x, str) or x in defs and x not in active:
                continue
            node(x)
            for v in r["results"]:
                i = v.get("item", {})
                i = i if isinstance(i, dict) else {"item": i}
                key = i.get("items") or i.get("item")
                if key:
                    combs[key].add(x)
                if "honeycomb" not in str(i) or "configurable" not in str(i):
                    product(x, v, "蜂箱")
        continue
    elif typ == "centrifuge":
        spins.append(r)
        continue
    else:
        results = arr(r.get("result", r.get("output", r.get("results", []))))
        result = next((v for v in results if egg(v)), None)
        if not result:
            continue
        b = egg(result)
        route["kind"] = "蜂蛋"
        route["gear"] = [methods.get(t, t)]
        route["yield"] = result.get("count", 1) if isinstance(result, dict) else 1
        ins = []
        if "pattern" in r:
            ins = [r["key"][v] for v in "".join(r["pattern"]) if v != " "]

            def cell(ch, r=r):
                if ch == " ":
                    return "空"
                x = r["key"][ch]
                return bee_name(egg(x)) + "蛋" if egg(x) else material(x)

            route["grid"] = [[cell(ch) for ch in line] for line in r["pattern"]]
        else:
            for key in (
                "input",
                "inputs",
                "ingredients",
                "catalyst",
                "essences",
                "ingredient",
                "reagent",
                "pedestalItems",
                "item",
                "cast",
                "waste",
                "inputItems",
            ):
                if key in r:
                    ins.extend(arr(r[key]))
        if "bees" in r:
            dep(r["bees"][0], 1, "协作")
            route["notes"].append("需要协作蜂处理物品，不是直接喂养。")
        for v in ins:
            n = v.get("count", 1) if isinstance(v, dict) else 1
            if egg(v):
                dep(egg(v), n, "蜂蛋")
            elif isinstance(v, dict) and v.get("consume") is False:
                route["gear"].append(material(v))
            else:
                add(v, n)
        if "techLevel" in r:
            route["notes"].append("设备等级：" + str(r["techLevel"]))
        for key in ["energy", "mana", "power", "totalEnergy"]:
            if isinstance(r.get(key), (int, float)):
                add("魔力" if key == "mana" else "能量 FE", r[key])
        if "circumstance" in r:
            route["notes"].append("环境：" + label(r["circumstance"].get("tag", "")))
        for k in ["fluid", "fluidInput"]:
            if r.get(k, {}).get("amount"):
                add(material(r[k]) + " (mB)", r[k]["amount"])
        if not ins:
            route["notes"].append("未解析全部输入，请核对 JEI。")
    if not b or b in defs and b not in active:
        continue
    node(b)["routes"].append(route)

for r in spins:
    for i in arr(r["ingredient"]):
        if not isinstance(i, dict):
            continue
        bee = i.get("components", {}).get(P + "bee_type")
        sources = [bee] if bee else combs.get(i.get("item") or i.get("items"), [])
        for b in sources:
            if b in defs and b not in active:
                continue
            for x in r.get("outputs", []):
                product(b, x, "离心")
            if r.get("fluid"):
                product(b, r["fluid"], "离心液体 mB")
order = ["繁殖", "喂养转换", "蜂蛋", "诱集", "钓鱼", "交易"]
# Kamikaz bees have no hive output recipe: the helmet event creates them.
helmet = recipes.get(P + "bee_nest_helmet")
if P + "kamikaz" in active and helmet and setting("kamikazBeeChance", 0) > 0:
    donor = node(P + "kamikaz")
    parts = " + ".join(material(i) for i in helmet["ingredients"])
    donor["hint"] = f"{parts} 无序合成蜂巢头盔，可重复使用。此蜂用于取基因，不产蜜脾。"
    donor["routes"].append({
        "id": P + "bee_nest_helmet",
        "kind": "特殊", "deps": [], "items": {},
        "notes": [f"{parts} 无序合成头盔，戴上后受击，出现时及时用捕蜂笼捕捉。"],
        "gear": [material(helmet["result"]), "捕蜂笼"],
        "chance": setting("kamikazBeeChance", 0),
    })
for v in list(book.values()):
    for r in v["routes"]:
        for b, _, _ in r["deps"]:
            node(b)
for b, tip in {
    "skeletal": "在黑暗蜂箱中等待自然入住，留意服务端刷怪条件。",
    "zombie": "在黑暗蜂箱中等待自然入住，留意服务端刷怪条件。",
    "sugarbag": "在热带区域寻找；空岛未必生成天然巢。",
    "royal": "未找到有效获取配方，请核对 JEI 与黄蜂领域。",
    "crimson": "在绯红森林寻找天然巢；空岛未必生成。",
    "warped": "在诡异森林寻找天然巢；空岛未必生成。",
}.items():
    if b in ("skeletal", "zombie"):
        tip += f"服务端配置：不死蜂事件概率 {setting('spawnUndeadBeesChance', 0.05):.1%}，不是指定蜂种的保底概率。"
    if P + b in book:
        book[P + b]["routes"].append(
            {
                "id": "特殊来源 · 非标准配方",
                "kind": "特殊",
                "deps": [],
                "items": {},
                "notes": [tip],
                "gear": [],
                "chance": None,
            }
        )
for key, parent, hint in [
    ("wasted_radioactive", "radioactive", "辐射致死后有概率转化；失败需重新准备。"),
    ("nomad_bee", "ashy_mining_bee", "寄生于灰烬穴居蜜蜂的巢，等待产卵。"),
    ("neon_cuckoo_bee", "blue_banded_bee", "寄生于蓝色条纹蜜蜂的巢，等待产卵。"),
    ("ribbeet", "minecraft:bee", "让青蛙捕食普通蜜蜂；请在游戏内核对。"),
]:
    if (
        P + key in book
        and not book[P + key]["routes"]
        and (parent if ":" in parent else P + parent) in book
    ):
        book[P + key]["routes"].append(
            {
                "id": "特殊机制 · 参考模组说明",
                "kind": "特殊",
                "deps": [
                    [
                        parent if ":" in parent else P + parent,
                        1,
                        "协作" if key.endswith("_bee") else "消耗",
                    ]
                ],
                "items": {},
                "notes": [hint],
                "gear": [],
                "chance": None,
            }
        )
order.append("特殊")
# Count distinct active species, not recipe files. An unrestricted nest can
# have additional competitors in a specific biome, so prefer its worst case.
for pool in nest_pools.values():
    for _, route, biomes in pool:
        if "competition" in route:
            continue
        locations = biomes or ({None} | set().union(*(places for _, _, places in pool)))
        counts = [
            len({bee for bee, _, allowed in pool if not allowed or place in allowed}) - 1
            for place in locations
        ]
        low, high = min(counts), max(counts)
        route["competition"] = high
        route["competitionLabel"] = (
            "无竞争" if high == 0 else f"竞争 {high} 种" if low == high else f"竞争 {low}–{high} 种（随群系）"
        )
        route["notes"].append(route["competitionLabel"])
for b, info in book.items():
    info["traits"] = list(defs.get(b, {}).get("attributes", {}).values())
    if "behavior.nocturnal" in info["traits"]:
        info["training"] = (
            f"白天拴在室外，每 {setting('ticks', 1337)} 刻尝试提升，"
            f"每次 {setting('behaviorChance', 0.1):.0%} 概率变为昼夜双行。"
            "可能受伤，备好蜜蜂小食。"
        )
for v in list(book.values()):
    v["routes"].sort(key=lambda r: (order.index(r["kind"]), r.get("competition", 0)))
    for r in v["routes"]:
        for b, _, _ in r["deps"]:
            node(b)
if not book:
    raise SystemExit('未解析到蜜蜂。请检查目标整合包的模组版本和数据路径。')
if __name__ == "__main__":
    print(json.dumps({"bees": book, "warnings": warnings}, ensure_ascii=False))
