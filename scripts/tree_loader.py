"""Load PoB passive tree definitions from either tree.json (< 1.0) or tree.lua (>= 1.0)."""
import io
import json
import urllib.request
from PIL import Image


def _version_tuple(version: str):
    return tuple(int(part) for part in version.split("_"))


def _lua_to_python(value, *, key_as_str=False):
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    if not hasattr(value, "keys"):
        return value
    keys = list(value.keys())
    if not keys:
        return {}
    if not key_as_str and all(isinstance(k, int) for k in keys):
        ordered = sorted(keys)
        if ordered == list(range(1, len(ordered) + 1)):
            return [_lua_to_python(value[k]) for k in ordered]
    return {
        (str(k) if key_as_str else k): _lua_to_python(value[k])
        for k in keys
    }


def _normalize_lua_tree(raw):
    constants = _lua_to_python(raw["constants"])
    nodes = {}
    for k, v in raw["nodes"].items():
        node = _lua_to_python(v)
        if isinstance(node.get("connections"), dict):
            node["connections"] = list(node["connections"].values())
        if isinstance(node.get("stats"), dict):
            node["stats"] = list(node["stats"].values())
        if isinstance(node.get("classesStart"), dict):
            node["classesStart"] = list(node["classesStart"].values())
        if isinstance(node.get("unlockConstraint"), dict) and isinstance(
            node["unlockConstraint"].get("nodes"), dict
        ):
            node["unlockConstraint"]["nodes"] = list(
                node["unlockConstraint"]["nodes"].values()
            )
        nodes[str(k)] = node

    groups = {}
    for k, v in raw["groups"].items():
        group = _lua_to_python(v)
        if isinstance(group.get("nodes"), dict):
            group["nodes"] = list(group["nodes"].values())
        groups[str(k)] = group

    classes_raw = _lua_to_python(raw["classes"])
    if isinstance(classes_raw, dict):
        classes_list = [classes_raw[k] for k in sorted(classes_raw.keys())]
    else:
        classes_list = list(classes_raw)
    for cls in classes_list:
        if isinstance(cls.get("ascendancies"), dict):
            cls["ascendancies"] = [
                cls["ascendancies"][k]
                for k in sorted(cls["ascendancies"].keys())
            ]

    sprite_coords = (
        _lua_to_python(raw["spriteCoords"], key_as_str=True)
        if "spriteCoords" in raw and raw["spriteCoords"] is not None
        else {}
    )
    dds_coords = (
        _lua_to_python(raw["ddsCoords"], key_as_str=True)
        if "ddsCoords" in raw and raw["ddsCoords"] is not None
        else {}
    )
    return {
        "constants": constants,
        "nodes": nodes,
        "groups": groups,
        "classes": classes_list,
        "ddsCoords": dds_coords if isinstance(dds_coords, dict) else {},
        "spriteCoords": sprite_coords if isinstance(sprite_coords, dict) else {},
    }


def load_tree_data(source_base: str, version: str):
    """Fetch and return normalized tree data for a pinned PoB TreeData version."""
    base = source_base.rstrip("/") + "/" + version + "/"
    if _version_tuple(version) >= (1, 0):
        from lupa import LuaRuntime

        src = urllib.request.urlopen(base + "tree.lua").read().decode("utf-8")
        lua = LuaRuntime(unpack_returned_tuples=True)
        return _normalize_lua_tree(lua.execute(src))
    return json.load(urllib.request.urlopen(base + "tree.json"))


def crop_webp_sprites(source_base: str, version: str, sheet_file: str, wanted_coords: dict):
    """Open a PoB 1.0+ .webp sprite sheet and yield (key, RGBA Image) for wanted entries."""
    base = source_base.rstrip("/") + "/" + version + "/"
    raw = urllib.request.urlopen(base + sheet_file).read()
    sheet = Image.open(io.BytesIO(raw)).convert("RGBA")
    for key, rect in wanted_coords.items():
        x, y, w, h = int(rect["x"]), int(rect["y"]), int(rect["w"]), int(rect["h"])
        yield key, sheet.crop((x, y, x + w, y + h))
