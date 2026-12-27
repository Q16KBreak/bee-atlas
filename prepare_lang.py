"""Build a local item-name cache from the official 1.21.1 locale or a supplied file."""
import hashlib
import json
import sys
from pathlib import Path
from urllib.request import urlopen

# Minecraft 1.21.1 asset index, minecraft/lang/zh_cn.json
asset = 'de1ae476a280886cd270351333c1f05e4ee9c5a5'
if len(sys.argv) > 1:
    data = Path(sys.argv[1]).read_bytes()
else:
    with urlopen(f'https://resources.download.minecraft.net/{asset[:2]}/{asset}', timeout=30) as response:
        data = response.read()
    if hashlib.sha1(data).hexdigest() != asset:
        raise SystemExit('官方中文表校验失败，未写入。')
keys = ('biome.', 'block.', 'item.', 'entity.', 'tag.item.')
labels = {k: v for k, v in json.loads(data).items() if k.startswith(keys)}
if not labels.get('item.minecraft.diamond'):
    raise SystemExit('请输入完整 Minecraft 中文语言文件。')
Path(__file__).with_name('vanilla.json').write_text(json.dumps(labels, ensure_ascii=False), encoding='utf-8')
print('已缓存', len(labels), '条原版中文名称。')
