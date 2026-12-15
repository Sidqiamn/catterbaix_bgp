"""
Peta Indonesia gaya brand Terbaix — untuk Blender 5.x
=====================================================
Gaya: "Navy & Porcelain"
  - laut   : navy brand (#13185c) yang makin gelap di laut dalam
  - daratan: putih porselen (#f5f6fa) dengan relief bayangan lembut
  - pantai : pita laut dangkal biru (turunan aksen #2b44dc)
  - cabang : pin emas (#e9b949) dari world.json

CARA PAKAI
1. Buka Blender -> tab "Scripting" (atas) -> klik "New".
2. Tempel seluruh script ini.
3. Ubah FOLDER_WORLD di bawah bila lokasi folder Anda berbeda.
4. Klik tombol Run Script (ikon segitiga / Alt+P).
5. Hasil: scene baru siap. Tekan F12 (atau Fn+F12) untuk render.

Script ini MENGHAPUS semua objek di scene yang sedang terbuka,
jadi jalankan di file baru (File -> New -> General).
"""

import bpy
import json
import math
import os
from mathutils import Vector

# ---------------------------------------------------------------- PENGATURAN
FOLDER_WORLD = r"C:\DOKUMEN FILE\Product Analyst\Program Publish BGP\catterbaix\catterbaix_bgp\catterbaix_bgp\public\peta\world"
BASE_GLB = os.path.join(FOLDER_WORLD, "untuk_blender", "base.glb")
WORLD_JSON = os.path.join(FOLDER_WORLD, "world.json")

RELIEF = 6.0          # pengali tinggi gunung (1 = asli dari file)
PIN_TINGGI = 110.0    # tinggi pin cabang (1 unit = 1 km)
RENDER_LEBAR, RENDER_TINGGI = 1920, 1080

# warna brand Terbaix (diambil dari CSS website)
NAVY = "#13185c"
NAVY_DALAM = "#070a2a"
DEEPER = "#05071f"
AKSEN = "#2b44dc"
EMAS = "#e9b949"
MIST = "#eef0f7"
MIST_BIRU = "#cfd8f2"
PITA_PANTAI = "#2a3cb8"


# ---------------------------------------------------------------- utilitas
def warna(hex_str, a=1.0):
    """hex sRGB -> RGBA linear (yang dipakai node Blender)"""
    h = hex_str.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, a)


def node(nt, tipe, x, y, **props):
    n = nt.nodes.new(tipe)
    n.location = (x, y)
    for k, v in props.items():
        setattr(n, k, v)
    return n


def ramp(nt, x, y, titik):
    r = node(nt, "ShaderNodeValToRGB", x, y)
    el = r.color_ramp.elements
    while len(el) > 1:
        el.remove(el[-1])
    el[0].position, el[0].color = titik[0][0], warna(titik[0][1])
    for pos, hx in titik[1:]:
        e = el.new(pos)
        e.color = warna(hx)
    return r


def map_range(nt, x, y, a, b, c=0.0, d=1.0):
    m = node(nt, "ShaderNodeMapRange", x, y, clamp=True)
    m.inputs["From Min"].default_value = a
    m.inputs["From Max"].default_value = b
    m.inputs["To Min"].default_value = c
    m.inputs["To Max"].default_value = d
    return m


# ---------------------------------------------------------------- 1. scene bersih
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()
for blok in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.lights, bpy.data.cameras):
    for item in list(blok):
        if item.users == 0:
            blok.remove(item)

# ---------------------------------------------------------------- 2. impor peta
if not os.path.exists(BASE_GLB):
    raise FileNotFoundError("Tidak menemukan " + BASE_GLB + " — cek FOLDER_WORLD di bagian atas script.")
bpy.ops.import_scene.gltf(filepath=BASE_GLB)

peta = [o for o in bpy.context.scene.objects if o.type == "MESH"]
gambar_asli = None
for o in list(peta):
    # base.glb berisi 3 tingkat detail yang bertumpuk; simpan L0 (paling detail) saja
    if o.name.endswith(("_L1", "_L2")) or "_L1." in o.name or "_L2." in o.name:
        bpy.data.objects.remove(o, do_unlink=True)
        peta.remove(o)
        continue
    for slot in o.material_slots:
        if slot.material and slot.material.node_tree and gambar_asli is None:
            for n in slot.material.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image:
                    gambar_asli = n.image
for o in bpy.context.scene.objects:
    if o.type == "EMPTY":  # sisa hierarki impor
        bpy.data.objects.remove(o, do_unlink=True)

# satukan semua potongan jadi satu objek "Peta_Indonesia"
bpy.ops.object.select_all(action="DESELECT")
for o in peta:
    o.select_set(True)
bpy.context.view_layer.objects.active = peta[0]
bpy.ops.object.join()
peta_obj = bpy.context.view_layer.objects.active
peta_obj.name = "Peta_Indonesia"
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# buang normal bawaan glTF agar bayangan relief dihitung ulang dari bentuk baru
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.01)   # sambung jahitan antar potongan peta
bpy.ops.object.mode_set(mode="OBJECT")
if peta_obj.data.has_custom_normals:
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
peta_obj.scale.z = RELIEF
bpy.ops.object.transform_apply(scale=True)
bpy.ops.object.shade_smooth()

# ratakan relief di luar area Indonesia agar tepi data tidak terlihat
import bmesh


def halus(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def fokus_xy(x, y):
    fx = halus((x + 2850) / 250) * halus((2900 - x) / 280)
    fy = halus((y + 1150) / 190) * halus((1075 - y) / 135)
    return fx * fy


bm = bmesh.new()
bm.from_mesh(peta_obj.data)
for v in bm.verts:
    v.co.z *= fokus_xy(v.co.x, v.co.y)
bm.to_mesh(peta_obj.data)
bm.free()
peta_obj.data.update()

# ---------------------------------------------------------------- 3. material brand
mat = bpy.data.materials.new("Terbaix_Peta")
nt = mat.node_tree
nt.nodes.clear()
out = node(nt, "ShaderNodeOutputMaterial", 1400, 0)
bsdf = node(nt, "ShaderNodeBsdfPrincipled", 1100, 0)
bsdf.inputs["Roughness"].default_value = 1.0
bsdf.inputs["Specular IOR Level"].default_value = 0.0
nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

# masker dari tekstur asli:
#   laut dalam = hitam, laut dangkal = abu-abu (saturasi rendah), darat = hijau (saturasi tinggi)
tex = node(nt, "ShaderNodeTexImage", -900, 250, interpolation="Linear")
tex.image = gambar_asli
hsv = node(nt, "ShaderNodeSeparateColor", -650, 350, mode="HSV")
nt.links.new(tex.outputs["Color"], hsv.inputs["Color"])
masker = map_range(nt, -400, 350, 0.27, 0.36)          # saturasi -> darat
nt.links.new(hsv.outputs[1], masker.inputs["Value"])
bw = node(nt, "ShaderNodeRGBToBW", -650, 150)
nt.links.new(tex.outputs["Color"], bw.inputs["Color"])
dangkal = map_range(nt, -400, 150, 0.002, 0.03)        # ada warna -> laut dangkal
nt.links.new(bw.outputs["Val"], dangkal.inputs["Value"])

# ketinggian (Z) untuk gradasi warna
geo = node(nt, "ShaderNodeNewGeometry", -900, -150)
sep = node(nt, "ShaderNodeSeparateXYZ", -700, -150)
nt.links.new(geo.outputs["Position"], sep.inputs["Vector"])

# laut: navy, makin gelap makin dalam
laut_mr = map_range(nt, -450, -50, -8.0 * RELIEF, 0.0)
nt.links.new(sep.outputs["Z"], laut_mr.inputs["Value"])
laut = ramp(nt, -200, -50, [(0.0, NAVY_DALAM), (0.8, NAVY), (1.0, "#18207a")])
nt.links.new(laut_mr.outputs["Result"], laut.inputs["Fac"])

# laut dangkal di sekitar pantai: pita biru aksen yang lembut
pita = node(nt, "ShaderNodeMix", 0, 100, data_type="RGBA")
pita.inputs["B"].default_value = warna(PITA_PANTAI)
pita_kuat = node(nt, "ShaderNodeMath", -150, 200, operation="MULTIPLY")
pita_kuat.inputs[1].default_value = 0.75
nt.links.new(dangkal.outputs["Result"], pita_kuat.inputs[0])
nt.links.new(pita_kuat.outputs["Value"], pita.inputs["Factor"])
nt.links.new(laut.outputs["Color"], pita.inputs["A"])

# darat: porselen, sedikit kebiruan di dataran tinggi
darat_mr = map_range(nt, -450, -350, 0.0, 3.0 * RELIEF)
nt.links.new(sep.outputs["Z"], darat_mr.inputs["Value"])
darat = ramp(nt, -200, -350, [(0.0, MIST), (0.5, "#e8ecf8"), (1.0, MIST_BIRU)])
nt.links.new(darat_mr.outputs["Result"], darat.inputs["Fac"])

# tepi peta memudar ke laut (fokus ke Indonesia, sembunyikan potongan data di tepi)
def batas(nilai, a, b, c, d):
    m = map_range(nt, -450, 900, a, b, c, d)
    nt.links.new(nilai, m.inputs["Value"])
    return m.outputs["Result"]

def kali(a, b):
    m = node(nt, "ShaderNodeMath", -150, 900, operation="MULTIPLY")
    nt.links.new(a, m.inputs[0])
    nt.links.new(b, m.inputs[1])
    return m.outputs["Value"]

fx = kali(batas(sep.outputs["X"], -2850, -2600, 0, 1), batas(sep.outputs["X"], 2620, 2900, 1, 0))
fy = kali(batas(sep.outputs["Y"], -1150, -960, 0, 1), batas(sep.outputs["Y"], 940, 1075, 1, 0))
fokus = kali(fx, fy)
masker_akhir = kali(masker.outputs["Result"], fokus)
pita_fokus = kali(pita_kuat.outputs["Value"], fokus)
nt.links.new(pita_fokus, pita.inputs["Factor"])

campur = node(nt, "ShaderNodeMix", 250, 0, data_type="RGBA")
nt.links.new(masker_akhir, campur.inputs["Factor"])
laut_akhir = node(nt, "ShaderNodeMix", 100, 0, data_type="RGBA")
laut_akhir.inputs["A"].default_value = warna(NAVY_DALAM)
nt.links.new(fokus, laut_akhir.inputs["Factor"])
nt.links.new(pita.outputs["Result"], laut_akhir.inputs["B"])
nt.links.new(laut_akhir.outputs["Result"], campur.inputs["A"])
nt.links.new(darat.outputs["Color"], campur.inputs["B"])
nt.links.new(campur.outputs["Result"], bsdf.inputs["Base Color"])

peta_obj.data.materials.clear()
peta_obj.data.materials.append(mat)

# ---------------------------------------------------------------- 4. pin cabang emas
with open(WORLD_JSON, encoding="utf-8") as f:
    world = json.load(f)
proj = world["projection"]
kpd, lon0, lat0 = proj["km_per_degree"], proj["lon0"], proj["lat0"]

mat_emas = bpy.data.materials.new("Terbaix_Emas")
b = mat_emas.node_tree.nodes["Principled BSDF"]
b.inputs["Base Color"].default_value = warna(EMAS)
b.inputs["Metallic"].default_value = 0.7
b.inputs["Roughness"].default_value = 0.28
b.inputs["Emission Color"].default_value = warna(EMAS)
b.inputs["Emission Strength"].default_value = 0.6

koleksi = bpy.data.collections.new("Cabang_Terbaix")
bpy.context.scene.collection.children.link(koleksi)

# bentuk pin: tiang tipis + kepala bulat, dibuat sekali lalu dipakai ulang (linked duplicate)
bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.0, radius2=PIN_TINGGI * 0.16,
                                depth=PIN_TINGGI * 0.7, location=(0, 0, PIN_TINGGI * 0.35))
tiang = bpy.context.active_object
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=PIN_TINGGI * 0.22,
                                     location=(0, 0, PIN_TINGGI * 0.78))
kepala = bpy.context.active_object
tiang.select_set(True)
bpy.ops.object.join()
pin_mesh = bpy.context.active_object.data
pin_mesh.name = "Pin_Terbaix"
bpy.ops.object.shade_smooth()
pin_mesh.materials.append(mat_emas)
bpy.data.objects.remove(bpy.context.active_object, do_unlink=True)

dg = bpy.context.evaluated_depsgraph_get()
jumlah = 0
for c in world.get("branches", []):
    x = (c["lon"] - lon0) * kpd
    y = (c["lat"] - lat0) * kpd
    hit, loc, *_ = bpy.context.scene.ray_cast(dg, Vector((x, y, 500.0)), Vector((0, 0, -1)))
    z = max(loc.z if hit else 0.0, 0.0)
    o = bpy.data.objects.new("Cabang_" + c["name"], pin_mesh)
    o.location = (x, y, z)
    koleksi.objects.link(o)
    jumlah += 1
print(f"Pin cabang dibuat: {jumlah}")

# ---------------------------------------------------------------- 5. cahaya & langit
dunia = bpy.context.scene.world or bpy.data.worlds.new("World")
bpy.context.scene.world = dunia
bg = dunia.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = warna(DEEPER)
bg.inputs["Strength"].default_value = 1.0

# matahari utama dari barat laut (sudut rendah agar relief gunung terlihat)
bpy.ops.object.light_add(type="SUN", location=(0, 0, 1000))
matahari = bpy.context.active_object
matahari.name = "Matahari"
matahari.data.energy = 4.5
matahari.data.angle = math.radians(3)
matahari.data.color = (1.0, 0.97, 0.92)
matahari.rotation_euler = (math.radians(62), 0, math.radians(-135))

# cahaya pengisi kebiruan dari arah berlawanan
bpy.ops.object.light_add(type="SUN", location=(0, 0, 1000))
isi = bpy.context.active_object
isi.name = "Cahaya_Isi"
isi.data.energy = 0.9
isi.data.color = warna(MIST_BIRU)[:3]
isi.rotation_euler = (math.radians(35), 0, math.radians(45))

# ---------------------------------------------------------------- 6. kamera
bpy.ops.object.camera_add(location=(0, -4280, 6230))
kam = bpy.context.active_object
kam.name = "Kamera_Peta"
kam.data.lens = 50
kam.data.clip_start = 1.0
kam.data.clip_end = 50000.0
target = bpy.data.objects.new("Target_Kamera", None)
target.location = (0, 80, 0)
bpy.context.scene.collection.objects.link(target)
ikat = kam.constraints.new("TRACK_TO")
ikat.target = target
ikat.track_axis = "TRACK_NEGATIVE_Z"
ikat.up_axis = "UP_Y"
bpy.context.scene.camera = kam

# vignette: lembar transparan di depan kamera, tepi atas & bawah memudar ke navy
# (sama seperti efek .vignette di website; menyembunyikan potongan lurus data peta)
JARAK_VIG = 5.0
lebar_vig = JARAK_VIG * kam.data.sensor_width / kam.data.lens
tinggi_vig = lebar_vig * RENDER_TINGGI / RENDER_LEBAR
bpy.ops.mesh.primitive_plane_add(size=1)
vig = bpy.context.active_object
vig.name = "Vignette"
vig.scale = (lebar_vig * 1.02, tinggi_vig * 1.02, 1)
vig.parent = kam
vig.location = (0, 0, -JARAK_VIG)
vig.rotation_euler = (0, 0, 0)
vig.visible_shadow = False

mv = bpy.data.materials.new("Terbaix_Vignette")
mv.surface_render_method = "BLENDED"
vn = mv.node_tree
vn.nodes.clear()
v_out = node(vn, "ShaderNodeOutputMaterial", 800, 0)
v_mix = node(vn, "ShaderNodeMixShader", 600, 0)
v_tr = node(vn, "ShaderNodeBsdfTransparent", 400, 100)
v_em = node(vn, "ShaderNodeEmission", 400, -100)
v_em.inputs["Color"].default_value = warna(DEEPER)
v_uv = node(vn, "ShaderNodeTexCoord", -400, 0)
v_sep = node(vn, "ShaderNodeSeparateXYZ", -200, 0)
vn.links.new(v_uv.outputs["UV"], v_sep.inputs["Vector"])
atas = node(vn, "ShaderNodeMapRange", 0, 150, clamp=True, interpolation_type="SMOOTHSTEP")
atas.inputs["From Min"].default_value, atas.inputs["From Max"].default_value = 0.69, 0.735
bawah = node(vn, "ShaderNodeMapRange", 0, -150, clamp=True, interpolation_type="SMOOTHSTEP")
bawah.inputs["From Min"].default_value, bawah.inputs["From Max"].default_value = 0.215, 0.17
vn.links.new(v_sep.outputs["Y"], atas.inputs["Value"])
vn.links.new(v_sep.outputs["Y"], bawah.inputs["Value"])
v_max = node(vn, "ShaderNodeMath", 200, 0, operation="MAXIMUM")
vn.links.new(atas.outputs["Result"], v_max.inputs[0])
vn.links.new(bawah.outputs["Result"], v_max.inputs[1])
vn.links.new(v_max.outputs["Value"], v_mix.inputs["Fac"])
vn.links.new(v_tr.outputs["BSDF"], v_mix.inputs[1])
vn.links.new(v_em.outputs["Emission"], v_mix.inputs[2])
vn.links.new(v_mix.outputs["Shader"], v_out.inputs["Surface"])
vig.data.materials.append(mv)
vig.hide_select = True   # supaya tidak terpilih saat klik di viewport

# ---------------------------------------------------------------- 7. render & tampilan
sc = bpy.context.scene
sc.render.engine = "BLENDER_EEVEE"
sc.eevee.taa_render_samples = 32
sc.render.resolution_x, sc.render.resolution_y = RENDER_LEBAR, RENDER_TINGGI
sc.view_settings.view_transform = "Standard"   # warna brand tampil apa adanya
sc.view_settings.look = "None"
sc.frame_set(1)

# viewport: jarak pandang jauh + tampilan material + lihat dari kamera
for layar in bpy.context.screen.areas if bpy.context.screen else []:
    if layar.type == "VIEW_3D":
        for ruang in layar.spaces:
            if ruang.type == "VIEW_3D":
                ruang.clip_start = 1.0
                ruang.clip_end = 50000.0
                ruang.shading.type = "MATERIAL"
                ruang.region_3d.view_perspective = "CAMERA"

print("Selesai. Tekan F12 untuk render.")
