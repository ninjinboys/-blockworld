"""Build the Als gar GLB from the shared Ostelgar rig and locally authored clips."""

import io
import json
from pathlib import Path
import struct
import subprocess

import numpy as np
from PIL import Image


HERE = Path(__file__).resolve().parent
SOURCE = HERE.parents[1] / "ironjaw" / "ironjaw-motion.glb"
OUTPUT = HERE.parent / "alsgar.glb"


def recolor(image, index):
    value = np.array(image.convert("L"), dtype=np.float32)
    if index == 0:
        # Preserve the baked mouth cavity and the separately painted tooth and claw highlights.
        colors = [(1, 24, 20, 18), (7, 69, 64, 61), (12, 106, 108, 104),
                  (15, 131, 134, 128), (22, 163, 165, 155),
                  (44, 174, 164, 144), (85, 204, 189, 156), (110, 229, 214, 183)]
    elif index == 3:
        # Bone armor has pale worn faces, cool recessed pores and warmer old scars.
        colors = [(6, 83, 78, 74), (12, 119, 123, 122), (16, 151, 161, 166),
                  (21, 181, 193, 197), (25, 202, 213, 214), (29, 221, 225, 217)]
    else:
        source = np.asarray(image.convert("RGBA"))
        value = source[:, :, 2].astype(np.float32)
        colors = [(0, 0, 0, 0), (50, 77, 35, 6), (114, 186, 105, 22),
                  (200, 255, 216, 122), (255, 255, 246, 204)]

    stops, *channels = zip(*colors)
    result = [np.interp(value, stops, channel).astype(np.uint8) for channel in channels]
    if index == 6:
        result.append(source[:, :, 3])
    return Image.fromarray(np.stack(result, axis=-1))


def main():
    original = SOURCE.read_bytes()
    size = struct.unpack_from("<I", original, 12)[0]
    model = json.loads(original[20 : 20 + size])
    source = original[28 + size :]
    payload = bytearray()
    filenames = {
        0: "Grey-white skin and ivory teeth",
        3: "Silver bone plates",
        6: "Gold-white light in armor seams",
    }
    images = {image["bufferView"]: i for i, image in enumerate(model["images"])}
    for index, view in enumerate(model["bufferViews"]):
        offset = view.get("byteOffset", 0)
        data = source[offset : offset + view["byteLength"]]
        image_index = images.get(index)
        if image_index in filenames:
            image = model["images"][image_index]
            output = io.BytesIO()
            format_name = "JPEG" if image["mimeType"] == "image/jpeg" else "PNG"
            recolor(Image.open(io.BytesIO(data)), image_index).save(output, format=format_name, quality=94)
            data = output.getvalue()
            image["name"] = filenames[image_index]
        payload.extend(b"\0" * (-len(payload) % 4))
        view.update(byteOffset=len(payload), byteLength=len(data))
        payload.extend(data)

    iris, skin, socket, pupil, armor, seams = model["materials"]
    iris["name"] = "Als gar | golden iris"
    iris["pbrMetallicRoughness"]["baseColorFactor"] = [.68, .31, .046, 1]
    iris["emissiveFactor"] = [.15, .062, .006]
    skin["name"] = "Als gar | grey-white hide, ivory teeth and claws"
    socket["name"] = "Als gar | eye socket"
    pupil["name"] = "Als gar | pupil"
    armor["name"] = "Als gar | silver bone armor"
    armor["pbrMetallicRoughness"]["metallicFactor"] = .055
    seams["name"] = "Als gar | light in armor seams"
    seams["pbrMetallicRoughness"]["baseColorFactor"] = [1, .84, .49, 1]
    seams["emissiveFactor"] = [1, .86, .59]
    seams["extensions"]["KHR_materials_emissive_strength"]["emissiveStrength"] = .42
    for collection in ("nodes", "skins", "meshes"):
        for entry in model[collection]:
            if entry.get("name", "").startswith("Ironjaw"):
                entry["name"] = entry["name"].replace("Ironjaw", "Als gar", 1)
    model["asset"]["generator"] = "GRAND HUNT Als gar asset build"
    model["scenes"][0]["name"] = "Als gar"
    model["buffers"][0]["byteLength"] = len(payload)
    document = json.dumps(model, ensure_ascii=False, separators=(",", ":")).encode()
    document += b" " * (-len(document) % 4)
    payload.extend(b"\0" * (-len(payload) % 4))
    OUTPUT.write_bytes(
        struct.pack("<4sIIII", b"glTF", 2, 28 + len(document) + len(payload), len(document), 0x4E4F534A)
        + document + struct.pack("<II", len(payload), 0x004E4942) + payload
    )
    subprocess.run(["node", str(HERE / "bake-motions.mjs"), str(OUTPUT)], check=True)


if __name__ == "__main__":
    main()
