# Golden Gate sürüşü

Tarayıcıda çalışan açık dünya sürüş oyunu: gerçek yükseklik ve harita verisinden kurulmuş San Francisco ve Golden Gate Köprüsü.

Çalıştırmak için klasörü herhangi bir statik sunucuyla aç: `python3 -m http.server` ve `http://localhost:8000/`.

- `js/main.js` oyun döngüsü, kamera, polis, görevler, göstergeler
- `js/phys.js` araç fiziği ve çarpışma, `js/traffic.js` trafik ve rota, `js/peds.js` yayalar
- `js/cars.js` araç modelleri, `js/props.js` sokak eşyaları, `js/fx.js` parçacıklar, `js/audio.js` ses
- `js/boot.js` ve kalanı: arazi, sokaklar, binalar, köprü, ağaçlar, gökyüzü, son işleme

## Kaynaklar

- Harita: © OpenStreetMap katkıcıları, Overture Maps (ODbL)
- Yükseklik: Terrain Tiles (AWS Open Data), USGS
- Uydu: değiştirilmiş Copernicus Sentinel verisi
- Doku ve gökyüzü: Poly Haven (CC0)
- Motor: three.js (MIT)
- Araçlar, yayalar, sesler ve cepheler bu oyun için üretildi.
