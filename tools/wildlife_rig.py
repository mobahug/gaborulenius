"""Shared utilities for the background Blender rig exports."""
import sys
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector


def smooth(a, b, x):
    u = min(1., max(0., (x-a)/(b-a)))
    return u*u*(3.-2.*u)


class WildlifeRig:
    def __init__(self, species, genus, name, motion="swim"):
        source, self.output, *project = [Path(p).resolve() for p in sys.argv[sys.argv.index("--") + 1:]]
        assert bpy.app.background and not bpy.data.filepath and source != self.output
        self.project = project[0] if project else None
        startup = bpy.context.scene
        self.motion = motion
        collection = "Pelagic" if motion == "swim" else "Wildlife"
        self.scene = bpy.data.scenes.new(f"{collection} | {species}")
        self.scene.world = startup.world.copy()
        bpy.context.window.scene = self.scene
        bpy.data.scenes.remove(startup)
        bpy.ops.import_scene.gltf(filepath=str(source), merge_vertices=True)
        self.body = next(o for o in bpy.context.selected_objects if o.type == "MESH")
        self.body.name = name
        bpy.context.view_layer.objects.active = self.body
        self.name = name
        self.genus = genus

    def begin(self):
        for poly in self.body.data.polygons:
            poly.use_smooth = True
        data = bpy.data.armatures.new(self.name + " skeleton")
        self.rig = bpy.data.objects.new(self.genus, data)
        self.scene.collection.objects.link(self.rig)
        bpy.context.view_layer.objects.active = self.rig
        self.rig.select_set(True)
        self.body.select_set(False)
        self.rig.show_in_front = True
        data.display_type = "STICK"
        bpy.ops.object.mode_set(mode="EDIT")
        return self.bone

    def bone(self, name, start, end, parent=None):
        data = self.rig.data
        control = data.edit_bones.new(name)
        control.head = start
        control.tail = end
        if parent:
            control.parent = data.edit_bones[parent]
        return control

    def bind(self):
        bpy.ops.object.mode_set(mode="OBJECT")
        self.body.parent = self.rig
        deform = self.body.modifiers.new(name=self.motion.capitalize(), type="ARMATURE")
        deform.object = self.rig
        self.scene.render.fps = 24
        return {b.name: self.body.vertex_groups.new(name=b.name) for b in self.rig.data.bones}

    def pose(self, name, frame, x=0., y=0., z=0.):
        q = Quaternion((1, 0, 0), x) @ Quaternion((0, 1, 0), y) @ Quaternion((0, 0, 1), z)
        self.rotation(name, frame, q)

    def rotation(self, name, frame, q):
        b = self.rig.pose.bones[name]
        basis = b.bone.matrix_local.to_quaternion()
        b.rotation_mode = "QUATERNION"
        b.rotation_quaternion = basis.inverted() @ q @ basis
        b.keyframe_insert(data_path="rotation_quaternion", frame=frame, group=name)

    def store(self, frames, step, length, center):
        scene, rig, body = self.scene, self.rig, self.body
        scene.frame_start, scene.frame_end = 1, frames + 1
        rig.animation_data.action.name = self.name + " " + self.motion
        scene.frame_set(1)
        body.select_set(True)
        if self.project:
            self._studio(frames, length, center)
        bpy.ops.export_scene.gltf(filepath=str(self.output), use_selection=True,
                                  use_active_scene=True, export_format="GLB",
                                  export_animations=True, export_skins=True,
                                  export_vertex_color="ACTIVE" if body.data.color_attributes else "MATERIAL",
                                  export_frame_step=step, export_animation_mode="ACTIVE_ACTIONS",
                                  export_force_sampling=True)

    def _studio(self, frames, length, center):
        scene = self.scene
        scale = length/14
        # Hide control overlays and open on a lit side view in the editor.
        scene.frame_end = frames
        for area in bpy.context.screen.areas:
            if area.type == "VIEW_3D":
                view = area.spaces.active
                view.shading.color_type = "TEXTURE"
                view.shading.show_cavity = True
                view.overlay.show_extras = False
                view.region_3d.view_distance = 15.3*scale
                view.region_3d.view_location = (0, 0, center)
                view.region_3d.view_rotation = Vector((-1, .388, -.182)).to_track_quat('-Z', 'Y')
                view.region_3d.view_perspective = "ORTHO"
        scene.render.engine = 'CYCLES'
        scene.cycles.samples = 24
        scene.render.resolution_x, scene.render.resolution_y = 1600, 900
        sky = scene.world.node_tree.nodes.get("Background")
        sky.inputs[0].default_value = (.114, .532, .763, 1)
        sky.inputs[1].default_value = .7
        lamp = bpy.data.lights.new("Surface", "SUN")
        lamp.energy, lamp.angle = 3.28, .354
        light = bpy.data.objects.new("Surface", lamp)
        light.rotation_euler = (.46, .52, .48)
        scene.collection.objects.link(light)
        camera_data = bpy.data.cameras.new(self.motion.capitalize())
        camera = bpy.data.objects.new(self.motion.capitalize(), camera_data)
        scene.collection.objects.link(camera)
        camera.location = (19*scale, -8.6*scale, center-1.95*scale)
        camera.rotation_euler = (Vector((0, 0, center+.2*scale))-camera.location).to_track_quat('-Z','Y').to_euler()
        camera_data.lens = 44.
        scene.camera = camera
        bpy.context.preferences.filepaths.file_preview_type = "NONE"
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=str(self.project), copy=True, compress=True)
        scene.frame_end = frames+1
