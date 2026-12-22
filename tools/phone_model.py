"""The craft for phones: the same model with smaller pictures on it (their screen draws it about 800 pixels wide).

Usage: python3 tools/phone_model.py            reads assets/models/feisar_fx350.glb, writes feisar_fx350-phone.glb beside it
"""
import io
import json
import os
import struct

from PIL import Image

HERE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "models")
raw = open(os.path.join(HERE, "feisar_fx350.glb"), "rb").read()
size = struct.unpack_from("<I", raw, 12)[0]
gltf = json.loads(raw[20:20 + size])
data = raw[20 + size + 8:]

pictures = {im["bufferView"]: im for im in gltf["images"]}
out = b""
for i, view in enumerate(gltf["bufferViews"]):
    start = view.get("byteOffset", 0)
    part = data[start:start + view["byteLength"]]
    if i in pictures:
        im = Image.open(io.BytesIO(part))
        limit = 2048 if "basecolor" in pictures[i].get("name", "").lower() else 1024
        if max(im.size) > limit:
            im = im.resize((round(im.width * limit / max(im.size)), round(im.height * limit / max(im.size))), Image.LANCZOS)
            buf = io.BytesIO()
            im.save(buf, "WEBP", quality=84, method=6)
            part = buf.getvalue()
            pictures[i]["mimeType"] = "image/webp"
        print(f"{pictures[i].get('name')}: {im.size}, {len(part) // 1024} KB")
    out += b"\0" * (-len(out) % 4)
    view["byteOffset"], view["byteLength"] = len(out), len(part)
    out += part
out += b"\0" * (-len(out) % 4)
gltf["buffers"][0]["byteLength"] = len(out)
text = json.dumps(gltf, separators=(",", ":")).encode()
text += b" " * (-len(text) % 4)
name = os.path.join(HERE, "feisar_fx350-phone.glb")
with open(name, "wb") as f:
    f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(text) + 8 + len(out)))
    f.write(struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(out), 0x004E4942) + out)
print(name, os.path.getsize(name) // 1024, "KB")
