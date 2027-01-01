// Giriş: önce şehir seçilir, sonra oyun o şehrin verisiyle yüklenir (?sehir=sf|ny doğrudan açar)
const P = new URLSearchParams(location.search), K = 'altin-kapi-sehir', $ = s => document.querySelector(s); let hot = null;
try { hot = sessionStorage.getItem(K); sessionStorage.removeItem(K); } catch { }
const ad = { sf: 'San Francisco', ny: 'New York' }, start = id => {
  globalThis.SEHIR = id; $('#sec').hidden = true; $('#load').hidden = false; document.body.dataset.city = id; $('#menu h1').textContent = $('#load h1').textContent = ad[id];
  if (id === 'ny') $('#menu h1 + p').textContent = 'Gerçek bina, sokak ve ağaç kayıtlarından kurulmuş Manhattan, Brooklyn ve Queens kıyısı. Taş kulelerin altından geç, sarı taksilerle yarış, Times Meydanı’nda gece sür.';
  import('./main.js');
};
globalThis.SEHIR_DEGIS = id => { try { sessionStorage.setItem(K, id); } catch { } location.reload(); };
const d = P.get('sehir') || hot || (P.has('test') || P.has('at') ? 'sf' : '');
if (ad[d]) start(d); else { $('#load').hidden = true; $('#sec').hidden = false; for (const b of document.querySelectorAll('#sec [data-city]')) b.onclick = () => start(b.dataset.city); $('#sec [data-city]').focus(); }
