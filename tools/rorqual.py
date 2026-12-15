"""Fit an oral cavity to the lip crease of the Grab3D 14 m humpback.

Blender coordinates are lateral, negative longitudinal, and height in metres.
The skin, palate and throat remain one sealed surface at every jaw angle.
"""

import bisect
import math

import bmesh
from mathutils import Vector

from wildlife_rig import smooth


# Longitudinal stations and elevations measured on the sculpt, from the
# corners ahead of the eyes to the tubercles at the end of the upper jaw.
LIP = [
    (3.83, 2.904), (3.943, 3.051), (4.108, 3.214), (4.366, 3.354),
    (4.62, 3.451), (4.946, 3.511), (5.4, 3.583), (5.98, 3.662),
    (6.42, 3.711), (6.73, 3.736), (7.13, 3.748),
]
HINGE = (0, -3.889, 3.013)


def lip(s):
    i = max(1, min(len(LIP)-1, bisect.bisect_left(LIP, (s, 0))))
    (a, c), (b, d) = LIP[i-1:i+1]
    return c + (d-c)*(s-a)/(b-a)


# Resting ventral midline sampled along the 14 m mesh. Interpolating
# tangents avoids printing station boundaries onto the expanded skin.
KEEL = (.997, .957, .944, .933, .941, .979, 1.047, 1.14, 1.252,
        1.38, 1.569, 1.765, 1.997, 2.246, 2.512, 2.617, 2.805, 3.236)


def belly(s):
    f = min(len(KEEL)-1.001, max(0., 2.*(s+1.5)))
    i = int(f)
    a, b = KEEL[i:i+2]
    u, v = (b-KEEL[max(0, i-1)])/2, (KEEL[min(len(KEEL)-1, i+2)]-a)/2
    t = f-i
    return a+(b-a)*t*t*(3-2*t)+t*(1-t)*((1-t)*u-t*v)


def expansion(s):
    # Shadwick et al. (2013), Fig 1. The two quarter ellipses have
    # a shared horizontal tangent beneath the jaw joint. Fit a partial
    # gulp to this sculpt, leaving a soft join at navel and chin.
    pivot = -HINGE[1]
    forward = s > pivot
    end = 6.993 if forward else -1.392
    q = min(1., (s-pivot)/(end-pivot))
    arch = 1.-math.sqrt(max(0., 1.-q*q))
    bottom = .306 + arch*((3.212 if forward else 1.367)-.306)
    front = smooth(1.769, 4.658, s)
    travel = 1.643+.355*smooth(2.619, 5.261, s)
    anchors = smooth(-1.351, 1.415, s)*(1.-smooth(4.86, 7.24, s))
    return max(0., min(1., (belly(s)-bottom)/travel))*anchors, front


def separate(bm):
    # Straighten just the seam for the cut. The operation interpolates
    # the original UVs at each new vertex, including across UV islands.
    front = {f for f in bm.faces if any(v.co.y < -3.916 for v in f.verts)}
    edges = {e for f in front for e in f.edges}
    shaped = {v for f in front for v in f.verts}
    for v in shaped:
        v.co.z -= lip(-v.co.y)
    split = bmesh.ops.bisect_plane(
        bm, geom=list(edges | front), plane_co=(0, 0, 0),
        plane_no=(0, 0, 1), dist=.00015,
    )
    cut = {e for e in split["geom_cut"] if isinstance(e, bmesh.types.BMEdge)}
    for v in shaped | {v for e in cut for v in e.verts}:
        v.co.z += lip(-v.co.y)
    ends = [v for v in {p for e in cut for p in e.verts}
            if sum(e in cut for e in v.link_edges) == 1]
    assert len(ends) == 2, "Expected a single continuous lip crease"
    right, left = sorted(ends, key=lambda v: -v.co.x)
    bmesh.ops.split_edges(bm, edges=list(cut))
    curves = []
    for edge in right.link_edges:
        if not edge.is_boundary:
            continue
        path = [right, edge.other_vert(right)]
        while path[-1] != left:
            edges = [e for e in path[-1].link_edges if e.is_boundary and e != edge]
            assert len(edges) == 1
            edge = edges[0]
            path.append(edge.other_vert(path[-1]))
        curves.append(path)
    assert len(curves) == 2 and len(curves[0]) == len(curves[1])

    def height(path):
        centre = path[len(path)//3]
        return sum(v.co.z-lip(-v.co.y) for e in centre.link_edges
                   for v in [e.other_vert(centre)])

    return sorted(curves, key=height)


def curtain(bm, edge, face, colours):
    # Keratin plates hang in two tapered racks. Give each plate a
    # curved, inward-facing blade and a narrow, uneven free edge. A thin
    # backing at the roots keeps the far silhouette continuous in motion.
    distances = [0.]
    for a, b in zip(edge, edge[1:]):
        distances.append(distances[-1] + (b.co-a.co).length)

    def sample(u):
        d = u*distances[-1]
        k = min(len(edge)-1, max(1, bisect.bisect_left(distances, d)))
        t = (d-distances[k-1])/max(.000001, distances[k]-distances[k-1])
        return edge[k-1].co.lerp(edge[k].co, t)

    rack = set()
    count = 288
    for side in (-1, 1):
        previous = None
        for i in range(count):
            u = .5+side*(.014+.482*i/(count-1))
            q = sample(u)
            s = -q.y
            # The long plates nearer the corners give way to a short
            # brush near the paired tips of the upper jaw.
            h = (.143+.313*smooth(.0, .557, i/count))
            h *= (.132+.868*smooth(3.971, 4.658, s))
            h *= .963+.033*math.cos(3.72*i)+.021*math.sin(1.27*i)
            root = Vector((q.x*.873, q.y+.116*smooth(4.08, 6.81, s), q.z+.059))
            inward = Vector((-.113*q.x, .048, -.02-h))
            blade = []
            for t, curl in ((0., 0.), (.57, -.017), (1., -.046)):
                p = root+t*inward
                p.x += curl*q.x
                leading = bm.verts.new(p)
                p.x *= .816+.071*t
                p.y += .035*(1.-t)
                p.z += .033*t
                trailing = bm.verts.new(p)
                rack.update((leading, trailing))
                colours[leading] = (.47, u, t, 1.)
                colours[trailing] = (.473, u, t, 1.)
                if blade:
                    face((*blade[-1], trailing, leading))
                blade.append((leading, trailing))
            if previous:
                for j in (0, 1):
                    face((previous[j][1], previous[j+1][1],
                          blade[j+1][1], blade[j][1]))
            previous = blade
    return rack


def mouth(body):
    bm = bmesh.new()
    bm.from_mesh(body.data)
    lower, upper = separate(bm)
    # Copy the seam tangents into the surface normals instead of
    # averaging with the very different normals inside the mouth.
    for e in bm.edges:
        if e.is_boundary:
            e.smooth = False

    pivot = bm.verts.new(HINGE)
    colours = {pivot: (.072, .5, 1., 1.)}
    new = []

    def face(points):
        new.append(bm.faces.new(points))

    corners = {}
    lining = set()
    for jaw, rim in enumerate((upper, lower)):
        previous = rim
        for i, v in enumerate(rim):
            colours[v] = (.138, i/(len(rim)-1), 0., 1.)
        for t in (.039, .179, .462, .76):
            ring = []
            for i, v in enumerate(rim):
                u = i/(len(rim)-1)
                point = v.co.lerp(pivot.co, t)
                relief = math.sin(math.pi*t)*math.sin(math.pi*u)
                point.z += relief * (-.165 if jaw else .121)
                key = (i, t)
                if key in corners:
                    w = corners[key]
                else:
                    w = bm.verts.new(point)
                    if i == 0 or i == len(rim)-1:
                        corners[key] = w
                    if jaw:
                        lining.add(w)
                    colours[w] = (.174 if jaw else .064, u, t, 1.)
                ring.append(w)
                if i:
                    face((previous[i-1], previous[i], w, ring[i-1]))
            previous = ring
        for a, b in zip(previous, previous[1:]):
            face((a, b, pivot))

    assert not any(e.is_boundary for e in bm.edges), "The throat must be watertight"
    plates = curtain(bm, upper, face, colours)
    paint = bm.loops.layers.float_color.new("Anatomy")
    for f in bm.faces:
        for loop in f.loops:
            loop[paint] = (1., 1., 1., 1.)
    for f in new:
        for loop in f.loops:
            loop[paint] = colours[loop.vert]
    bmesh.ops.triangulate(bm, faces=new)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.verts.index_update()
    # Persist membership before freeing the edit mesh.
    jaw = {v.index for v in lower[1:-1]} | {v.index for v in lining}
    roof = {v.index for v in upper} | {v.index for v in plates} | {pivot.index}
    roof.update(v.index for v in colours if v.index not in jaw)
    bm.to_mesh(body.data)
    bm.free()
    body.data.color_attributes.active_color_index = 0

    def weights(vertex):
        x, y, z = vertex.co
        s = -y
        if vertex.index in roof:
            return 0., 0., 0., 0.
        # The mandible is rigid at the lip. The pleated skin below
        # rides two overlapping sets of ribs, from the chin almost to
        # the navel. Blend over a fraction of each local cross-section.
        depth = lip(max(3.91, s))-z
        rim = 2.687+.863*smooth(2.125, 5.29, s)+.189*smooth(5.29, 6.78, s)
        reach = max(.5, rim-belly(s))
        # Follow the sides of each section up towards the jaw. A narrow
        # mask lifts the flanks inwards when the keel drops, pinching
        # the full sac at the join between head and chest.
        height = (rim-z)/reach
        ventral = smooth(.022, .993, height)**.57
        ventral *= smooth(.013, .398, height)
        ventral *= 1.-smooth(1.059, 1.495, abs(x))
        envelope, front = expansion(s)
        pouch = envelope*ventral
        lower = vertex.index in jaw or depth > .00001
        # The corner pivots with the skull. Below it, distribute the
        # same turn across the width of the flexible cheek to avoid a
        # sharp fold in every groove directly under the eye.
        soft = smooth(.029, .646, depth)*(1.-smooth(5.056, 6.491, s))
        chin = (1.-soft)*smooth(3.91, 4.413, s)+soft*smooth(3.472, 5.658, s)
        chin = chin if lower else 0.
        cheek = soft*smooth(2.39, 3.592, s)*(1.-smooth(4.394, 5.676, s))
        return chin*(1.-pouch), pouch*(1.-front), pouch*front, cheek

    return weights
