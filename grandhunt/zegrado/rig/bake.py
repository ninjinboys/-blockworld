"""Set up Zegrado's skeletal skin and bake the motion clips into its GLB.

Usage: python bake.py model.glb output.glb [--reference upright-vertices.npy]
The optional reference supplies the original sculpt coordinates in the current
vertex order when binding the mesh. A GLB with the current rig keeps its weights.
"""

import argparse
from copy import deepcopy
from itertools import product
import json
from pathlib import Path
import struct

import numpy as np
from scipy.sparse import coo_matrix
from scipy.spatial.transform import Rotation

from clips import CLIPS, JOINTS, LEGS, PIVOTS, REST_OFFSETS, ease, frame, transform


TYPES = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
COMPONENTS = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
BONE = {key: idx for idx, key in enumerate(JOINTS)}
AXIAL = (
    ("Tail5", -1.060), ("Tail4", -.854), ("Tail3", -.621),
    ("Tail2", -.381), ("Tail1", -.153), ("Pelvis", .121),
    ("Chest", .494), ("NeckBase", .804), ("Neck", 1.062), ("Head", 1.271),
)


class Glb:
    def __init__(self, path, *, append=False):
        payload = path.read_bytes()
        magic, version, size, json_size = struct.unpack_from("<4sIII", payload)
        if (magic, version, size) != (b"glTF", 2, len(payload)):
            raise ValueError("Expected a glTF 2 binary")
        self.original = json.loads(payload[20:20+json_size])
        self.binary = payload[28+json_size:]
        self.copies = {}
        if append:
            self.doc = deepcopy(self.original)
            self.buffer = bytearray(self.binary)
            return
        self.doc = {name: deepcopy(self.original[name]) for name in (
            "asset", "materials", "textures", "samplers", "images", "extensionsUsed"
        ) if name in self.original}
        self.doc.update(bufferViews=[], accessors=[])
        self.buffer = bytearray()
        for image in self.doc["images"]:
            image["bufferView"] = self.copy_view(image["bufferView"])

    def read(self, index):
        acc = self.original["accessors"][index]
        view = self.original["bufferViews"][acc["bufferView"]]
        columns = TYPES[acc["type"]]
        dtype = np.dtype(COMPONENTS[acc["componentType"]])
        return np.ndarray(
            (acc["count"], columns), dtype=dtype, buffer=self.binary,
            offset=view.get("byteOffset", 0)+acc.get("byteOffset", 0),
            strides=(view.get("byteStride", columns*dtype.itemsize),dtype.itemsize),
        ).copy()

    def block(self, payload, target=None):
        index = len(self.doc["bufferViews"])
        view = {"buffer": 0, "byteOffset": len(self.buffer), "byteLength": len(payload)}
        if target:
            view["target"] = target
        self.doc["bufferViews"].append(view)
        self.buffer.extend(payload)
        self.buffer.extend(bytes(-len(self.buffer) % 4))
        return index

    def copy_view(self, index):
        view = self.original["bufferViews"][index]
        start = view.get("byteOffset", 0)
        copy = self.block(self.binary[start:start+view["byteLength"]],view.get("target"))
        if "byteStride" in view:
            self.doc["bufferViews"][copy]["byteStride"] = view["byteStride"]
        return copy

    def replace_image(self, index, payload):
        view = self.doc["bufferViews"][self.doc["images"][index]["bufferView"]]
        start = view.get("byteOffset", 0)
        end = start + (view["byteLength"] + 3) // 4 * 4
        replacement = payload + bytes(-len(payload) % 4)
        shift = len(replacement) - (end - start)
        self.buffer[start:end] = replacement
        view["byteLength"] = len(payload)
        for other in self.doc["bufferViews"]:
            if other.get("byteOffset", 0) >= end:
                other["byteOffset"] += shift

    def accessor(self, spec):
        idx = len(self.doc["accessors"])
        self.doc["accessors"].append(spec)
        return idx

    def copy(self, index):
        if index not in self.copies:
            spec = dict(self.original["accessors"][index])
            spec["bufferView"] = self.copy_view(spec["bufferView"])
            self.copies[index] = self.accessor(spec)
        return self.copies[index]

    def add(self, data, kind, component=5126, target=None, bounds=False, normalized=False):
        array = np.asarray(data, dtype=COMPONENTS[component], order="C").reshape(-1,TYPES[kind])
        fields = {"bufferView": self.block(array.tobytes(),target), "componentType":component,
                  "count":len(array), "type":kind}
        if bounds:
            fields.update(min=array.min(axis=0).tolist(),max=array.max(axis=0).tolist())
        if normalized:
            fields["normalized"] = True
        return self.accessor(fields)

    def write(self, path):
        self.doc["asset"]["generator"] = "GRAND HUNT | Zegrado motion rig"
        self.doc["buffers"] = [{"byteLength":len(self.buffer)}]
        doc = json.dumps(self.doc,separators=(",",":"),ensure_ascii=False).encode()
        doc += b" "*(-len(doc)%4)
        header = struct.pack("<4sII",b"glTF",2,28+len(doc)+len(self.buffer))
        with path.open("wb") as stream:
            stream.write(header)
            stream.write(struct.pack("<I4s",len(doc),b"JSON"))
            stream.write(doc)
            stream.write(struct.pack("<I4s",len(self.buffer),b"BIN\0"))
            stream.write(self.buffer)


def axial_weights(p):
    z = p[:,2]
    weights = np.zeros((len(p),len(JOINTS)))
    remaining = np.ones(len(p))
    for (bone, low), (_, high) in zip(AXIAL, AXIAL[1:]):
        next_bone = ease(low, high, z)
        weights[:,BONE[bone]] = remaining*(1-next_bone)
        remaining *= next_bone
    weights[:,BONE["Head"]] = remaining
    return weights


def bind_jaw(p, reference):
    x,y,z = p.T
    if reference is None:
        jaw = ease(1.275,1.402,z)*(1-ease(-.195,-.145,y))*(1-ease(.081,.125,abs(x)))
        return np.zeros(len(p)),jaw
    sx,sy,sz = reference.T
    rim = -np.arctan2(sy-.390,sz-.655)
    jaw = (
        ease(.28,.73,rim)*ease(.607,.683,sz)*ease(.115,.178,sy)
        * (1-ease(.359,.386,sy))
    )
    head = ease(.481,.663,sz)*ease(.293,.413,sy)
    return head,jaw


def limb_masks(p, reference):
    x,y,z = p.T
    ax = abs(x)
    full_fore = ease(.215,.302,ax)*ease(.396,.527,z)*(1-ease(-.485,-.427,y))
    full_hind = ease(.155,.254,ax)*(1-ease(.300,.403,z))*(1-ease(-.489,-.425,y))
    full_hind *= ease(-.270,-.106,z)
    if reference is None:
        fore = ease(.136,.242,ax)*ease(.341,.478,z)*(1-ease(-.229,-.130,y))
        hind = ease(.123,.213,ax)*(1-ease(.265,.382,z))*(1-ease(-.263,-.169,y))
        hind *= ease(-.252,-.096,z)
    else:
        sx,sy,sz = reference.T
        fore = ease(.103,.243,abs(sx))*ease(.268,.421,sz)*(1-ease(-.163,-.048,sy))
        hind = (
            ease(.113,.239,abs(sx))*(1-ease(.236,.364,sz))
            * (1-ease(-.251,-.155,sy))*ease(-.337,-.204,sz)
        )
    fore,hind = np.maximum(full_fore,fore),np.maximum(full_hind,hind)
    normalization = np.maximum(1,fore+hind)
    return fore/normalization,hind/normalization


def limb_weights(points, chain, pad_start, pad_end):
    shoulder, knee, ankle, digits = (PIVOTS[bone] for bone in chain)
    upper = knee - shoulder
    lower = ankle - knee
    # Blend through a cross-section of the bent limb at the actual joint.
    hinge = upper / np.linalg.norm(upper) + lower / np.linalg.norm(lower)
    hinge /= np.linalg.norm(hinge)
    shin = ease(-.055, .048, (points - knee) @ hinge)
    pad = 1 - ease(pad_start, pad_end, points[:, 1])
    toe_axis = digits - ankle
    toe_axis /= np.linalg.norm(toe_axis)
    toes = ease(-.030, .045, (points - digits) @ toe_axis)
    toes *= 1 - ease(-.582, -.534, points[:, 1])
    return ((1 - shin) * (1 - pad), shin * (1 - pad), pad * (1 - toes), pad * toes)


def welded_weights(p, faces, reference):
    weld, orig, lookup = np.unique(p,axis=0,return_index=True,return_inverse=True)
    source = reference[orig] if reference is not None else None
    weights = axial_weights(weld)
    head_rigid, jaw = bind_jaw(weld,source)
    weights *= (1-head_rigid)[:,None]
    weights[:,BONE["Head"]] += head_rigid
    weights *= (1-jaw)[:,None]
    weights[:,BONE["Jaw"]] += jaw

    fore,hind = limb_masks(weld,source)
    weights *= (1-fore-hind)[:,None]
    for side, sign in (("L",-1),("R",1)):
        window = weld[:, 0] * sign >= (0 if sign == 1 else np.finfo("f4").eps)
        for family, mix, pad_start, pad_end in (
            ("Fore", fore, -.599, -.530),
            ("Hind", hind, -.603, -.531),
        ):
            chain = LEGS[family + side]
            for bone, factor in zip(chain, limb_weights(weld, chain, pad_start, pad_end), strict=True):
                weights[:, BONE[bone]] += window * mix * factor

    # Smooth across the actual shared surface, including split UV vertices.
    tri=lookup[faces]
    edge=np.concatenate((tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]))
    edge=np.unique(np.concatenate([edge,edge[:,::-1]]),axis=0)
    degree=np.bincount(edge[:,0],minlength=len(weld))
    neighbors=coo_matrix((1/degree[edge[:,0]],edge.T),shape=(len(weld),len(weld))).tocsr()
    blend=.37*(1-ease(.73,.985,weights.max(axis=1)))
    for _ in range(5):
        weights += blend[:,None]*(neighbors @ weights - weights)
    return weights[lookup]


def encode_weights(weights):
    joint = np.argsort(-weights,axis=1,kind="stable")[:,:4]
    chosen = np.take_along_axis(weights,joint,axis=1)
    chosen /= chosen.sum(axis=1,keepdims=True)
    packed = np.floor(chosen*65535).astype(np.uint16)
    packed[:,0] += (65535-packed.sum(axis=1)).astype(np.uint16)
    joint[packed==0] = 0
    return joint.astype(np.uint8),packed


def add_skin(glb, attr, joint, weight):
    attr["JOINTS_0"] = glb.add(joint,"VEC4",component=5121,target=34962)
    attr["WEIGHTS_0"] = glb.add(weight,"VEC4",component=5123,target=34962,normalized=True)


def find_soles(points, joint, weight):
    soles = {}
    for key, (_, _, foot, toes) in LEGS.items():
        toe_joint = joint == BONE[toes]
        pad_weight = (weight * ((joint == BONE[foot]) | toe_joint)).sum(axis=1)
        is_sole = (pad_weight > 65000) & (points[:, 1] < -.58)
        if is_sole.sum() < 10:
            raise ValueError(f"Missing weight-bearing pad for {key}")
        support = points[is_sole] - PIVOTS[foot]
        toe_weight = (weight[is_sole] * toe_joint[is_sole]).sum(axis=1) / pad_weight[is_sole]
        pad = np.unique(np.column_stack((support, toe_weight)), axis=0)
        soles[key] = pad[:, :3], pad[:, 3:]
    return soles


def skeleton(glb, mesh_count, extras):
    nodes = glb.doc["nodes"]
    bones = {}
    for name in JOINTS:
        bones[name]=len(nodes)
        nodes.append({"name":name,"translation":REST_OFFSETS[name].tolist()})
    for name,(parent,_) in JOINTS.items():
        if parent:
            nodes[bones[parent]].setdefault("children",[]).append(bones[name])

    def marker(name, parent, at):
        nodes[bones[parent]].setdefault("children",[]).append(len(nodes))
        nodes.append({"name":name,"translation":(np.asarray(at)-PIVOTS[parent]).tolist()})

    marker("Muzzle","Head",(0.,-.129,1.553))
    marker("LowerMuzzle","Jaw",(0.,-.175,1.515))
    marker("FinTip","Tail5",(0.,-.433,-1.168))
    for i,(parent,at) in enumerate((
        ("Head",(0., .020, 1.318)), ("Neck",(0.,-.016,1.054)),
        ("NeckBase",(0.,-.075,.831)), ("Chest",(0.,-.031,.543)),
        ("Chest",(0.,-.046,.303)), ("Pelvis",(0.,-.155,.089)),
        ("Tail1",(.005,-.208,-.189)), ("Tail2",(.022,-.274,-.402)),
        ("Tail3",(-.028,-.321,-.622)), ("Tail4",(-.050,-.359,-.849)),
        ("Tail5",(-.024,-.383,-1.010)),
    )):
        marker(f"Organ{i}",parent,at)
    for key,(x,z,_,_) in zip(LEGS,extras["footprints"],strict=True):
        marker("Contact"+key, LEGS[key][2], (x,-.655,z))

    matrices = np.stack([transform(-PIVOTS[name]).T for name in JOINTS])
    glb.doc["skins"] = [{
        "name":"Zegrado", "skeleton":bones["Root"], "joints":list(bones.values()),
        "inverseBindMatrices":glb.add(matrices,"MAT4"),
    }]
    glb.doc["scenes"] = [{"nodes":[*range(mesh_count),bones["Root"]],"extras":extras}]
    glb.doc["scene"] = 0
    return bones


def sample_extent(frames, points, joints, weights):
    directions=np.array([d for d in product((-1,0,1),repeat=3) if d!=(0,0,0)])
    offsets=np.stack(list(PIVOTS.values()))
    extrema=np.empty((len(directions),3))
    support=np.full(len(directions),-np.inf)
    for t in np.unique(np.r_[np.arange(0,len(frames),4),len(frames)-1]):
        world=frames[t].copy()
        for i, (parent, _) in enumerate(JOINTS.values()):
            if parent:
                world[i]=world[BONE[parent]] @ world[i]
        rotation=world[:,:3,:3]
        translation=world[:,:3,3]-np.einsum("nij,nj->ni",rotation,offsets)
        posed=(np.einsum("nkij,nj->nki",rotation[joints],points)+translation[joints])
        surface=np.sum(posed*weights[:,:,None],axis=1)
        projected=surface@directions.T
        sample=projected.argmax(axis=0)
        farthest=projected[sample,np.arange(len(directions))]
        update=farthest>support
        extrema[update]=surface[sample[update]]
        support[update]=farthest[update]
    return np.unique(np.round(extrema,4),axis=0).tolist()


def bake_clips(glb, bones, soles, p, joints, weights):
    animations=[]
    extent={}
    samples=np.unique(np.r_[np.arange(0,len(p),17),p.argmin(axis=0),p.argmax(axis=0)])
    for name,(duration,pose_curve) in CLIPS.items():
        time=np.linspace(0,duration,int(np.ceil(duration*30))+1,dtype=np.float32)
        frames=np.stack([frame(pose_curve(float(t)),soles) for t in time])
        channels,samplers=[],[]
        clock=glb.add(time,"SCALAR",bounds=True)
        for i,joint in enumerate(JOINTS):
            movement=frames[:,i,:3,3]
            rotation=Rotation.from_matrix(frames[:,i,:3,:3]).as_quat()
            for j in range(1,len(rotation)):
                if rotation[j] @ rotation[j-1] < 0:
                    rotation[j] = -rotation[j]
            for kind, path, values, rest in (
                ("VEC3","translation",movement,REST_OFFSETS[joint]),
                ("VEC4","rotation",rotation,(0.,0.,0.,1.)),
            ):
                if np.allclose(values,rest,atol=1e-7):
                    continue
                channels.append({"sampler":len(samplers),"target":{"node":bones[joint],"path":path}})
                samplers.append({"input":clock,"output":glb.add(values,kind),"interpolation":"LINEAR"})
        animations.append({"name":name,"samplers":samplers,"channels":channels})
        extent[name]=sample_extent(frames,p[samples],joints[samples],weights[samples]/65535.)
        print(f"{name:16} {duration:4.2f} s, {len(samplers)} tracks",flush=True)
    glb.doc["animations"]=animations
    glb.doc["scenes"][0]["extras"]["motionBounds"]=extent


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("--reference",type=Path)
    args=parser.parse_args()
    glb=Glb(args.model)
    skin=glb.original["meshes"][0]["primitives"][0]
    attrib=skin["attributes"]
    p=glb.read(attrib["POSITION"])
    faces=glb.read(skin["indices"]).reshape(-1,3)
    original_skins = glb.original.get("skins", [])
    joint_names = [glb.original["nodes"][i].get("name") for i in original_skins[0]["joints"]] if original_skins else []
    reuse_weights = "JOINTS_0" in attrib and joint_names == list(JOINTS)
    if reuse_weights:
        joint,weight=(glb.read(attrib[key]) for key in ("JOINTS_0","WEIGHTS_0"))
    else:
        source=np.load(args.reference) if args.reference else None
        if source is not None and source.shape!=p.shape:
            raise ValueError("Reference and skin must share the same vertex order")
        joint,weight=encode_weights(welded_weights(p,faces,source))
    meshes,nodes=[],[]
    for i,mesh in enumerate(glb.original["meshes"]):
        parts=[]
        for j, original in enumerate(mesh["primitives"]):
            attr={
                name:glb.copy(acc) for name,acc in original["attributes"].items()
                if name not in ("JOINTS_0","WEIGHTS_0")
            }
            if i == j == 0:
                add_skin(glb,attr,joint,weight)
            elif reuse_weights and "JOINTS_0" in original["attributes"]:
                for name in ("JOINTS_0", "WEIGHTS_0"):
                    attr[name] = glb.copy(original["attributes"][name])
            else:
                count=glb.original["accessors"][original["attributes"]["POSITION"]]["count"]
                rj=np.zeros((count,4),dtype=np.uint8)
                rw=np.zeros_like(rj,dtype=np.uint16)
                rj[:,0],rw[:,0]=BONE["Head"],65535
                add_skin(glb,attr,rj,rw)
            parts.append({"attributes":attr,"indices":glb.copy(original["indices"]),
                          "material":original["material"]})
        meshes.append({"name":mesh["name"],"primitives":parts})
        nodes.append({"name":mesh["name"],"mesh":i,"skin":0})
    glb.doc.update(nodes=nodes,meshes=meshes)
    extras=glb.original["scenes"][glb.original.get("scene",0)]["extras"]
    bones=skeleton(glb,len(meshes),extras)
    bake_clips(glb,bones,find_soles(p,joint,weight),p,joint,weight)
    glb.write(args.output)


if __name__=="__main__":
    main()
