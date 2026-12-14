"""Rig Grab3D's CC0 sea turtle for a paired stroke, recovery and glide."""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Quaternion

sys.path.insert(0, str(Path(__file__).parent))
from wildlife_rig import WildlifeRig, smooth

turtle = WildlifeRig("Sea turtle", "Chelonioidea", "Turtle")
body = turtle.body
assert abs(body.dimensions.y - 1.2) < .001, "Use Grab3D's original sea turtle GLB"
reduce = body.modifiers.new(name="Web silhouette", type="DECIMATE")
reduce.ratio = 26800 / len(body.data.polygons)
reduce.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier=reduce.name)

# One body length in bind space. X spans the flippers, -Y faces forward.
for vertex in body.data.vertices:
    vertex.co.z -= .281084
    vertex.co /= 1.2
body.data.update()
bone = turtle.begin()
bone("Shell", (0, -.2, .049), (0, .28, .072))
bone("Neck", (0, -.209, .047), (0, -.342, .121), "Shell")
bone("Head", (0, -.342, .121), (0, -.489, .194), "Neck")
bone("Tail", (0, .314, .119), (0, .402, .149), "Shell")
sides = [(-1, ".L"), (1, ".R")]
for s, side in sides:
    shoulder = (s*.145, -.17, -.012)
    elbow = (s*.227, -.178, -.074)
    wrist = (s*.303, -.143, -.131)
    bone("Shoulder"+side, shoulder, elbow, "Shell")
    bone("Forearm"+side, elbow, wrist, "Shoulder"+side)
    bone("Paddle"+side, wrist, (s*.41, -.033, -.213), "Forearm"+side)
    bone("Rudder"+side, (s*.097, .31, .068), (s*.169, .485, .078), "Shell")
groups = turtle.bind()

for v in body.data.vertices:
    x, y, z = v.co
    side = ".L" if x < 0 else ".R"
    r = abs(x)
    # The leading edge is fused to the shoulder. Below the lip of the
    # carapace the weight fans across the crease into the exposed limb.
    socket = smooth(.095, .19, r)*smooth(.076, .14, -y)*(1-smooth(.002, .037, z))
    arm = max(socket, smooth(.193, .244, r)*smooth(.019, .085, -y),
              smooth(.25, .31, r))
    elbow = smooth(.19, .27, r)
    wrist = smooth(.249, .352, r)
    rudder = smooth(.281, .362, y)*smooth(.042, .084, r)
    tail = smooth(.322, .365, y)*(1-smooth(.014, .04, r))
    neck = smooth(.195, .279, -y)*(1-smooth(.05, .079, r))
    face = smooth(.288, .371, -y)
    weights = [
        ("Neck", neck*(1-face)), ("Head", neck*face),
        ("Tail", tail), ("Rudder"+side, rudder),
        ("Shoulder"+side, arm*(1-elbow)),
        ("Forearm"+side, arm*elbow*(1-wrist)), ("Paddle"+side, arm*wrist),
        ("Shell", 1-arm-rudder-tail-neck),
    ]
    for name, weight in weights:
        if weight > .00001:
            groups[name].add([v.index], weight, "REPLACE")

# Two different power strokes then an unhurried coast. Sample a periodic
# cubic through catch, pull, release and recovery. Sweep around the shoulder
# after setting the angle of attack so the blade can feather on the way up.
keys = [
    # second, elevation, sweep, feather, elbow bend, wrist flex
    (0,    .57, -.142,  .02,   .005,  .018),
    (.63,  .93, -.28,   .26,   .12,   .11),
    (1.14, 1.19,-.687,  .12,  -.05,  -.112),
    (1.48, .917,-.811, -.249, -.168, -.225),
    (1.94, .102,-.502, -.396, -.134, -.126),
    (2.27,-.093, .057, -.139, -.012,  .12),
    (2.63, .391, .251,  .335,  .22,   .22),
    (3.15, .95, -.105,  .366,  .19,   .16),
    (3.67, 1.12,-.677,  .04,  -.01,  -.086),
    (4.11, .638,-.73,  -.271, -.173, -.206),
    (4.53, .091,-.361, -.31,  -.091, -.061),
    (4.84, .058, .047, -.075,  .019,  .089),
    (5.39, .419, .178,  .162,  .15,   .196),
    (6.14, .574,-.055,  .07,   .012,  .02),
    (7.21, .53, -.113, -.002, -.027, -.04),
]
duration = 8

def stroke(t):
    t %= duration
    i = next((j-1 for j, k in enumerate(keys) if k[0] > t), len(keys)-1)
    a, b, c, d = (keys[j % len(keys)] for j in range(i-1, i+3))
    u = (t-b[0])/((c[0]-b[0]) % duration)
    v = 1-u
    return (b[k]+(c[k]-b[k])*u*u*(3-2*u)
            + .5*u*v*(v*(c[k]-a[k])-u*(d[k]-b[k])) for k in range(1, 6))

pose = turtle.pose
for frame in range(1, duration*24+2, 2):
    t = (frame-1)/24
    a = math.tau*t/duration
    look = math.sin(a+.48)
    pose("Neck", frame, .189+.064*math.cos(2*a+.6), 0, .128*look)
    pose("Head", frame, .144-.056*math.cos(2*a+.376), -.041*look, .107*look)
    pose("Tail", frame, -.093+.064*math.sin(2*a), 0, .132*math.cos(a))
    for sign, side in sides:
        phase = a+.371*sign
        lift, sweep, feather, bend, flex = stroke(t+.028*sign)
        q = (Quaternion((0, 0, 1), sign*(sweep+.056*math.sin(phase)))
             @ Quaternion((0, 1, 0), -sign*(lift+.03*math.sin(phase)))
             @ Quaternion((1, 0, 0), feather))
        turtle.rotation("Shoulder"+side, frame, q)
        pose("Forearm"+side, frame, .33*feather, sign*bend, sign*(.037+.292*bend))
        pose("Paddle"+side, frame, .48*feather, sign*flex, sign*(flex-.043))
        pose("Rudder"+side, frame, -.171+.22*math.sin(2*a+sign*1.14),
             sign*.17*math.sin(phase), -.115*math.sin(a)+sign*.128*math.cos(2*phase))

turtle.store(frames=duration*24, step=2, length=1.09, center=.042)
