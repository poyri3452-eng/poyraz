# Bulut Feneri

Tarayıcıda oynanan 3B platform oyunu. Modeller Blender (bpy) ile üretilir, oyun three.js ile çalışır.

- `index.html`, `game.js`: oyun · `gfx.js`: hacimli gökyüzü, bulut zeminler, kürk, çim, arazi
- `level.json`: bölüm düzeni (`blender/level.py` üretir)
- `models.glb`: modeller (`blender/build.py` üretir, düzenlenebilir hali `blender/bulut_feneri.blend`)
- `blender/nature.glb`: ağaç ve taranmış kaya geometrisi (`blender/nature_kaynak.html` ile üretildi)

Yerelde açmak için bu klasörde `python3 -m http.server` çalıştırıp `http://localhost:8000` adresine git.
Modelleri yeniden üretmek için: `pip install bpy==5.3.1 numpy`, sonra `python blender/level.py && python blender/build.py`.

## Kaynaklar

- Kaya, çim zemin, patika ve sıva dokuları (`rock_face_03`, `forrest_ground_01`, `rocky_trail`, `white_plaster_02`): Poly Haven, CC0
- Ağaç üreteci, yaprak ve kabuk dokuları, taranmış kayalar: `@dgreenheck/ez-tree`, Copyright (c) 2024 Daniel Greenheck, MIT
- Ortam gölgesi: `n8ao`, CC0 · 3B motor: `three`, MIT
