"""Generate version-pinned geometry, retaining signed connection orbits.

Connector rules reference PoB PassiveTree.lua (MIT; license shipped with assets).
The v4 path excludes image-only decorations and leaves earlier assets intact.
"""
from data_sources import build_root, pob_revision, tree_versions, Accounting
from tree_loader import load_tree_data
import json, math
root = build_root(__file__) / "public/pob-trees/v4"
REVISION = pob_revision("ce566eac45ea8a86477f513c7ee65a1ebe60014e")
SOURCE = f"https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/{REVISION}/src/TreeData/"
root.mkdir(exist_ok=True)
accounting = Accounting(root.parents[2], 'build-tree-assets')


def choice_options(key, n, nodes):
    """Choices for a "choose one" passive whose own stats are empty.

    PoB 1.0+ nests them under `options` on an `isMultipleChoiceVariant` node;
    older tree.json files list them as `isMultipleChoiceOption` nodes linked to
    the parent in either direction. Each becomes "Name\\nstat\\nstat", the shape the tooltip and the
    Atlas/Genesis generators already use. A dict `options` is something else
    (Lich ascendancy overrides) and is ignored."""
    if n.get("stats"):
        return None
    if n.get("isMultipleChoiceVariant") and isinstance(n.get("options"), list):
        choices = n["options"]
    elif n.get("isMultipleChoice"):
        linked = {str(c["id"]) for c in n.get("connections", [])}
        choices = [o for k, o in nodes.items() if o.get("isMultipleChoiceOption")
                   and (str(k) in linked or any(str(c["id"]) == key for c in o.get("connections", [])))]
        choices.sort(key=lambda o: o.get("stringId", ""))
    else:
        return None
    return ["\n".join([c.get("name", "Option"), *c.get("stats", [])]) for c in choices] or None


for version in tree_versions(["0_1", "0_2", "0_3", "0_4", "0_5", "1_0"]):
    target = root / (version + ".json")
    if target.exists():
        continue
    data = load_tree_data(SOURCE, version)
    groups = data["groups"]
    groups = groups.values() if isinstance(groups, dict) else groups
    by_node = {str(n): g for g in groups if g for n in g.get("nodes", [])}
    result = {}
    angles = {}
    for key, n in data["nodes"].items():
        g = by_node.get(key)
        # Decorative cluster images are not allocatable or inspectable passives.
        if not g or n.get("isOnlyImage"):
            accounting.add("node", version + "/" + key, "excluded" if n.get("isOnlyImage") else "unknown", "Source-flagged image-only decoration" if n.get("isOnlyImage") else "Missing node group")
            continue
        accounting.add("node", version + "/" + key, "imported")
        orbit = n.get("orbit", 0)
        angle_table = data["constants"].get("orbitAnglesByOrbit")
        angle = angle_table[orbit][n.get("orbitIndex", 0)] if angle_table else 2 * math.pi * n.get("orbitIndex", 0) / data["constants"]["skillsPerOrbit"][orbit]
        angles[key] = angle
        radius = data["constants"]["orbitRadii"][orbit]
        result[key] = {"id": key, "x": round(g["x"] + math.sin(angle) * radius, 3), "y": round(g["y"] - math.cos(angle) * radius, 3), "name": n.get("name", "Passive"), "stats": n.get("stats", []), "notable": bool(n.get("isNotable") or n.get("isKeystone")), "keystone": bool(n.get("isKeystone")), "ascendancy": n.get("ascendancyName", ""), "start": bool(n.get("classesStart")), "icon": n.get("icon", "")}
        options = choice_options(key, n, data["nodes"])
        if options:
            result[key]["options"] = options
        if n.get("isAscendancyStart"):
            result[key]["ascendancyStart"] = True
    edges, seen = [], set()
    for key, n in data["nodes"].items():
        if key not in result:
            continue
        a = result[key]
        for connection in n.get("connections", []):
            other = str(connection["id"])
            if other not in result or key == other:
                continue
            b = result[other]
            pair = tuple(sorted([key, other]))
            if pair in seen or a["ascendancy"] != b["ascendancy"] or a["start"] or b["start"]:
                continue
            seen.add(pair)
            orbit = connection.get("orbit", 0)
            radius = data["constants"]["orbitRadii"][abs(orbit)] if orbit and abs(orbit) < len(data["constants"]["orbitRadii"]) else 0
            sweep = 0 if orbit > 0 else 1
            dest = data["nodes"][other]
            if not orbit and n.get("group") == dest.get("group") and n.get("orbit") == dest.get("orbit"):
                radius = data["constants"]["orbitRadii"][n.get("orbit", 0)]
                sweep = 1 if (angles[other] - angles[key]) % (2 * math.pi) < math.pi else 0
            distance = math.hypot(b["x"] - a["x"], b["y"] - a["y"])
            path = f'M {a["x"]} {a["y"]} '
            path += f'A {radius} {radius} 0 0 {sweep} {b["x"]} {b["y"]}' if radius and 0 < distance <= radius * 2 + .01 else f'L {b["x"]} {b["y"]}'
            edges.append({"from": key, "to": other, "path": path})
    target.write_text(json.dumps({"version": version, "revision": REVISION, "nodes": list(result.values()), "edges": edges}, separators=(",", ":")))
    print(version, len(result), len(edges))

accounting.write()
