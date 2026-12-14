"""An articulated leap for Mint's blue dart frog. Author at 24 fps."""
import sys
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

sys.path.insert(0, str(Path(__file__).parent))
from wildlife_rig import WildlifeRig, smooth

frog = WildlifeRig("Blue dart frog", "Dendrobates", "Frog", "leap")
body = frog.body
assert abs(body.dimensions.y - 1.86139) < .001, "Use Mint's original poison dart frog"
reduce = body.modifiers.new(name="Web silhouette", type="DECIMATE")
reduce.ratio = 13500 / len(body.data.polygons)
reduce.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=reduce.name)
length = body.dimensions.y

# Author in scan coordinates: X across the hips, -Y towards the snout.
# Export in nose-to-rump units like the rest of the small animals.
def unit(v):
    return Vector(v)/length


def joint(name, a, b, parent=None):
    add(name, unit(a), unit(b), parent)


def landmarks(s):
    return [Vector((x*s, y, z)) for x, y, z in [
        (.365, -.347, .101), (.563, -.082, -.17),
        (.581, -.304, -.711), (.609, -.622, -.766),
        (.332, .614, -.324), (.566, .39, -.36), (.489, .808, -.322),
        (.613, .479, -.72), (.736, .119, -.768),
    ]]


add = frog.begin()
joint("Body", (0, 0, 0), (0, -.38, .071))
joint("Head", (0, -.218, .268), (0, -.82, .56), "Body")
joint("Throat", (0, -.314, .387), (0, -.552, .198), "Head")
sides = [(-1, ".L"), (1, ".R")]
for s, side in sides:
    arm, elbow, palm, tips, hip, knee, ankle, foot, toes = landmarks(s)
    joint("Arm"+side, arm, elbow, "Body")
    joint("Forearm"+side, elbow, palm, "Arm"+side)
    joint("Palm"+side, palm, tips, "Forearm"+side)
    joint("Thigh"+side, hip, knee, "Body")
    joint("Shin"+side, knee, ankle, "Thigh"+side)
    joint("Tarsus"+side, ankle, foot, "Shin"+side)
    joint("Foot"+side, foot, toes, "Tarsus"+side)
groups = frog.bind()

# Follow the connected surface so that the overlapping fingers and dense
# folds of the scanned haunch cannot drag the belly or the opposite foot.
neighbors = [[] for _ in body.data.vertices]
for edge in body.data.edges:
    a, b = edge.vertices
    neighbors[a].append(b)
    neighbors[b].append(a)


def below(point, height):
    verts = body.data.vertices
    start = min(verts, key=lambda v: (v.co-point).length_squared).index
    group = {start}
    pending = [start]
    for v in pending:
        for i in neighbors[v]:
            if i not in group and verts[i].co.z < height:
                group.add(i)
                pending.append(i)
    return group


arms, heels = set(), set()
for s, _ in sides:
    markers = landmarks(s)
    arms.update(below(markers[2], -.093))
    heels.update(below(markers[7], -.537))

weights_by_vertex = []
for v in body.data.vertices:
    x, y, z = v.co
    side = ".L" if x < 0 else ".R"
    x = abs(x)
    # The soles sit below the belly. Keep the wide toe pads rigid while
    # sharing a band of skin between each pair of neighbouring joints.
    front = smooth(.303, .476, x) * (1-smooth(.043, .168, y))
    front *= 1-smooth(.119, .216, z)
    rear = smooth(.354, .56, x)*smooth(.077, .246, y)*(1-smooth(-.23, -.127, z))
    if v.index in arms:
        front, rear = 1., 0.
    elif v.index in heels:
        front, rear = 0., 1.
    elif z < -.093:
        front = 0.
    core = max(0, 1-front-rear)
    head = smooth(.19, .602, -.59*y+.621*z)
    throat = smooth(.32, .536, -y)*(1-smooth(.322, .521, z))*(1-smooth(.12, .319, x))
    wrist = 1-smooth(-.752, -.661, z)
    forearm = 1-smooth(-.294, -.092, z)
    shin = smooth(.368, .686, y)
    tarsus = (1-smooth(-.592, -.326, z))*smooth(.359, .762, y)
    if v.index in heels:
        tarsus = 1.
    else:
        tarsus *= smooth(.426, .618, x)
    pad = (1-smooth(.352, .544, y))*(1-smooth(-.75, -.631, z))
    weights = {
        "Body": core*(1-head)*(1-throat),
        "Head": core*head*(1-throat),
        "Throat": core*throat,
        "Arm"+side: front*(1-forearm),
        "Forearm"+side: front*forearm*(1-wrist),
        "Palm"+side: front*wrist,
        "Thigh"+side: rear*(1-tarsus)*(1-shin),
        "Shin"+side: rear*(1-tarsus)*shin,
        "Tarsus"+side: rear*tarsus*(1-pad),
        "Foot"+side: rear*tarsus*pad,
    }
    weights_by_vertex.append({n:w for n,w in weights.items() if w>0})

for _ in range(5):
    relaxed = []
    for i, adj in enumerate(neighbors):
        weights = weights_by_vertex[i].copy()
        for other in adj:
            for n, w in weights_by_vertex[other].items():
                weights[n] = weights.get(n, 0.)+w/len(adj)
        relaxed.append({n:w*.5 for n,w in weights.items() if w>.0001})
    weights_by_vertex = relaxed

for v, weights in zip(body.data.vertices, weights_by_vertex):
    active = sorted(weights.items(), key=lambda item: -item[1])[:4]
    total = sum(w for _, w in active)
    for name, weight in active:
        if weight > 0:
            groups[name].add([v.index], weight/total, "REPLACE")
    v.co /= length
body.data.update()


def axis(x=0, y=0, z=0):
    return Quaternion((1, 0, 0), x) @ Quaternion((0, 1, 0), y) @ Quaternion((0, 0, 1), z)


def reach(arm, elbow, palm, root, target):
    # Two-link IK: keep the palms on the wood through the crouch. Open
    # the elbows outwards as the arms reach for the landing surface.
    a, b = elbow-arm, palm-elbow
    direction = (target-root).normalized()
    d = min(a.length+b.length-.001, (target-root).length)
    along = (a.length_squared-b.length_squared+d*d)/(2*d)
    pole = elbow-(arm+palm)*.5
    normal = (pole-direction*pole.dot(direction)).normalized()
    bend = direction*along+normal*(a.length_squared-along*along)**.5
    return a.rotation_difference(bend), b.rotation_difference(direction*d-bend)


for sample in range(25):
    frame = 1+sample
    t = sample/24
    crouch = smooth(0, .136, t)*(1-smooth(.136, .254, t))
    extend = smooth(.147, .322, t)*(1-smooth(.401, .651, t))
    stretch = smooth(.192, .346, t)*(1-smooth(.425, .63, t))
    reach_out = smooth(.122, .388, t)*(1-smooth(.477, .666, t))
    settle = smooth(.606, .722, t)*(1-smooth(.722, .98, t))
    level = smooth(.144, .34, t)*(1-smooth(.502, .69, t))
    body_q = axis(.427*level+.088*crouch+.143*settle)
    offset = Vector((0, .076*crouch-.097*settle, -.115*crouch-.137*settle))
    root = frog.rig.pose.bones["Body"]
    root.location = root.bone.matrix_local.to_quaternion().inverted() @ unit(offset)
    root.keyframe_insert(data_path="location", frame=frame, group="Body")
    frog.rotation("Body", frame, body_q)
    frog.pose("Head", frame, -.157*level-.108*settle+.051*crouch)
    frog.pose("Throat", frame)
    for s, side in sides:
        arm, elbow, palm, tips, hip, knee, ankle, foot, toes = landmarks(s)
        desired = palm.lerp(Vector((s*.48, -1.164, -.264)), reach_out)
        upper, lower = reach(arm, elbow, palm, body_q @ arm + offset, desired)
        frog.rotation("Arm"+side, frame, body_q.inverted() @ upper)
        frog.rotation("Forearm"+side, frame, upper.inverted() @ lower)
        frog.rotation("Palm"+side, frame, lower.inverted() @ axis(.112*reach_out))
        thigh = axis(-.15*extend, 0, s*.849*extend)
        shin = axis(-.32*extend, 0, s*.163*extend)
        heel = axis(1.634*stretch-.187*crouch-.22*settle, -s*.06*extend)
        back = axis(2.46*stretch, -s*.113*extend)
        frog.rotation("Thigh"+side, frame, body_q.inverted() @ thigh)
        frog.rotation("Shin"+side, frame, thigh.inverted() @ shin)
        frog.rotation("Tarsus"+side, frame, shin.inverted() @ heel)
        frog.rotation("Foot"+side, frame, heel.inverted() @ back)

frog.store(frames=24, step=1, length=1.69, center=-.01)
