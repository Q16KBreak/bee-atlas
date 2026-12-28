# 蜂谱 · Bee Atlas

[MITNC-1.0 许可证](LICENSE) · [AI 使用指南](AGENTS.md)

输入「钻石」这样的产物名，查到对应的资源蜜蜂，再从捕获第一只蜂开始，按顺序准备亲本、蜂蛋、饲料和设备。也可以从成品向上查看族谱，勾选手上已有的蜂，让材料清单只保留还缺的部分。

这是一个独立的中文网页，不是 Minecraft 模组。它读取本地 Productive Bees 整合包，不需要游戏服务器在线，也不连接控制台。**仓库不附整合包、存档或游戏语言资源。** 目前用 Minecraft 1.21.1、NeoForge、Productive Bees 13.14.0 的天工创世 2.2 验证过，其他包以实际解析结果为准。

## 交给 AI 使用

在仓库中打开编码助手，把下面这段话中的路径改成你的整合包根目录：

> 先读 [AGENTS.md](AGENTS.md)。请用这个项目解析我的整合包「填写实际路径」，只读访问原文件。先跑出基线，用包内真实配方核对一条我关心的路线。能直接用就启动网页，不能用就根据实际差异做最小修改；缺少依据时问我。给我访问地址、检查结果和还不能确定的部分。

## 自己启动

需要 Python 3.11 以上，不用安装 Python 依赖。以下命令在本仓库根目录执行。

~~~sh
git clone https://github.com/Q16KBreak/bee-atlas.git
cd bee-atlas
python3 prepare_lang.py
python3 serve.py /path/to/pack
~~~

打开 <http://127.0.0.1:8787>。路径应指向**包含 mods 目录的整合包根目录**，不要填单个 JAR 或发行 ZIP。程序还会读取存在的 KubeJS 覆盖和蜜蜂配置。首次准备命令只下载并校验 Minecraft 1.21.1 的简体中文表；已有对应版本的官方语言文件时，改用 `python3 prepare_lang.py /path/to/zh_cn.json`。网页运行和计算不需要联网。

### Docker Compose

适合已经有完整服务端目录的用户。先按上面的方法生成中文表，复制 [.env.example](.env.example) 为 `.env`，设置 `PACK_DIR`、页面显示名 `PACK_NAME` 和监听地址 `PUBLISH`。相对路径以本项目为基准。Compose 只读挂载以下三个实际路径，不会在游戏目录创建缺少的文件：

- `mods/`
- `kubejs/`
- `config/productivebees-server.toml`

若只有模组目录，请用上面的 Python 命令。默认仅本机访问；在可信局域网可将 `PUBLISH` 改为 `8787` 发布到所有接口，网页没有登录认证。

~~~sh
docker compose up -d
docker compose logs --tail 10 atlas
~~~

启动时重新解析文件。换包、更新配方或修改挂载路径后执行 `docker compose up -d --force-recreate atlas`，等日志出现 Indexed 后刷新即可。停止网页用 `docker compose down`。这些命令不操作游戏容器。

## 怎么读清单

- 输入简体中文产物名、蜂种名或蜂种 ID。可切换「族谱树」与「从头制作」，展开详情查看配方 ID 和材料。
- 「拥有」只填入所需活蜂（没有活蜂需求时记 1 只），取消只清空活蜂。蜂蛋默认 0，点击斜线右侧的需求数可补齐，不会减少已有库存。库存修改支持撤销和重做（Ctrl/Cmd+Z、Ctrl/Cmd+Shift+Z）。
- 只有能种内繁殖、且有配方以其蜂蛋为原料的蜂种才按蛋数规划。其余默认以 1 只活蜂为目标，不额外留种。实际配方中的同种蛋需求仍合并计算。已有产线或种蜂时列出应取的蛋；否则优先直接获取目标蛋，上游可种内繁殖的蜂种按两只种蜂规划。不能种内繁殖且没有直接蛋配方时，按同种缺蛋总数计算 95% 把握攒满类型基因所需的成年蜂数。按本服提取率 100%、单只纯度 10%～37%、索引器保留余量、起始无基因库存估算。种内繁殖产线只显示后代用量，不重复计算种蜂。
- 先扣除蜂蛋库存，再用多余库存蛋孵化补活蜂。种蜂齐备或产线已建不表示已经收蛋；需求完成后才收起分支。不估算设施建造、运行耗材、等待时间或概率重试。
- 蜂库、历史和主题保存在当前浏览器和访问地址下，不读取游戏背包。换包共用同一网址时请检查库存。主题可选跟随系统、浅色或深色。
- 文件解析不等于游戏运行时。解析器不会执行 KubeJS，只识别部分字面量移除规则。诱集、自然生成、训练等特殊来源请看提示；涉及动态配方或群系可达性时，以目标包的 JEI 和实测为准。

## 验证

需要 Node.js 18+，无需 npm 安装。使用真实整合包测试：

~~~sh
python3 catalog.py /path/to/pack | node test.cjs
curl -fsS http://127.0.0.1:8787/data.json | node test.cjs
~~~

## 许可

项目原创代码和文档采用 [MIT + NO CLAUDE License 1.0](LICENSE)（`LicenseRef-MITNC-1.0`），使用[上游保留的 1.0 版本](https://github.com/the-shop/mitnc/blob/main/versions/MITNC-1.0/LICENSE)。这不是标准 MIT 许可证。Minecraft、模组及其语言和配方数据由各自权利人授权，不随本项目分发。
