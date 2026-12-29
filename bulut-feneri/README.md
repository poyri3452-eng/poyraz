# Bulut Feneri

Tarayıcıda oynanan 3B platform oyunu. Modeller Blender (bpy) ile üretilir, oyun three.js ile çalışır.

- `index.html`, `game.js`: oyun
- `level.json`: bölüm düzeni (`blender/level.py` üretir)
- `models.glb`: modeller (`blender/build.py` üretir, düzenlenebilir hali `blender/bulut_feneri.blend`)

Yerelde açmak için bu klasörde `python3 -m http.server` çalıştırıp `http://localhost:8000` adresine git.
Modelleri yeniden üretmek için: `pip install bpy==5.3.1 numpy`, sonra `python blender/level.py && python blender/build.py`.
