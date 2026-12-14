"""Extract class and ascendancy emblems from pinned PoB DDS arrays.

The passive tree atlases ship one 1500px "ClassesX" layer per class and
ascendancy. Each becomes a small emblem plus a tighter bust crop for avatars,
since the game data has no separate portraits. Newest tree version wins; older
versions only add names the newer ones no longer carry. Run with Pillow and
zstandard, then `bun run format`.
"""
from data_sources import build_root, pob_revision, tree_versions
from tree_loader import load_tree_data, crop_webp_sprites
import hashlib, io, json, pathlib, re, struct, urllib.request
from PIL import Image
import zstandard
ROOT = build_root(__file__)
REVISION = pob_revision("ce566eac45ea8a86477f513c7ee65a1ebe60014e")
SOURCE = f"https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/{REVISION}/src/TreeData/"
SIZE = 192
PORTRAIT = 176
# The figure's head sits around 30% down every emblem; crop a square there.
PORTRAIT_CROP = (0.5, 0.30, 0.46)
BC7 = {98, 99}  # DXGI_FORMAT_BC7_UNORM, _UNORM_SRGB
dest = ROOT / "public/class-art"
dest.mkdir(parents=True, exist_ok=True)
art = {}
portraits = {}
def version_key(version):
    return tuple(int(part) for part in version.split("_"))
versions = sorted((p.stem for p in (ROOT / "public/pob-trees/v4").glob("*.json")), key=version_key, reverse=True)
def save_emblem(image):
    output = io.BytesIO()
    image.save(output, format="WEBP", quality=85, method=6)
    content = output.getvalue()
    file_name = hashlib.sha256(content).hexdigest()[:24] + ".webp"
    (dest / file_name).write_bytes(content)
    return "/class-art/" + file_name

def record_emblem(name, image):
    cx, cy, size = PORTRAIT_CROP
    half = int(image.width * size / 2)
    centre = (int(image.width * cx), int(image.height * cy))
    portrait = image.crop((centre[0] - half, centre[1] - half, centre[0] + half, centre[1] + half))
    portrait.thumbnail((PORTRAIT, PORTRAIT), Image.LANCZOS)
    portraits[name] = save_emblem(portrait)
    image.thumbnail((SIZE, SIZE), Image.LANCZOS)
    art[name] = save_emblem(image)

for version in sorted(tree_versions(versions), key=version_key, reverse=True):
    data = load_tree_data(SOURCE, version)
    # PoB 1.0+ WebP background sprite sheets
    if data.get("spriteCoords"):
        by_key = {}
        for cls in data.get("classes", []):
            cname = cls.get("name")
            if cname and cname not in art:
                by_key[f"class{cname}:Class0"] = cname
            for asc in cls.get("ascendancies", []):
                aname = asc.get("name")
                bg = asc.get("background") or {}
                if aname and bg.get("image") and aname not in art:
                    by_key[bg["image"]] = aname
        extracted = 0
        for file, entries in data["spriteCoords"].items():
            if not file.startswith("background-") or not isinstance(entries, dict):
                continue
            wanted = {k: rect for k, rect in entries.items() if k in by_key}
            if not wanted:
                continue
            for key, image in crop_webp_sprites(SOURCE, version, file, wanted):
                record_emblem(by_key[key], image)
                extracted += 1
        if extracted:
            print(version, extracted, flush=True)
    for file, entries in data.get("ddsCoords", {}).items():
        if not file.startswith("ascendancy-background_1500_"):
            continue
        wanted = {path[len("Classes"):]: index for path, index in entries.items() if path.startswith("Classes")}
        wanted = {name: index for name, index in wanted.items() if name not in art}
        if not wanted:
            continue
        raw = zstandard.ZstdDecompressor().decompress(urllib.request.urlopen(SOURCE + version + "/" + file).read())
        if raw[:4] != b"DDS " or raw[84:88] != b"DX10":
            raise ValueError("Unsupported atlas format")
        fmt, dimension, _, layers, _ = struct.unpack("<5I", raw[128:148])
        if fmt not in BC7 or dimension != 3:
            raise ValueError(f"Expected BC7 2D texture array, got format {fmt}")
        height, width = struct.unpack("<2I", raw[12:20])
        mip_count = struct.unpack("<I", raw[28:32])[0]
        stride = sum(max(1, ((width >> m) + 3) // 4) * max(1, ((height >> m) + 3) // 4) * 16 for m in range(mip_count))
        assert len(raw) == 148 + stride * layers, (file, len(raw), stride, layers, width, height, mip_count)
        header = bytearray(raw[:148])
        struct.pack_into("<I", header, 140, 1)
        def save(image):
            output = io.BytesIO()
            image.save(output, format="WEBP", quality=85, method=6)
            content = output.getvalue()
            file_name = hashlib.sha256(content).hexdigest()[:24] + ".webp"
            (dest / file_name).write_bytes(content)
            return "/class-art/" + file_name
        for name, index in sorted(wanted.items()):
            start = 148 + (index - 1) * stride
            image = Image.open(io.BytesIO(header + raw[start:start + stride])).convert("RGBA")
            cx, cy, size = PORTRAIT_CROP
            half = int(image.width * size / 2)
            centre = (int(image.width * cx), int(image.height * cy))
            portrait = image.crop((centre[0] - half, centre[1] - half, centre[0] + half, centre[1] + half))
            portrait.thumbnail((PORTRAIT, PORTRAIT), Image.LANCZOS)
            portraits[name] = save(portrait)
            image.thumbnail((SIZE, SIZE), Image.LANCZOS)
            art[name] = save(image)
        print(version, len(wanted), flush=True)
def entries(table):
    return "".join(f"  {json.dumps(name)}: {json.dumps(path)},\n" for name, path in sorted(table.items()))
previous_path = ROOT / "shared/class-art.ts"
if previous_path.exists():
    previous_text = previous_path.read_text()
    for label, current in [('classPortraits', portraits), ('classArt', art)]:
        block = re.search(r'export const ' + label + r'[^=]*= (\{.*?\n\})', previous_text, re.S)
        if block:
            for quoted, bare, image in re.findall(r'(?:"([^"\n]+)"|(\w+)): "([^"\n]+)"', block[1]):
                current.setdefault(quoted or bare, image)
(ROOT / "shared/class-art.ts").write_text(
    "// Generated by scripts/update-class-art.py; do not edit.\n"
    "// Class and ascendancy emblems are game artwork © Grinding Gear Games.\n"
    "/** Bust crops for avatars. */\n"
    "export const classPortraits: Record<string, string> = {\n" + entries(portraits) + "}\n"
    "/** Full circular emblems. */\n"
    "export const classArt: Record<string, string> = {\n" + entries(art) + "}\n"
)
(dest / "source.json").write_text(json.dumps({"source": SOURCE, "revision": REVISION, "artworkOwner": "Grinding Gear Games"}, indent=2) + "\n")
print(len(art), "emblems")
