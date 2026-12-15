"""Blender 5.3, background mode. Build a six-second swimming cycle for the CC0
Grab3D humpback. Run in a new Blender process with an input and output .glb.
The optional third path writes a portable .blend with the armature and keys.
"""
import math
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).parent))
from wildlife_rig import WildlifeRig, smooth
from rorqual import HINGE, mouth

whale = WildlifeRig("Megaptera novaeangliae", "Megaptera", "Humpback")
body = whale.body
assert abs(body.dimensions.y - 14) < 0.1, "Use Grab3D's original 14 m humpback model"

# Preserve UV islands and tubercles around the leading edges.
reduce = body.modifiers.new(name="Web silhouette", type='DECIMATE')
reduce.ratio = 56200 / len(body.data.polygons)
reduce.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=reduce.name)

oral_weights = mouth(body)
bone = whale.begin()
bone("Chest", (0, -2.6, 2.45), (0, 0, 2.075))
bone("Head", (0, -2.6, 2.45), (0, -6.86, 3.3), "Chest")
bone("Mandible", HINGE, (0, -6.834, 3.491), "Head")
bone("Throat", (0, -1.434, 1.126), (0, -4.29, 1.91), "Chest")
bone("Gular", (0, -3.217, 1.737), (0, -5.974, 2.752), "Chest")
spine = ["Lumbar", "Tail.A", "Tail.B", "Peduncle", "Flukes"]
axis = [(0, 2.075), (1.51, 2.018), (3.15, 2.014), (4.72, 2.205), (6.02, 2.817), (6.91, 3.65)]
for i, name in enumerate(spine):
    bone(name, (0, *axis[i]), (0, *axis[i+1]), spine[i-1] if i else "Chest")

for sign, side in ((-1, ".L"), (1, ".R")):
    shoulder = (sign * 1.07, -2.175, 1.663)
    wrist = (sign * 2.48, -1.963, .861)
    tip = (sign * 4.1, -1.12, .128)
    bone("Pectoral"+side, shoulder, wrist, "Chest")
    bone("Wrist"+side, wrist, tip, "Pectoral"+side)
groups = whale.bind()

# Per-vertex envelopes across each peduncle segment and the feeding apparatus.
# A separate shoulder mask keeps the upward pectoral stroke off the ribs.
for v in body.data.vertices:
    x, y, z = v.co
    side = ".L" if x < 0 else ".R"
    # Entire serrated trailing edges move together, right to the tips.
    arm = smooth(1.186, 1.686, abs(x)) * (1.-smooth(-.54, .12, y)) * smooth(-3.85, -2.76, y)
    arm *= max(smooth(1.255, 1.578, abs(x)), 1.-smooth(1.68, 2.28, z))
    wrist = smooth(2.04, 3.064, abs(x))
    if arm > 0:
        groups["Pectoral"+side].add([v.index], arm*(1-wrist), 'REPLACE')
        if wrist > 0:
            groups["Wrist"+side].add([v.index], arm*wrist, 'REPLACE')
    jaw, pouch, gular, cheek = oral_weights(v)
    # Let the outer margin move with the pectoral fin, leaving the
    # expansion on the chest side of the shoulder joint.
    if arm > 0:
        pouch *= 1 - arm
        gular *= 1 - arm
    if jaw > .00001:
        groups["Mandible"].add([v.index], jaw, 'REPLACE')
    if pouch > .00001:
        groups["Throat"].add([v.index], pouch, 'REPLACE')
    if gular > .00001:
        groups["Gular"].add([v.index], gular, 'REPLACE')
    weight = max(0., 1.-arm-jaw-pouch-gular)
    weights = [("Head", (1.-smooth(-3.56, -1.873, y))*(1.-.88*cheek))]
    for j in range(len(spine)-1, -1, -1):
        half = .68 if j != 4 else .463
        center = axis[j][0]
        weights.append((spine[j], smooth(center-half, center+half, y)))
    weights.append(("Chest", 1.))
    for group, fraction in weights:
        if fraction * weight > 0.00001:
            groups[group].add([v.index], fraction*weight, 'REPLACE')
        weight *= 1.-fraction
    # Match the four joint slots of the browser rig in the editable
    # model too, where the edge of a cheek overlaps the shoulder.
    if len(v.groups) > 4:
        influences = sorted(((link.weight, link.group) for link in v.groups), reverse=True)
        for _, index in influences[4:]:
            body.vertex_groups[index].remove([v.index])
        total = sum(w for w, _ in influences[:4])
        for w, index in influences[:4]:
            body.vertex_groups[index].add([v.index], w/total, 'REPLACE')

pose = whale.pose
# Two phase-lagged strokes per glide. The pectoral fins bank once while
# the tail beats twice, with a shallower recovery stroke.
for frame in range(1, 146, 3):
    a = math.tau*(frame-1)/144
    t = 2*a+.35
    pose("Chest", frame, .048+.027*math.sin(t+.62), .078*math.sin(a), .034*math.cos(a))
    pose("Head", frame, -.018*math.sin(t+.92))
    offsets = [-.027, -.043, -.083, -.148, -.25]
    for j, name in enumerate(spine):
        lag = t-.548*j
        pitch = [.087, .122, .155, .173, .359][j] * (math.sin(lag)+.089*math.sin(2*lag-.7))
        pose(name, frame, offsets[j]+pitch, .014*math.cos(lag), .022*math.cos(a-j*.46))
    for sign, side in ((-1, ".L"), (1, ".R")):
        phase = a+.49*sign
        bank = -.162-.371*math.sin(phase)
        pose("Pectoral"+side, frame, .081*math.cos(phase), sign*bank, sign*(.164+.145*math.cos(phase)))
        pose("Wrist"+side, frame, .045*math.sin(phase), -.079*sign*math.sin(phase-.58), .111*sign*math.cos(phase-.67))

whale.store(frames=144, step=3, length=14, center=2.13)
