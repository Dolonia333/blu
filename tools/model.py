#!/usr/bin/env python3
"""Turns a 3D model made in Meshy (a .glb file) into the light files that "In the round" loads.

  python tools/model.py path/to/red-cape.glb red-cape

A model comes out of Meshy at about 15 MB. This keeps the shape, packs the numbers tighter and makes
the pictures on it web-sized, which brings it to about 1 MB:
  site/m/NAME.js       the shape, as text
  site/m/NAME-0.webp   the color, then -1 how shiny it is, and -2 its fine relief

In Meshy, ask for about 20,000 faces and PBR textures. Start from a clean cut-out on a
plain background (tools/cutout.py), because Meshy models whatever it can see.

Needs: pip install -r tools/requirements-craft.txt
"""
import argparse
import base64
import io
import json
import struct
import sys
from pathlib import Path

import blu

KINDS = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDTHS = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def read(path):
    """The first mesh of a .glb: points, where each sits on the picture, triangles, and the pictures."""
    import numpy as np
    from PIL import Image
    raw = path.read_bytes()
    if raw[:4] != b'glTF':
        sys.exit(f'{path} is not a .glb file.')
    size = struct.unpack_from('<I', raw, 12)[0]
    doc, body = json.loads(raw[20:20 + size]), raw[28 + size:]
    if 'KHR_draco_mesh_compression' in doc.get('extensionsUsed', []):
        sys.exit('This model is Draco-compressed. Export it from Meshy again without compression.')

    def numbers(i):
        a = doc['accessors'][i]
        v, kind, wide = doc['bufferViews'][a['bufferView']], np.dtype(KINDS[a['componentType']]), WIDTHS[a['type']]
        start, step = v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride') or kind.itemsize * wide
        rows = np.lib.stride_tricks.as_strided(np.frombuffer(body, 'u1', offset=start)[:step * (a['count'] - 1) + kind.itemsize * wide], (a['count'], kind.itemsize * wide), (step, 1))
        return np.frombuffer(rows.tobytes(), kind).reshape(-1, wide)

    if sum(len(m['primitives']) for m in doc['meshes']) > 1:
        print('This model has several parts, and only the first one is used. Join them in Blender first if something is missing.')
    shape = doc['meshes'][0]['primitives'][0]
    points = numbers(shape['attributes']['POSITION']).astype(np.float64)
    for node in doc['nodes']:  # Meshy may leave the model turned or scaled
        if node.get('mesh') == 0:
            x, y, z, w = node.get('rotation', [0, 0, 0, 1])
            turn = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
            points = points * node.get('scale', [1, 1, 1]) @ turn.T + node.get('translation', [0, 0, 0])
    look = (doc.get('materials') or [{}])[shape.get('material', 0)]

    def picture(t):
        if not t:
            return None
        tex = doc['textures'][t['index']]
        i = tex.get('source', tex.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))
        v = doc['bufferViews'][doc['images'][i]['bufferView']]
        return Image.open(io.BytesIO(body[v.get('byteOffset', 0):][:v['byteLength']])).convert('RGB')
    pbr = look.get('pbrMetallicRoughness', {})
    where = numbers(shape['attributes']['TEXCOORD_0']).astype(np.float64)
    return points, where, numbers(shape['indices']).reshape(-1, 3).astype(np.int64), picture(pbr.get('baseColorTexture')), picture(pbr.get('metallicRoughnessTexture')), picture(look.get('normalTexture'))


def smooth(points, faces):
    """Which way each point faces, averaged over the faces that meet there."""
    import numpy as np
    _, same = np.unique(np.round(points * 1e5).astype(np.int64), axis=0, return_inverse=True)
    same = same.ravel()
    face = np.cross(points[faces[:, 1]] - points[faces[:, 0]], points[faces[:, 2]] - points[faces[:, 0]])
    total = np.zeros((same.max() + 1, 3))
    for k in range(3):
        np.add.at(total, same[faces[:, k]], face)
    return (total / np.maximum(np.linalg.norm(total, axis=1, keepdims=True), 1e-12))[same]


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('file', type=Path)
    p.add_argument('name')
    p.add_argument('--detail', type=int, default=2048, help='size of the color picture in pixels. 1024 is enough for plain cloth')
    p.add_argument('--both-sides', action='store_true', help='show the inside too, for skirts and open jackets')
    a = p.parse_args()
    try:
        import numpy as np
    except ImportError as e:
        sys.exit(f'This needs more packages ({e.name}). Run: pip install -r tools/requirements-craft.txt')
    from PIL import Image

    points, where, faces, color, shine, relief = read(a.file)
    if len(faces) > 80000:
        print(f'It has {len(faces):,} faces, which is heavy for a phone. Use Remesh in Meshy to bring it to about 20,000.')
    normal, middle = smooth(points, faces), (points.min(0) + points.max(0)) / 2
    half = (points.max(0) - points.min(0)).max() / 2

    out, views, items = bytearray(), [], []

    def pack(values, kind, code, shape, target, **more):
        while len(out) % 4:
            out.append(0)
        rows = np.asarray(values).astype(kind)
        wide = rows.shape[1] if rows.ndim > 1 else 1
        gap = -(rows.itemsize * wide) % 4 if rows.ndim > 1 else 0  # each row starts on a multiple of four
        raw = np.pad(np.frombuffer(rows.tobytes(), 'u1').reshape(len(rows), -1), ((0, 0), (0, gap))).tobytes()
        views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(raw), 'target': target, **({'byteStride': rows.itemsize * wide + gap} if rows.ndim > 1 else {})})
        out.extend(raw)
        items.append({'bufferView': len(views) - 1, 'componentType': code, 'count': len(rows), 'type': shape, **more})
        return len(items) - 1

    at = np.round((points - middle) / half * 32767).clip(-32767, 32767)
    parts = {'POSITION': pack(at, '<i2', 5122, 'VEC3', 34962, normalized=True, min=[float(v) / 32767 for v in at.min(0)], max=[float(v) / 32767 for v in at.max(0)]),
             'NORMAL': pack(np.round(normal * 127), 'i1', 5120, 'VEC3', 34962, normalized=True),
             'TEXCOORD_0': pack(np.round(where.clip(0, 1) * 65535), '<u2', 5123, 'VEC2', 34962, normalized=True)}
    small = len(points) < 65535
    order = pack(faces.ravel(), '<u2' if small else '<u4', 5123 if small else 5125, 'SCALAR', 34963)

    images, total = [], 0
    for picture, size, quality in ((color, a.detail, 82), (shine, 512, 70), (relief, 1024, 78)):
        if picture is None:
            images.append(None)
            continue
        file = blu.SITE / 'm' / f'{a.name}-{sum(i is not None for i in images)}.webp'
        picture.resize((min(size, picture.width),) * 2, Image.LANCZOS).save(file, quality=quality, method=6)
        images.append(file.name)
        total += file.stat().st_size
    used = [i for i in images if i]
    tex = lambda i: {'index': used.index(images[i])}
    material = {'name': a.name, 'doubleSided': a.both_sides, 'pbrMetallicRoughness': {'roughnessFactor': 1, 'metallicFactor': 1 if images[1] else 0}}
    if images[0]:
        material['pbrMetallicRoughness']['baseColorTexture'] = tex(0)
    if images[1]:
        material['pbrMetallicRoughness']['metallicRoughnessTexture'] = tex(1)
    if images[2]:
        material['normalTexture'] = tex(2)
    while len(out) % 4:
        out.append(0)
    needs = ['KHR_mesh_quantization', 'EXT_texture_webp']
    doc = {'asset': {'version': '2.0', 'generator': 'BLU tools/model.py'}, 'extensionsUsed': needs, 'extensionsRequired': needs, 'scene': 0, 'scenes': [{'nodes': [0]}],
           'nodes': [{'name': a.name, 'mesh': 0, 'translation': [float(v) for v in middle], 'scale': [float(half)] * 3}],
           'meshes': [{'name': a.name, 'primitives': [{'attributes': parts, 'indices': order, 'material': 0}]}], 'materials': [material],
           'accessors': items, 'bufferViews': views, 'buffers': [{'byteLength': len(out)}],
           'textures': [{'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(len(used))],
           'images': [{'uri': f} for f in used], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]}
    head = json.dumps(doc, separators=(',', ':')).encode()
    head += b' ' * (-len(head) % 4)
    glb = struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(out)) + struct.pack('<I4s', len(head), b'JSON') + head + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)
    # as text inside a script, because some hosts refuse to send .glb files
    text = f'export default "{base64.b64encode(glb).decode()}";\n'
    blu.write(blu.SITE / 'm' / f'{a.name}.js', text)

    print(f'Saved site/m/{a.name}.js and {len(used)} pictures: {len(faces):,} faces, {(total + len(text)) / 1e6:.1f} MB, from {a.file.stat().st_size / 1e6:.1f} MB.')
    print('Add it to source/round.json, with a small picture of it (a cut-out works) as its thumb:')
    print(f'  {{ "model": "{a.name}", "photo": "the photo it is in", "name": "The ...", "text": "One line about it.", "thumb": "cut/{a.name}.webp" }}')
    print('Then: python tools/blu.py build, and python tools/shots.py --page round')


if __name__ == '__main__':
    main()
