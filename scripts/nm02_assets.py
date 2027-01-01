"""Repack verified Khronos mesh buffers with local flat PBR materials. See ASSET_LICENSES."""

import json
import struct
import sys
from hashlib import sha256
from pathlib import Path

SOURCES = {
    "SheenChair": "f0af2a2b102d28d540236306ae19f8fb36842df76bd38cf76f063f9bd2853399",
    "GlamVelvetSofa": "67202c74a1a33377771f162dc7fad612a6c9bd51ee15124c488e9851d9ac5266",
}


def repack(name, source):
    data = source.read_bytes()
    if sha256(data).hexdigest() != SOURCES[name]:
        raise ValueError("Unrecognized asset")
    n = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + n])
    payload = data[28 + n :]
    views = []
    accessors = []
    binary = bytearray()

    def copy(index):
        acc = dict(doc["accessors"][index])
        view = dict(doc["bufferViews"][acc["bufferView"]])
        at = view.get("byteOffset", 0) + acc.pop("byteOffset", 0)
        view["byteLength"] = (
            acc["count"]
            * ({5123: 2, 5125: 4, 5126: 4}[acc["componentType"]])
            * (3 if acc["type"] == "VEC3" else 1)
        )
        view["byteOffset"] = len(binary)
        binary.extend(payload[at : at + view["byteLength"]])
        binary.extend(bytes(-len(binary) % 4))
        acc["bufferView"] = len(views)
        views.append(view)
        accessors.append(acc)
        return len(accessors) - 1

    meshes = doc["meshes"][:3]
    nodes = doc["nodes"][:3]
    for mesh in meshes:
        for p in mesh["primitives"]:
            p.pop("extensions", None)
            p["material"] = 0 if "fabric" in mesh["name"] else 1
            p["indices"] = copy(p["indices"])
            p["attributes"] = {k: copy(p["attributes"][k]) for k in ("POSITION", "NORMAL")}
    fabric = [0.29, 0.22, 0.48, 1] if name == "SheenChair" else [0.11, 0.28, 0.18, 1]
    colors = [fabric, [0.27, 0.155, 0.08, 1]]
    out = {
        "asset": doc["asset"],
        "scene": 0,
        "scenes": [{"nodes": [0, 1, 2]}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": [
            {
                "pbrMetallicRoughness": {
                    "baseColorFactor": c,
                    "metallicFactor": 0,
                    "roughnessFactor": 0.78,
                }
            }
            for c in colors
        ],
        "bufferViews": views,
        "accessors": accessors,
        "buffers": [{"byteLength": len(binary)}],
    }
    header = json.dumps(out, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    target = Path("apps/web/public/lab") / (name + ".glb")
    target.parent.mkdir(exist_ok=True, parents=True)
    target.write_bytes(
        struct.pack("<4sIII4s", b"glTF", 2, 28 + len(header) + len(binary), len(header), b"JSON")
        + header
        + struct.pack("<I4s", len(binary), b"BIN\0")
        + binary
    )
    print(
        target,
        target.stat().st_size,
        sum(accessors[p["indices"]]["count"] // 3 for m in meshes for p in m["primitives"]),
    )


if __name__ == "__main__":
    for key in SOURCES:
        repack(key, Path(sys.argv[1]) / (key + ".glb"))
