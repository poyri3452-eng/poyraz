// Şehir ayarları: harita sınırları, köprü, yerler, görevler. Seçim giris.js'te yapılır (?sehir=ny)
const id = (globalThis.SEHIR || new URLSearchParams(location.search).get('sehir')) === 'ny' ? 'ny' : 'sf';
const SF = {
  id: 'sf', ad: 'San Francisco', X0: -3000, Z0: -3200, data: 'data/', tex: 'tex/', key: 'altin-kapi-1', rot: 0, bina: '45.946', kopru: 'Golden Gate Köprüsü',
  br: { z0: -1400, dz: 5, T1: 640, T2: -640, HALF: 13.7, ROAD: 9.45, MID: 0, a: -1396, b: 1346, lanes: [-7.85, -4.71, -1.57, 1.57, 4.71, 7.85] },
  start: [-325, -888, 62, 1000], hos: 'Golden Gate’e hoş geldin', fog: 'Karl (sis)', fare: s => s.x > 800, album: 'Tüm San Francisco albümü tamam',
  places: [['Golden Gate girişi', 60, 1420], ['Vista Point', -205, -1430], ['Battery Spencer', -325, -888], ['Fort Point', 123, 1032], ['Crissy Field', 1500, 1500], ['Güzel Sanatlar Sarayı', 2629, 1987], ['Marina Green', 3600, 1480], ['Ghirardelli Meydanı', 4889, 1565], ['Lombard virajları', 5240, 1968], ['Pier 39', 6041, 1290], ['Coit Kulesi', 6380, 1912], ['Transamerica Piramidi', 6656, 2741], ['Ferry Binası', 7400, 2708], ['Painted Ladies', 4001, 4839], ['Baker Plajı', -330, 2760]],
  area: [['Marin Headlands', -900, -1500], ['Sausalito yolu', 0, -2900], ['Golden Gate', 0, 0], ['Presidio', 1100, 2500], ['Crissy Field', 1500, 1500], ['Marina', 3400, 1800], ['Cow Hollow', 3900, 2400], ['Pacific Heights', 4000, 3000], ['Russian Hill', 5200, 2200], ['Fisherman’s Wharf', 5500, 1400], ['North Beach', 6100, 2100], ['Telegraph Hill', 6450, 1900], ['Nob Hill', 5700, 3000], ['Çin Mahallesi', 6350, 2700], ['Finans Bölgesi', 6900, 2900], ['Tenderloin', 5700, 3800], ['Civic Center', 5200, 4500], ['Richmond', 500, 4200], ['Laurel Heights', 2400, 3800], ['Western Addition', 4000, 4200], ['Sea Cliff', -700, 3500], ['SoMa', 7000, 4300]],
  jobs: [
    { id: 'kopru', ad: 'Köprü Sprinti', ac: 'Güneyden Marin’e, köprünün üstünden. Süreye karşı.', at: [330, 1560], tip: 'race', yol: [[-345, -1494]], k: 25 },
    { id: 'lombard', ad: 'Lombard İnişi', ac: 'Dünyanın en kıvrımlı sokağından in, sahile vur.', at: [5150, 1990], tip: 'race', yol: [[5340, 1955], [5900, 1620], [6041, 1290]], k: 12 },
    { id: 'coit', ad: 'Coit Tırmanışı', ac: 'Embarcadero’dan kuleye: yokuş, viraj, zirve.', at: [6900, 1975], tip: 'race', yol: [[6150, 1950], [6385, 1910]], k: 12 },
    { id: 'tepeler', ad: 'Yedi Tepe Yarışı', ac: 'Marina’dan Nob Hill’e, oradan Finans Bölgesi’ne.', at: [3600, 1500], tip: 'race', yol: [[4300, 2600], [5600, 3050], [6656, 2741], [7400, 2708]], k: 14 },
    { id: 'taksi', ad: 'Taksi Vardiyası', ac: 'Beş yolcu, sıkı süre. Hızlı ama nazik sür.', at: [4889, 1600], tip: 'taxi' },
    { id: 'kacis', ad: 'Polis Kaçışı', ac: 'Üç yıldızla başla, izini kaybettir.', at: [6656, 2800], tip: 'flee' },
    { id: 'sis', ad: 'Gece Ekspresi', ac: 'Gece, Baker Plajı’ndan köprünün öbür ucuna.', at: [-200, 2900], tip: 'race', tod: 'night', yol: [[195, 1680], [-345, -1494]], k: 19 },
  ],
};
// New York: dünya, Brooklyn Köprüsü'nün ekseni z'ye gelecek şekilde 43,4° döndürülmüştür (+x ≈ şehrin yukarısı)
const NY = {
  id: 'ny', ad: 'New York', X0: -2900, Z0: -6200, data: 'data/ny/', tex: 'tex/ny/', key: 'altin-kapi-ny', rot: 43.4, bina: '62.059', kopru: 'Brooklyn Köprüsü',
  br: { z0: -860, dz: 5, T1: 243.1, T2: -243.1, HALF: 13.2, ROAD: 12.5, MID: 3.3, a: -819, b: 880, lanes: [-10.6, -7.9, -5.2, 5.2, 7.9, 10.6] },
  start: [4560, -3450, 4900, -3560], hos: 'New York’a hoş geldin', fog: 'Hudson sisi', fare: s => s.z < -600, album: 'Tüm New York albümü tamam',
  places: [['Brooklyn Köprüsü girişi', -1, -933], ['DUMBO', 240, 655], ['Wall Street', -785, -865], ['Battery Park', -1308, -840], ['One World Trade Center', -484, -1466], ['Washington Meydanı Kemeri', 1903, -2037], ['Flatiron Binası', 3112, -2407], ['Empire State Binası', 3914, -2764], ['Times Meydanı', 4659, -3527], ['Grand Central', 4764, -2618], ['Chrysler Binası', 4784, -2430], ['Rockefeller Center', 5129, -3189], ['Central Park güney kapısı', 5921, -3326], ['Columbus Meydanı', 5650, -4133], ['Hudson Yards', 3334, -4153], ['Birleşmiş Milletler', 5068, -1810], ['Domino Park', 2413, 998]],
  area: [['Finans Bölgesi', -735, -832], ['Battery Park City', -759, -1543], ['Tribeca', 197, -1633], ['Çin Mahallesi', 680, -793], ['Lower East Side', 1386, -126], ['SoHo', 1138, -1584], ['East Village', 2416, -909], ['Greenwich Village', 1985, -2234], ['West Village', 1708, -2801], ['Chelsea', 2954, -3381], ['Flatiron', 3048, -2376], ['Gramercy', 3179, -1716], ['Hudson Yards', 3403, -4103], ['Hell’s Kitchen', 4711, -4318], ['Times Meydanı', 4590, -3515], ['Midtown', 4966, -2930], ['Murray Hill', 4478, -2169], ['Midtown East', 5518, -2409], ['Upper East Side', 7153, -3155], ['Central Park', 6983, -4080], ['Lincoln Square', 5972, -4731], ['Upper West Side', 7041, -5248], ['Brooklyn Köprüsü', 0, 0], ['DUMBO', 248, 708], ['Brooklyn Heights', -578, 844], ['Brooklyn merkez', -331, 1689], ['Navy Yard', 1138, 1855], ['Williamsburg', 2942, 1421], ['Greenpoint', 4515, 617], ['Long Island City', 6364, -233], ['Roosevelt Adası', 6927, -1688]],
  jobs: [
    { id: 'kopru', ad: 'Brooklyn Sprinti', ac: 'Belediye Sarayı’ndan Brooklyn’e, taş kulelerin altından.', at: [-120, -960], tip: 'race', yol: [[-60, 1060]], k: 17 },
    { id: 'besinci', ad: 'Cadde Tırmanışı', ac: 'Washington Kemeri’nden Empire State’e, oradan parka.', at: [1903, -2037], tip: 'race', yol: [[3112, -2407], [3914, -2764], [5921, -3326]], k: 15 },
    { id: 'uc', ad: 'Üç Köprü', ac: 'Manhattan Köprüsü’nden geç, Williamsburg’dan dön.', at: [700, -850], tip: 'race', yol: [[240, 1300], [2600, 1500], [1560, -420]], k: 16 },
    { id: 'dogu', ad: 'Doğu Nehri Ekspresi', ac: 'Aşağı Manhattan’dan Birleşmiş Milletler’e, su kenarından.', at: [-700, -500], tip: 'race', yol: [[5068, -1810]], k: 20 },
    { id: 'taksi', ad: 'Sarı Taksi Vardiyası', ac: 'Beş yolcu, sıkı süre. Hızlı ama nazik sür.', at: [4764, -2618], tip: 'taxi' },
    { id: 'kacis', ad: 'Polis Kaçışı', ac: 'Üç yıldızla başla, Midtown’da izini kaybettir.', at: [5129, -3189], tip: 'flee' },
    { id: 'gece', ad: 'Işıkların Altında', ac: 'Gece, Columbus Meydanı’ndan Times’a, oradan Hudson Yards’a.', at: [5650, -4133], tip: 'race', tod: 'night', yol: [[4659, -3527], [3334, -4153]], k: 14 },
  ],
};
export const M = id === 'ny' ? NY : SF, isNY = id === 'ny';
