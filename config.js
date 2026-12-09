/* ============ IKS Kundur Mart – config.js ============
 * Satu-satunya fail yang perlu diubah selepas deploy Google Apps Script.
 * Semua halaman (kedai, /admin/, /pos/) guna fail ini.
 */
window.IKS = {
  // URL Web App Google Apps Script (Deploy → New deployment → Web app → URL berakhir /exec)
  // Biarkan kosong '' untuk mod contoh (produk contoh dipaparkan, pesanan tidak dihantar).
  GAS_URL: 'https://script.google.com/macros/s/AKfycbzzK3h87FAhiZYDmEeqKM1oESi9IzCGV2H4BZEIT9exLPw4HNcUFQAg29liSWQHNqEx/exec',

  NAMA: 'IKS Kundur',
  SLOGAN: 'Kuih tradisional air tangan kampung',
  ALAMAT: 'Lot 2454, Jalan Pedas-Linggi, Kg Kundur Hulu, 71400 Pedas, Rembau, Negeri Sembilan',
  WAKTU: ['Selasa hingga Ahad, 10 pagi – 5 petang', 'Tutup setiap Isnin'],
  MAPS: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('IKS Kundur, Kg Kundur Hulu, 71400 Pedas, Rembau, Negeri Sembilan')
  // Nombor WhatsApp, gambar QR DuitNow dan kadar pos ditetapkan dalam /admin/ (disimpan dalam Google Sheet).
};

/* ---------------- Fungsi kongsi (jangan ubah) ---------------- */

const NEGERI = ['Johor', 'Kedah', 'Kelantan', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Perak', 'Perlis', 'Pulau Pinang',
  'Selangor', 'Terengganu', 'W.P. Kuala Lumpur', 'W.P. Putrajaya', 'Sabah', 'Sarawak', 'W.P. Labuan'];
const NEGERI_SS = ['Sabah', 'Sarawak', 'W.P. Labuan'];

function adaApi() { return /^https:\/\/script\.google(usercontent)?\.com\//.test(IKS.GAS_URL || ''); }

async function api(action, data) {
  if (!adaApi()) throw new Error('Sistem belum disambung (GAS_URL dalam config.js masih kosong).');
  let r;
  try {
    r = await fetch(IKS.GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action: action }, data || {}))
    });
  } catch (e) {
    throw new Error('Tiada sambungan internet. Semak data atau WiFi, kemudian cuba lagi.');
  }
  let j;
  try { j = await r.json(); } catch (e) { throw new Error('Pelayan tidak memberi jawapan yang sah. Cuba lagi sebentar.'); }
  if (!j.ok) throw new Error(j.ralat || 'Ralat sistem. Cuba lagi.');
  return j;
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function rm(n) { return 'RM' + (Number(n) || 0).toFixed(2); }
/* Harga online: 1 unit ikut harga_online (jika diisi). unit_pakej kosong = tiada pakej; N = setiap N unit produk sama dikira N x harga kedai. Sama seperti jumlahOnline() dalam GAS. */
function hargaSatu(p) { return p.harga_online === '' || p.harga_online == null ? Number(p.harga) || 0 : Number(p.harga_online) || 0; }
function unitPakej(p) { const n = Math.floor(Number(p.unit_pakej)); return p.unit_pakej === '' || p.unit_pakej == null || !isFinite(n) || n < 2 ? 0 : n; }
function adaPakej3(p) { return unitPakej(p) > 0 && hargaSatu(p) > (Number(p.harga) || 0); }
function jumlahBaris(p, q) { const n = unitPakej(p), h = Number(p.harga) || 0; return Math.round((n ? Math.floor(q / n) * n * h + (q % n) * hargaSatu(p) : q * hargaSatu(p)) * 100) / 100; }

function berat(g) {
  g = Number(g) || 0;
  return g >= 1000 ? Number((g / 1000).toFixed(2)) + ' kg' : g + ' g';
}

function waLink(telefon, teks) {
  let d = String(telefon || '').replace(/\D/g, '');
  if (d.indexOf('0') === 0) d = '6' + d;
  return 'https://wa.me/' + d + '?text=' + encodeURIComponent(teks);
}

function tarikhPapar(s, masa) {
  if (!s) return '';
  const b = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
  const [y, m, d] = String(s).slice(0, 10).split('-');
  return Number(d) + ' ' + b[Number(m) - 1] + ' ' + y + (masa && s.length > 15 ? ', ' + String(s).slice(11, 16) : '');
}

/** Tarikh hari ini waktu Malaysia, yyyy-mm-dd */
function hariIniMY() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

/** Kos pos – sama seperti kiraPos() dalam gas/Code.gs */
function zonNegeri(negeri) { return NEGERI_SS.indexOf(negeri) >= 0 ? 'ss' : 'sm'; }
function kiraPos(beratG, subtotal, negeri, t) {
  const percuma = Number(t.pos_percuma) || 0;
  if (percuma > 0 && subtotal >= percuma) return 0;
  if (beratG <= 0) return 0;
  const zon = zonNegeri(negeri);
  const kg = Math.max(1, Math.ceil(beratG / 1000));
  return Math.round(((Number(t[zon + '_pertama']) || 0) + (kg - 1) * (Number(t[zon + '_tambahan']) || 0)) * 100) / 100;
}

function simpan(k, v, kekal) {
  try { const s = kekal ? localStorage : sessionStorage; v == null ? s.removeItem(k) : s.setItem(k, v); } catch (e) {}
}
function ambil(k, kekal) {
  try { return (kekal ? localStorage : sessionStorage).getItem(k); } catch (e) { return null; }
}

function toast(t) {
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const el = document.createElement('div');
  el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = t;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

/* Dialog: perlukan <dialog id="dlg"><div id="dlgIsi"></div></dialog> */
function buka(html, kelas) {
  const d = document.getElementById('dlg');
  d.className = kelas || '';
  document.getElementById('dlgIsi').innerHTML = html;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  if (!d._ikat) { d._ikat = 1; d.addEventListener('click', e => { if (e.target === d) d.close(); }); }
}
function tutup() { const d = document.getElementById('dlg'); if (d.open) d.close(); }
function ralatHtml(m) { return '<div class="mesej ralat" role="alert">' + esc(m) + '</div>'; }

/** Kecilkan gambar sebelum muat naik → data URL JPEG */
function kecilkanGambar(fail, maks, kualiti) {
  maks = maks || 1200; kualiti = kualiti || 0.82;
  return new Promise((ok, gagal) => {
    if (!fail || !/^image\//.test(fail.type)) return gagal(new Error('Sila pilih fail gambar.'));
    const url = URL.createObjectURL(fail);
    const img = new Image();
    img.onload = () => {
      let w = img.naturalWidth, h = img.naturalHeight;
      const s = Math.min(1, maks / Math.max(w, h));
      w = Math.round(w * s); h = Math.round(h * s);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', kualiti));
    };
    img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('Gambar tidak dapat dibaca. Cuba gambar lain.')); };
    img.src = url;
  });
}

/** Potong gambar ke tengah ikut nisbah (lebar/tinggi) dan saiz lebar tetap → data URL JPEG.
 *  cth: potongGambar(fail, 16 / 9, 1600) → 1600×900; potongGambar(fail, 4 / 5, 1080) → 1080×1350 */
function potongGambar(fail, nisbah, lebar, kualiti) {
  kualiti = kualiti || 0.85;
  return new Promise((ok, gagal) => {
    if (!fail || !/^image\//.test(fail.type)) return gagal(new Error('Sila pilih fail gambar.'));
    const url = URL.createObjectURL(fail);
    const img = new Image();
    img.onload = () => {
      const tinggi = Math.round(lebar / nisbah);
      let sw = img.naturalWidth, sh = img.naturalWidth / nisbah;
      if (sh > img.naturalHeight) { sh = img.naturalHeight; sw = img.naturalHeight * nisbah; }
      const c = document.createElement('canvas'); c.width = lebar; c.height = tinggi;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, lebar, tinggi);
      x.imageSmoothingQuality = 'high';
      x.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, lebar, tinggi);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', kualiti));
    };
    img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('Gambar tidak dapat dibaca. Cuba gambar lain.')); };
    img.src = url;
  });
}

/** Gambar produk, atau ilustrasi ganti jika tiada gambar */
function gambarProduk(p, kelas) {
  if (p.gambar) return '<img class="' + (kelas || '') + '" src="' + esc(p.gambar) + '" alt="' + esc(p.nama) + '" loading="lazy">';
  const warna = ['#1d6a3e', '#2e5a40', '#a06a24', '#14502d', '#17402a', '#3d7a52'];
  let h = 0; for (const c of String(p.nama)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return '<div class="ganti ' + (kelas || '') + '" style="--w:' + warna[h % warna.length] + '" role="img" aria-label="' + esc(p.nama) + '"><span>' +
    esc(String(p.nama).trim().charAt(0).toUpperCase()) + '</span></div>';
}

/* Link kemas: /index.html dipapar sebagai / */
if (/\/index\.html$/.test(location.pathname)) {
  history.replaceState(null, '', location.pathname.replace(/index\.html$/, '') + location.search + location.hash);
}
