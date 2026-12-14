"""Neutralise and rig Mint's CC0 bottlenose dolphin in Blender 5.3."""
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from wildlife_rig import WildlifeRig, smooth

dolphin = WildlifeRig("Tursiops truncatus", "Tursiops", "Dolphin")
body = dolphin.body
assert abs(body.dimensions.y - 1.897) < .001, "Use Mint's original bottlenose dolphin GLB"


def straighten(mesh):
    # The source was sculpted halfway through a downstroke. Take normal
    # sections along its centreline, retaining the arc length of the spine.
    # This avoids stretching the narrow, steeply inclined tail stock.
    stations = np.array([
        [-.58, -.358], [-.477, -.235], [-.422, -.176],
        [-.371, -.119], [-.306, -.065], [-.215, -.013],
        [-.107, .026], [.018, .055], [.134, .069],
        [.242, .068], [.32, .058], [.418, .037], [.56, .006],
    ])
    slopes = np.gradient(stations[:, 1], stations[:, 0])
    def section(x):
        k = np.clip(np.searchsorted(stations[:, 0], x) - 1, 0, len(slopes)-2)
        a, b = stations[k], stations[k+1]
        width = b[:, 0]-a[:, 0]
        u = (x-a[:, 0])/width
        rise = (b[:, 1]-a[:, 1])/width
        m, n = slopes[k], slopes[k+1]
        b2, b3 = 3*rise-2*m-n, m+n-2*rise
        return a[:, 1]+width*u*(m+u*(b2+u*b3)), m+u*(2*b2+3*u*b3)

    vertices = np.array([v.co[:] for v in mesh.vertices])
    vertices -= (vertices.max(axis=0)+vertices.min(axis=0))*.5
    x, y, z = (vertices/np.ptp(vertices[:, 1])).T
    forward = -y
    foot = forward.copy()
    for _ in range(9):
        h, dy = section(foot)
        foot += (forward-foot+(z-h)*dy)/(1+dy*dy)
    h, dy = section(foot)
    grid = np.linspace(-.604, .612, 2048)
    arc = np.cumsum(np.hypot(1, section(grid)[1]))*(grid[1]-grid[0])
    along = np.interp(foot, grid, arc)
    height = (z-h)*np.hypot(1, dy)
    fore = np.ptp(along)
    middle = (along.max()+along.min())*.5
    points = np.column_stack((x, middle-along, .91*height))/fore
    for v, point in zip(mesh.vertices, points):
        v.co = point
    if mesh.has_custom_normals:
        # Normals from the curved source are no longer in the rest pose.
        mesh.normals_split_custom_set_from_vertices([(0, 0, 0)]*len(mesh.vertices))
    mesh.update()


straighten(body.data)
bone = dolphin.begin()
bone("Chest", (0, -.203, 0), (0, -.009, 0))
bone("Head", (0, -.203, 0), (0, -.47, -.032), "Chest")
spine = ["Lumbar", "Tail.A", "Tail.B", "Tail.C", "Peduncle", "Flukes"]
axis = [-.009, .095, .181, .259, .334, .409, .498]
for j, name in enumerate(spine):
    bone(name, (0, axis[j], 0), (0, axis[j+1], 0), spine[j-1] if j else "Chest")
for sign, side in ((-1, ".L"), (1, ".R")):
    shoulder = (sign*.068, -.237, -.063)
    bone("Pectoral"+side, shoulder, (sign*.151, -.149, -.147), "Chest")
groups = dolphin.bind()

for v in body.data.vertices:
    x, y, z = v.co
    side = ".L" if x < 0 else ".R"
    arm = smooth(.066, .112, abs(x))*smooth(.053, .101, -z)
    arm *= smooth(.081, .173, -y)*(1-smooth(.276, .331, -y))
    if arm > 0:
        groups["Pectoral"+side].add([v.index], arm, 'REPLACE')
    weight = 1-arm
    weights = [("Head", 1-smooth(-.303, -.143, y))]
    for j in range(len(spine)-1, -1, -1):
        half = .026 if j == 5 else .052
        weights.append((spine[j], smooth(axis[j]-half, axis[j]+half, y)))
    weights.append(("Chest", 1.))
    for group, fraction in weights:
        if fraction*weight > .00001:
            groups[group].add([v.index], fraction*weight, 'REPLACE')
        weight *= 1-fraction

# A pair of strokes, a glide and a shorter catch-up stroke. Flexion
# progresses towards the peduncle. The flukes feather on the return.
pose = dolphin.pose
period = 72
for frame in range(1, period+2, 2):
    a = math.tau*(frame-1)/period
    stroke = 3*a+.26*math.sin(a+.17)+.18*math.sin(2*a)
    strength = .94-.84*(.5+.5*math.cos(a-4.9))**6
    chest = -.061*math.sin(stroke+.96)*strength
    pose("Chest", frame, chest, .033*math.sin(a), .011*math.cos(a))
    pose("Head", frame, -.37*chest, 0, .009*math.sin(a-.49))
    for j, name in enumerate(spine):
        lag = stroke-.557*j
        pitch = [.054, .101, .152, .163, .145, .384][j]
        attack = math.sin(lag)+.096*math.sin(2*lag-.53)
        angle = pitch*attack*strength if j < 5 else -.34*math.sin(stroke-1.071)*strength
        pose(name, frame, angle, .008*math.cos(lag), .009*math.cos(a-.521*j))
    for sign, side in ((-1, ".L"), (1, ".R")):
        phase = a+.865*sign
        pose("Pectoral"+side, frame, .081*math.cos(phase),
             sign*(-.084-.212*math.sin(phase)), sign*(.124+.095*math.cos(phase)))

dolphin.store(frames=period, step=2, length=1, center=0)
