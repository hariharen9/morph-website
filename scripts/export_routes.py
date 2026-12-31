"""Write what morph can really do into src/data, so the site never drifts from the tool.

    python scripts/export_routes.py [path-to-morph-checkout]

Uses the checkout given (default: ../morph). Needs morph's Python dependencies.
"""

import json
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(sys.argv[1]) if len(sys.argv) > 1 else SITE.parent / "morph"))

import morph  # noqa: E402
from morph import converters, engine  # noqa: E402, F401
from morph.formats import KINDS, describe, recommended_targets  # noqa: E402
from morph.registry import registry  # noqa: E402
from morph.ui_helpers import quality_label, tool_name  # noqa: E402

specs = registry.all_specs()
readable = {s.src for s in specs}
writable = {s.dst for s in specs}
kinds = [{"id": kind, "title": title, "formats": [f for f in members if f in readable or f in writable]} for kind, title, members in KINDS]
kinds = [k for k in kinds if k["formats"]]
order = [f for k in kinds for f in k["formats"]]

tools: list[str] = []
qualities: list[str] = []


def index(values: list[str], value: str) -> int:
    if value not in values:
        values.append(value)
    return values.index(value)


routes: dict[str, dict[str, list]] = {}
for src in order:
    row = {}
    for dst, path in registry.reachable_targets(src).items():
        if dst not in order:
            continue
        steps = [s.dst for s in path[:-1]]
        used = list(dict.fromkeys(index(tools, tool_name(s.backend)) for s in path))
        direct = registry.direct_edges(src, dst) if len(path) == 1 else []
        others = [t for t in dict.fromkeys(index(tools, tool_name(s.backend)) for s in direct if s.intent == path[0].intent) if t not in used]
        # [quality, tools used, tools it can fall back to, formats in between]
        row[dst] = [index(qualities, quality_label(engine._worst_lossiness(path))), used, others, steps]
    if row:
        routes[src] = row

out = SITE / "src" / "data"
out.mkdir(parents=True, exist_ok=True)
stats = {"version": morph.__version__, "formats": len(registry.all_formats()), "direct": len(specs), "pairs": sum(map(len, routes.values()))}
(out / "formats.json").write_text(json.dumps({
    "stats": stats, "kinds": kinds, "names": {f: describe(f) for f in order},
    "suggested": {f: recommended_targets(f, set(routes[f])) for f in routes},
}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
(out / "routes.json").write_text(json.dumps({"tools": tools, "qualities": qualities, "routes": routes}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(stats, {p.name: p.stat().st_size // 1024 for p in out.glob("*.json")}, [(k["id"], len(k["formats"])) for k in kinds], qualities)
