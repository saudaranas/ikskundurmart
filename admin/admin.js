/* ============ IKS Kundur Mart – admin.js ============ */

const A = { pin: '', tab: 'pesanan', tapis: 'Menunggu Semakan', pesanan: [], produk: [], tetapan: {}, slider: [], artikel: [] };
const TAB_ADMIN = [['pesanan', 'Pesanan'], ['produk', 'Produk'], ['slider', 'Slider'], ['artikel', 'Artikel'], ['pos', 'Kos pos'], ['kedai', 'Kedai'], ['laporan', 'Laporan']];
const KELAS_STATUS = { 'Menunggu Semakan': 'semak', 'Dibayar': 'bayar', 'Dihantar': 'hantar', 'Batal': 'batal' };

document.addEventListener('DOMContentLoaded', () => {
  const app = document.getElementById('app');
  skrinPin(app, 'Admin IKS Kundur', 'iks_admin_pin', 'aLogin', pin => {
    A.pin = pin;
    const k = document.getElementById('keluar');
    k.hidden = false;
    k.onclick = () => { simpan('iks_admin_pin', null); location.reload(); };
    rangka();
  });
});

function rangka() {
  document.getElementById('app').innerHTML =
    '<nav class="tab" role="tablist">' + TAB_ADMIN.map(t => '<button type="button" role="tab" data-t="' + t[0] + '">' + t[1] + '</button>').join('') + '</nav>' +
    '<section id="isi" style="padding-bottom:3rem"></section>';
  document.querySelector('.tab').onclick = e => { const b = e.target.closest('[data-t]'); if (b) pilihTab(b.dataset.t); };
  pilihTab(location.hash.slice(1) || 'pesanan');
}

function pilihTab(t) {
  if (!TAB_ADMIN.some(x => x[0] === t)) t = 'pesanan';
  A.tab = t; history.replaceState(null, '', '#' + t);
  document.querySelectorAll('.tab [data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === t)));
  const isi = document.getElementById('isi');
  isi.innerHTML = '<p class="kosong"><span class="pusing"></span> Memuatkan…</p>';
  ({ pesanan: tabPesanan, produk: tabProduk, slider: tabSlider, artikel: tabArtikel, pos: tabPos, kedai: tabKedai, laporan: () => lukisLaporan(isi, 'aLaporan', A.pin) })[t]();
}

async function panggil(aksi, data) { return api(aksi, Object.assign({ pin: A.pin }, data || {})); }
function isi() { return document.getElementById('isi'); }

/* =========================== PESANAN =========================== */
async function tabPesanan() {
  try { const j = await panggil('aPesanan', { status: A.tapis === 'Semua' ? '' : A.tapis }); A.pesanan = j.pesanan; }
  catch (e) { isi().innerHTML = ralatHtml(e.message); return; }
  lukisPesanan();
}

function lukisPesanan() {
  const pilihan = ['Menunggu Semakan', 'Dibayar', 'Dihantar', 'Batal', 'Semua'];
  isi().innerHTML =
    '<div class="chip-deret" id="tapis">' + pilihan.map(s => '<button class="chip" type="button" aria-pressed="' + (s === A.tapis) + '" data-s="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>' +
    (A.pesanan.length ? A.pesanan.map(kadPesanan).join('') : '<p class="kosong">Tiada pesanan dengan status ini.</p>');
  document.getElementById('tapis').onclick = e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    A.tapis = b.dataset.s; isi().innerHTML = '<p class="kosong"><span class="pusing"></span></p>'; tabPesanan();
  };
  isi().querySelectorAll('[data-aksi]').forEach(b => { b.onclick = () => aksiPesanan(b.dataset.aksi, b.dataset.no); });
}

function kadPesanan(o) {
  const b = esc(o.no);
  return '<article class="kotak">' +
    '<div class="deret antara"><b>' + b + '</b><span class="pil ' + (KELAS_STATUS[o.status] || '') + '">' + esc(o.status) + '</span></div>' +
    '<p class="kecil" style="margin:.2rem 0 .6rem">' + esc(tarikhPapar(o.tarikh, true)) + (o.tarikh_bayar ? ' · dibayar ' + esc(tarikhPapar(o.tarikh_bayar, true)) : '') + '</p>' +
    '<p style="margin:0 0 .4rem"><b>' + esc(o.nama) + '</b> · <a href="' + esc(waLink(o.telefon, 'Salam ' + o.nama + ', ini ' + IKS.NAMA + ' berkenaan pesanan ' + o.no + '.')) + '" target="_blank" rel="noopener">' + esc(o.telefon) + '</a><br>' +
      '<span class="kecil">' + esc(o.alamat) + ', ' + esc(o.poskod) + ' ' + esc(o.negeri) + '</span></p>' +
    '<table><tbody>' + o.item.map(i => '<tr><td>' + esc(i.nama) + ' × ' + i.qty + '</td><td class="n">' + rm(i.harga * i.qty) + '</td></tr>').join('') +
      '<tr><td class="kecil">Pos (' + esc(berat(o.berat_g)) + ', ' + esc(o.zon) + ')</td><td class="n">' + rm(o.kos_pos) + '</td></tr>' +
      '<tr><td><b>Jumlah</b></td><td class="n"><b>' + rm(o.jumlah) + '</b></td></tr></tbody></table>' +
    (o.catatan ? '<p class="kecil">Catatan: ' + esc(o.catatan) + '</p>' : '') +
    (o.tracking ? '<p class="kecil">Tracking: <b>' + esc(o.tracking) + '</b></p>' : '') +
    '<div class="deret" style="margin-top:.7rem">' +
      (o.ada_bukti ? '<button class="btn kedua kecil" type="button" data-aksi="bukti" data-no="' + b + '">Lihat bukti</button>' : '') +
      (o.status === 'Menunggu Semakan' ? '<button class="btn kecil" type="button" data-aksi="bayar" data-no="' + b + '">Tanda Dibayar</button>' : '') +
      (o.status === 'Menunggu Semakan' || o.status === 'Dibayar' ? '<button class="btn emas kecil" type="button" data-aksi="hantar" data-no="' + b + '">Tanda Dihantar</button>' : '') +
      (o.status === 'Dihantar' ? '<button class="btn kedua kecil" type="button" data-aksi="maklum" data-no="' + b + '">WhatsApp tracking</button>' : '') +
      (o.status !== 'Batal' ? '<button class="btn bahaya kecil" type="button" data-aksi="batal" data-no="' + b + '">Batal</button>'
        : '<button class="btn kedua kecil" type="button" data-aksi="semak" data-no="' + b + '">Buka semula</button>') +
    '</div></article>';
}

function mesejTracking(o) {
  return 'Salam ' + o.nama + ', pesanan ' + o.no + ' dari ' + IKS.NAMA + ' telah dipos.\nNo. tracking: ' + o.tracking + '\nTerima kasih kerana membeli!';
}

async function aksiPesanan(aksi, no) {
  const o = A.pesanan.filter(x => x.no === no)[0];
  if (aksi === 'bukti') {
    buka('<div class="dlg-kepala"><h2>Bukti ' + esc(no) + '</h2><button class="x" type="button" onclick="tutup()">×</button></div><p class="kosong"><span class="pusing"></span></p>', 'lebar');
    try {
      const j = await panggil('aBukti', { no: no });
      document.getElementById('dlgIsi').innerHTML = '<div class="dlg-kepala"><h2>Bukti ' + esc(no) + '</h2><button class="x" type="button" onclick="tutup()">×</button></div>' +
        '<p>Jumlah sepatutnya: <b>' + rm(o.jumlah) + '</b></p><img src="' + j.data + '" alt="Bukti bayaran" style="border-radius:12px;margin:0 auto">' +
        '<p class="kecil" style="margin-top:.6rem"><a href="' + esc(j.pautan) + '" target="_blank" rel="noopener">Buka dalam Google Drive</a></p>';
    } catch (e) { document.getElementById('dlgIsi').insertAdjacentHTML('beforeend', ralatHtml(e.message)); }
    return;
  }
  if (aksi === 'maklum') { window.open(waLink(o.telefon, mesejTracking(o)), '_blank', 'noopener'); return; }
  let status, tracking = '';
  if (aksi === 'bayar') status = 'Dibayar';
  if (aksi === 'semak') status = 'Menunggu Semakan';
  if (aksi === 'batal') { if (!confirm('Batalkan pesanan ' + no + '?' + (o.status !== 'Menunggu Semakan' ? ' Stok akan dipulangkan.' : ''))) return; status = 'Batal'; }
  if (aksi === 'hantar') {
    tracking = prompt('No. tracking untuk ' + no + ':', o.tracking || '');
    if (tracking === null) return;
    status = 'Dihantar';
  }
  try {
    const j = await panggil('aStatus', { no: no, status: status, tracking: tracking, tapis: A.tapis === 'Semua' ? '' : A.tapis });
    A.pesanan = j.pesanan; lukisPesanan(); toast(no + ': ' + status);
    if (status === 'Dihantar' && tracking && confirm('Maklumkan pelanggan di WhatsApp sekarang?')) {
      window.open(waLink(o.telefon, mesejTracking(Object.assign({}, o, { tracking: tracking }))), '_blank', 'noopener');
    }
  } catch (e) { toast(e.message); }
}

/* =========================== PRODUK =========================== */
async function tabProduk() {
  try { A.produk = (await panggil('aProduk')).produk; } catch (e) { isi().innerHTML = ralatHtml(e.message); return; }
  lukisProduk();
}

function lukisProduk() {
  isi().innerHTML =
    '<div class="deret antara" style="margin-bottom:1rem"><h2 style="margin:0">Produk (' + A.produk.length + ')</h2>' +
    '<button class="btn" type="button" id="tambahProduk">+ Tambah produk</button></div>' +
    (A.produk.length ? A.produk.map(p =>
      '<div class="kotak baris-produk">' + gambarProduk(p, 'mini') +
        '<div><b>' + esc(p.nama) + '</b> ' + (p.aktif ? '' : '<span class="pil mati">Tidak aktif</span>') +
        '<div class="kecil">kedai ' + rm(p.harga) + (p.harga_online !== '' && p.harga_online != null ? ' · online ' + rm(p.harga_online) : '') + (unitPakej(p) ? ' · pakej ' + unitPakej(p) + ' unit' : '') + ' · ' + esc(berat(p.berat_g)) + ' · stok ' + (p.stok === '' ? '∞' : esc(p.stok)) + (p.kategori ? ' · ' + esc(p.kategori) : '') + '</div></div>' +
        '<button class="btn kedua kecil" type="button" data-id="' + esc(p.id) + '">Ubah</button>' +
      '</div>').join('') : '<p class="kosong">Belum ada produk. Kedai sedang memaparkan produk contoh.</p>');
  document.getElementById('tambahProduk').onclick = () => borangProduk({ aktif: true, stok: '' });
  isi().querySelectorAll('[data-id]').forEach(b => { b.onclick = () => borangProduk(A.produk.filter(p => p.id === b.dataset.id)[0]); });
}

function borangProduk(p) {
  const kat = [...new Set(A.produk.map(x => x.kategori).filter(Boolean))];
  buka(
    '<div class="dlg-kepala"><h2>' + (p.id ? 'Ubah produk' : 'Produk baharu') + '</h2><button class="x" type="button" onclick="tutup()">×</button></div>' +
    '<form class="borang" id="fProduk">' +
      '<label>Nama produk<input name="nama" required value="' + esc(p.nama) + '"></label>' +
      '<div class="dua"><label>Harga kedai / POS (RM)<input name="harga" type="number" step="0.01" min="0" inputmode="decimal" required value="' + esc(p.harga) + '"></label>' +
      '<label>Harga online 1 unit (RM)<input name="harga_online" type="number" step="0.01" min="0" inputmode="decimal" placeholder="kosong = sama harga kedai" value="' + esc(p.harga_online) + '"></label></div>' +
      '<label>Unit pakej (online)<input name="unit_pakej" type="number" step="1" min="2" inputmode="numeric" placeholder="kosong = tiada pakej" value="' + esc(p.unit_pakej == null ? '' : p.unit_pakej) + '"></label>' +
      '<p class="kecil" style="margin:-.3rem 0 .6rem">Contoh 3: setiap 3 unit produk sama dikira ikut harga kedai. Kosong: semua unit ikut harga online.</p>' +
      '<div class="dua"><label>Berat (gram)<input name="berat_g" type="number" step="1" min="0" inputmode="numeric" required value="' + esc(p.berat_g) + '"></label>' +
      '<label>Stok <input name="stok" type="number" step="1" min="0" inputmode="numeric" placeholder="kosong = tiada had" value="' + esc(p.stok) + '"></label></div>' +
      '<label>Kategori<input name="kategori" list="senaraiKat" value="' + esc(p.kategori) + '"><datalist id="senaraiKat">' + kat.map(k => '<option value="' + esc(k) + '">').join('') + '</datalist></label>' +
      '<label>Keterangan<textarea name="keterangan">' + esc(p.keterangan) + '</textarea></label>' +
      '<label>Susunan (nombor kecil dipapar dahulu)<input name="susunan" type="number" step="1" value="' + esc(p.susunan === 999 ? '' : p.susunan) + '"></label>' +
      '<div><b>Gambar</b><div class="deret" style="margin-top:.4rem"><span id="pratontonGambar">' + gambarProduk(p.nama ? p : { nama: '?', gambar: p.gambar }, 'pratonton') + '</span>' +
        '<label class="btn kedua kecil">Muat naik gambar<input type="file" accept="image/*" id="failGambar" hidden></label></div>' +
        '<label style="margin-top:.5rem">atau tampal URL gambar<input name="gambar" type="url" value="' + esc(p.gambar) + '" placeholder="https://"></label></div>' +
      '<label class="cek"><input type="checkbox" name="aktif"' + (p.aktif !== false ? ' checked' : '') + '> Aktif (dipapar di kedai &amp; POS)</label>' +
      '<div id="ralatProduk"></div>' +
      '<div class="deret antara">' + (p.id ? '<button class="btn bahaya" type="button" id="padamProduk">Padam</button>' : '<span></span>') +
        '<button class="btn" type="submit">Simpan</button></div>' +
    '</form>', 'lebar');
  const f = document.getElementById('fProduk');
  const r = document.getElementById('ralatProduk');
  const pratonton = () => { document.getElementById('pratontonGambar').innerHTML = gambarProduk({ nama: f.nama.value || '?', gambar: f.gambar.value }, 'pratonton'); };
  f.gambar.oninput = pratonton;
  document.getElementById('failGambar').onchange = async e => {
    const fail = e.target.files[0]; if (!fail) return;
    r.innerHTML = '<div class="mesej ok"><span class="pusing"></span> Memuat naik gambar…</div>';
    try {
      const data = await kecilkanGambar(fail, 1000, 0.85);
      const j = await panggil('aGambar', { data: data, nama: f.nama.value || 'produk' });
      f.gambar.value = j.url; pratonton(); r.innerHTML = '<div class="mesej ok">Gambar dimuat naik. Tekan Simpan.</div>';
    } catch (x) { r.innerHTML = ralatHtml(x.message); }
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    d.aktif = f.aktif.checked; d.id = p.id || '';
    const b = f.querySelector('[type=submit]'); b.disabled = true;
    try { A.produk = (await panggil('aProdukSimpan', { produk: d })).produk; tutup(); lukisProduk(); toast('Produk disimpan'); }
    catch (x) { r.innerHTML = ralatHtml(x.message); b.disabled = false; }
  };
  const pd = document.getElementById('padamProduk');
  if (pd) pd.onclick = async () => {
    if (!confirm('Padam ' + p.nama + '? (Untuk sorok sementara, nyahtanda "Aktif" sahaja.)')) return;
    try { A.produk = (await panggil('aProdukPadam', { id: p.id })).produk; tutup(); lukisProduk(); toast('Produk dipadam'); }
    catch (x) { r.innerHTML = ralatHtml(x.message); }
  };
}

/* =========================== TETAPAN =========================== */
async function muatTetapan() { A.tetapan = (await panggil('aTetapan')).tetapan; }

async function tabPos() {
  try { await muatTetapan(); } catch (e) { isi().innerHTML = ralatHtml(e.message); return; }
  const t = A.tetapan;
  const medan = (n, l) => '<label>' + l + '<input name="' + n + '" type="number" step="0.01" min="0" inputmode="decimal" value="' + esc(t[n]) + '"></label>';
  isi().innerHTML =
    '<h2>Kos pos</h2>' +
    '<form class="borang kotak" id="fPos">' +
      '<h3>Semenanjung</h3><div class="dua">' + medan('sm_pertama', 'Kg pertama (RM)') + medan('sm_tambahan', 'Setiap kg tambahan (RM)') + '</div>' +
      '<h3>Sabah / Sarawak / Labuan</h3><div class="dua">' + medan('ss_pertama', 'Kg pertama (RM)') + medan('ss_tambahan', 'Setiap kg tambahan (RM)') + '</div>' +
      medan('pos_percuma', 'Pos percuma jika belian (barang) RM … ke atas (0 = tiada)') +
      '<div id="contohPos" class="mesej ok"></div><div id="ralatPos"></div>' +
      '<button class="btn" type="submit">Simpan kos pos</button>' +
    '</form>' +
    '<p class="kecil">Berat dibundarkan ke atas ke kg penuh (cth 1.2 kg = 2 kg). Berat ikut jumlah berat produk dalam troli.</p>';
  const f = document.getElementById('fPos');
  const contoh = () => {
    const x = Object.fromEntries(new FormData(f));
    document.getElementById('contohPos').innerHTML = 'Contoh 2.5 kg (dikira 3 kg), belian RM50: Semenanjung <b>' + rm(kiraPos(2500, 50, 'Selangor', x)) +
      '</b> · Sabah/Sarawak <b>' + rm(kiraPos(2500, 50, 'Sabah', x)) + '</b>';
  };
  f.oninput = contoh; contoh();
  f.onsubmit = e => simpanTetapan(e, f, 'ralatPos');
}

async function tabKedai() {
  try { await muatTetapan(); } catch (e) { isi().innerHTML = ralatHtml(e.message); return; }
  const t = A.tetapan;
  isi().innerHTML =
    '<h2>Tetapan kedai</h2>' +
    '<form class="borang kotak" id="fKedai">' +
      '<label>Nama kedai<input name="nama_kedai" value="' + esc(t.nama_kedai) + '"></label>' +
      '<label>No. WhatsApp kedai (pesanan dihantar ke sini)<input name="whatsapp" type="tel" inputmode="tel" placeholder="cth: 60123456789" value="' + esc(t.whatsapp) + '"></label>' +
      '<div><b>Gambar DuitNow QR</b><p class="kecil" style="margin:.2rem 0 .5rem">Dipapar kepada pelanggan semasa bayar.</p>' +
        '<div class="deret"><span id="pratontonQr">' + (t.qr_url ? '<img class="pratonton" style="object-fit:contain;background:#fff" src="' + esc(t.qr_url) + '" alt="QR">' : '<span class="kecil">Belum ada</span>') + '</span>' +
        '<label class="btn kedua kecil">Muat naik QR<input type="file" accept="image/*" id="failQr" hidden></label></div>' +
        '<label style="margin-top:.5rem">atau URL gambar QR<input name="qr_url" type="url" value="' + esc(t.qr_url) + '"></label></div>' +
      '<div id="ralatKedai"></div>' +
      '<button class="btn" type="submit">Simpan tetapan</button>' +
    '</form>' +
    '<p class="kecil">Alamat dan waktu operasi dalam laman diubah dalam fail config.js.</p>';
  const f = document.getElementById('fKedai');
  document.getElementById('failQr').onchange = async e => {
    const fail = e.target.files[0]; if (!fail) return;
    const r = document.getElementById('ralatKedai');
    r.innerHTML = '<div class="mesej ok"><span class="pusing"></span> Memuat naik QR…</div>';
    try {
      const data = await kecilkanGambar(fail, 1200, 0.92);
      const j = await panggil('aGambar', { data: data, nama: 'duitnow-qr' });
      f.qr_url.value = j.url;
      document.getElementById('pratontonQr').innerHTML = '<img class="pratonton" style="object-fit:contain;background:#fff" src="' + esc(j.url) + '" alt="QR">';
      r.innerHTML = '<div class="mesej ok">QR dimuat naik. Tekan Simpan tetapan.</div>';
    } catch (x) { r.innerHTML = ralatHtml(x.message); }
  };
  f.onsubmit = e => simpanTetapan(e, f, 'ralatKedai');
}

async function simpanTetapan(e, f, idRalat) {
  e.preventDefault();
  const b = f.querySelector('[type=submit]'); b.disabled = true;
  try {
    A.tetapan = (await panggil('aTetapanSimpan', { tetapan: Object.fromEntries(new FormData(f)) })).tetapan;
    document.getElementById(idRalat).innerHTML = '<div class="mesej ok">Disimpan.</div>'; toast('Tetapan disimpan');
  } catch (x) { document.getElementById(idRalat).innerHTML = ralatHtml(x.message); }
  b.disabled = false;
}

/* =========================== SLIDER =========================== */
const SLIDER_MAKS = 8;
const WARNA_SLAID = [['gula', 'Coklat gula melaka'], ['pandan', 'Hijau pandan'], ['santan', 'Krim santan']];

function ralatBackendLama(m) {
  return /tidak dikenali/i.test(m) ? 'Backend belum dikemas kini untuk ciri ini. Tampal Code.gs terbaru dalam Apps Script, kemudian Deploy → Manage deployments → Edit → New version.' : m;
}

async function tabSlider() {
  if (!A.produk.length) { try { A.produk = (await panggil('aProduk')).produk; } catch (e) {} }
  try { A.slider = (await panggil('aSlider')).slider || []; }
  catch (e) { isi().innerHTML = ralatHtml(ralatBackendLama(e.message)); return; }
  lukisSlider();
}

function lukisSlider() {
  const n = A.slider.length;
  isi().innerHTML =
    '<div class="deret antara" style="margin-bottom:.5rem"><h2 style="margin:0">Slider (' + n + '/' + SLIDER_MAKS + ')</h2>' +
    '<button class="btn" type="button" id="tambahSlaid"' + (n >= SLIDER_MAKS ? ' disabled' : '') + '>+ Tambah poster</button></div>' +
    '<p class="kecil">Poster dipapar di bahagian atas kedai, bertukar setiap 5 saat. Poster komputer 1600 × 900 (16:9). Poster telefon 1080 × 1350 (4:5), pilihan tetapi disyorkan. Tulis ayat terus dalam poster. ' +
      (n ? '' : 'Belum ada poster, jadi kedai memaparkan 3 slaid teks lalai.') + '</p>' +
    (n ? A.slider.map((s, i) =>
      '<div class="kotak baris-slaid">' +
        (s.gambar ? '<img class="mini-lebar" src="' + esc(s.gambar) + '" alt="">' : '<div class="mini-lebar slaid-mini w-' + esc(s.warna) + '"></div>') +
        (s.gambar_mobile ? '<img class="mini-tegak" src="' + esc(s.gambar_mobile) + '" alt="">' : '<div class="mini-tegak kosong-g">tiada</div>') +
        '<div><b>' + esc(s.tajuk || '(tiada tajuk)') + '</b> ' + (s.aktif ? '' : '<span class="pil mati">Tidak aktif</span>') +
          '<div class="kecil">' + (s.pautan ? 'Pautan: ' + esc(s.pautan) : 'Tiada pautan') + (s.gambar && !s.gambar_mobile ? ' · tiada poster telefon' : '') + (s.gambar ? '' : ' · slaid teks lama') + '</div></div>' +
        '<div class="deret" style="gap:.3rem">' +
          '<button class="btn kedua kecil" type="button" data-naik="' + i + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="Naik">&uarr;</button>' +
          '<button class="btn kedua kecil" type="button" data-turun="' + i + '"' + (i === n - 1 ? ' disabled' : '') + ' aria-label="Turun">&darr;</button>' +
          '<button class="btn kedua kecil" type="button" data-ubah="' + i + '">Ubah</button></div>' +
      '</div>').join('') : '') +
    '<h3 style="margin-top:1.5rem">Pratonton</h3><section class="slider" id="pratontonSlider" style="border-radius:14px"></section>';
  const aktif = A.slider.filter(s => s.aktif);
  Slider.pasang(document.getElementById('pratontonSlider'), aktif.length ? aktif : SLIDER_LALAI);
  document.getElementById('tambahSlaid').onclick = () => borangSlaid(-1);
  isi().querySelectorAll('[data-ubah]').forEach(b => { b.onclick = () => borangSlaid(+b.dataset.ubah); });
  isi().querySelectorAll('[data-naik],[data-turun]').forEach(b => {
    b.onclick = () => {
      const i = +(b.dataset.naik || b.dataset.turun), j = b.dataset.naik ? i - 1 : i + 1;
      const a = A.slider.slice(); const t = a[i]; a[i] = a[j]; a[j] = t;
      simpanSlider(a, 'Susunan disimpan');
    };
  });
}

/* Medan gambar dengan potongan automatik ikut nisbah (dimuat naik ke Google Drive melalui aGambar) */
function medanGambar(id, label, url, nota, nisbahCss) {
  return '<div class="medan-gambar"><b>' + label + '</b>' +
    '<div class="pg" style="--nisbah:' + nisbahCss + '">' +
      '<div class="pg-pratonton" id="' + id + 'P">' + (url ? '<img src="' + esc(url) + '" alt="">' : '<span>Tiada gambar</span>') + '</div>' +
      '<div><div class="deret"><label class="btn kedua kecil">Muat naik gambar<input type="file" accept="image/*" id="' + id + 'F" hidden></label>' +
        '<button class="btn kedua kecil" type="button" id="' + id + 'X">Buang</button></div>' +
        '<p class="kecil" id="' + id + 'S" style="margin:.4rem 0 0">' + nota + '</p>' +
        '<label style="margin-top:.4rem">atau URL gambar<input id="' + id + '" type="url" placeholder="https://" value="' + esc(url || '') + '"></label></div>' +
    '</div></div>';
}
function pasangMedanGambar(id, nisbah, lebar, nama, butangSimpan) {
  const input = document.getElementById(id), p = document.getElementById(id + 'P'), st = document.getElementById(id + 'S');
  const papar = () => { const g = input.value.trim(); p.innerHTML = g ? '<img src="' + esc(g) + '" alt="">' : '<span>Tiada gambar</span>'; };
  input.oninput = papar;
  document.getElementById(id + 'X').onclick = () => { input.value = ''; papar(); };
  document.getElementById(id + 'F').onchange = async e => {
    const fail = e.target.files[0]; if (!fail) return;
    st.innerHTML = '<span class="pusing"></span> Memproses gambar…';
    if (butangSimpan) butangSimpan.disabled = true;
    try {
      const data = await potongGambar(fail, nisbah, lebar);
      p.innerHTML = '<img src="' + data + '" alt="">';
      st.innerHTML = '<span class="pusing"></span> Memuat naik…';
      const j = await panggil('aGambar', { data: data, nama: nama });
      input.value = j.url; papar(); st.textContent = 'Gambar sedia. Tekan Simpan.';
    } catch (x) { st.textContent = x.message || 'Gagal memuat naik gambar.'; papar(); }
    if (butangSimpan) butangSimpan.disabled = false;
    e.target.value = '';
  };
}

async function simpanSlider(senarai, mesej, elRalat) {
  try {
    A.slider = (await panggil('aSliderSimpan', { slider: senarai })).slider || [];
    tutup(); lukisSlider(); toast(mesej);
    return true;
  } catch (x) {
    const m = ralatBackendLama(x.message);
    if (elRalat) elRalat.innerHTML = ralatHtml(m); else toast(m);
    return false;
  }
}

function borangSlaid(i) {
  const s = i >= 0 ? A.slider[i] : { aktif: true, pautan: '/#produk' };
  buka(
    '<div class="dlg-kepala"><h2>' + (i >= 0 ? 'Ubah poster' : 'Poster baharu') + '</h2><button class="x" type="button" onclick="tutup()">×</button></div>' +
    '<form class="borang" id="fSlaid">' +
      '<p class="kecil" style="margin:0">Poster komputer 1600 × 900 (16:9). Poster telefon 1080 × 1350 (4:5), pilihan tetapi disyorkan. Gambar dipotong ke tengah ikut nisbah.</p>' +
      medanGambar('sG', 'Poster komputer (16:9)', s.gambar, 'Dipotong ke 1600 × 900.', '16 / 9') +
      medanGambar('sM', 'Poster telefon (4:5)', s.gambar_mobile, 'Dipotong ke 1080 × 1350. Dipapar pada skrin 640px ke bawah.', '4 / 5') +
      '<label>Tajuk (untuk pembaca skrin &amp; Google, tidak dipapar)<input name="tajuk" maxlength="80" value="' + esc(s.tajuk) + '" placeholder="cth: Dodol kacau kawah dari Kampung Kundur"></label>' +
      '<label>Pautan bila poster ditekan (pilihan)<input name="pautan" list="senaraiPautan" value="' + esc(s.pautan) + '" placeholder="/#produk"><datalist id="senaraiPautan"><option value="/#produk"><option value="/artikel/">' +
        A.produk.map(p => '<option value="#p=' + esc(p.id) + '">' + esc(p.nama) + '</option>').join('') + '</datalist></label>' +
      '<p class="kecil" style="margin:-.4rem 0 0">/#produk = senarai produk. #p=ID = buka satu produk. /artikel/?a=slug = satu artikel. Atau pautan penuh https://</p>' +
      '<label class="cek"><input type="checkbox" name="aktif"' + (s.aktif !== false ? ' checked' : '') + '> Aktif (dipapar di kedai)</label>' +
      '<div id="ralatSlaid"></div>' +
      '<div class="deret antara">' + (i >= 0 ? '<button class="btn bahaya" type="button" id="padamSlaid">Padam</button>' : '<span></span>') +
        '<button class="btn" type="submit">Simpan</button></div>' +
    '</form>', 'lebar');
  const f = document.getElementById('fSlaid');
  const r = document.getElementById('ralatSlaid');
  const bSimpan = f.querySelector('[type=submit]');
  pasangMedanGambar('sG', 16 / 9, 1600, 'slaid-komputer', bSimpan);
  pasangMedanGambar('sM', 4 / 5, 1080, 'slaid-telefon', bSimpan);
  f.onsubmit = async e => {
    e.preventDefault();
    const d = Object.assign({}, s, {
      id: s.id || '', tajuk: f.tajuk.value.trim(), pautan: f.pautan.value.trim(), aktif: f.aktif.checked,
      gambar: document.getElementById('sG').value.trim(), gambar_mobile: document.getElementById('sM').value.trim()
    });
    if (!d.gambar) { r.innerHTML = ralatHtml('Muat naik poster komputer (16:9).'); return; }
    if (!Slider.gambarSah(d.gambar) || (d.gambar_mobile && !Slider.gambarSah(d.gambar_mobile))) { r.innerHTML = ralatHtml('URL gambar mesti bermula https://'); return; }
    if (d.pautan && !Slider.pautanSah(d.pautan)) { r.innerHTML = ralatHtml('Pautan mesti bermula / (cth /#produk), # atau https://'); return; }
    // Poster: teks ada dalam gambar, jadi teks slaid lama dikosongkan
    d.subtajuk = ''; d.butang = '';
    const a = A.slider.slice();
    if (i >= 0) a[i] = d; else a.push(d);
    bSimpan.disabled = true;
    if (!(await simpanSlider(a, 'Poster disimpan', r))) bSimpan.disabled = false;
  };
  const pd = document.getElementById('padamSlaid');
  if (pd) pd.onclick = () => {
    if (!confirm('Padam poster ini? (Untuk sorok sementara, nyahtanda "Aktif" sahaja.)')) return;
    simpanSlider(A.slider.filter((x, j) => j !== i), 'Poster dipadam', r);
  };
}

/* =========================== ARTIKEL =========================== */
function slugDari(t) {
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
}

async function tabArtikel() {
  try { A.artikel = (await panggil('aArtikel')).artikel || []; }
  catch (e) { isi().innerHTML = ralatHtml(ralatBackendLama(e.message)); return; }
  lukisArtikel();
}

function lukisArtikel() {
  isi().innerHTML =
    '<div class="deret antara" style="margin-bottom:1rem"><h2 style="margin:0">Artikel (' + A.artikel.length + ')</h2>' +
    '<button class="btn" type="button" id="tambahArtikel">+ Tulis artikel</button></div>' +
    (A.artikel.length ? A.artikel.map(a =>
      '<div class="kotak baris-produk">' +
        (a.gambar ? '<img class="mini" src="' + esc(a.gambar) + '" alt="">' : '<div class="mini slaid-mini w-gula"></div>') +
        '<div><b>' + esc(a.tajuk) + '</b> ' + (a.terbit ? '<span class="pil bayar">Diterbitkan</span>' : '<span class="pil mati">Draf</span>') +
          '<div class="kecil">' + esc(tarikhPapar(a.tarikh)) + ' · /artikel/?a=' + esc(a.slug) + '</div></div>' +
        '<div class="deret" style="gap:.3rem">' +
          (a.terbit ? '<a class="btn kedua kecil" href="../artikel/?a=' + esc(encodeURIComponent(a.slug)) + '" target="_blank" rel="noopener">Lihat</a>' : '') +
          '<button class="btn kedua kecil" type="button" data-id="' + esc(a.id) + '">Ubah</button></div>' +
      '</div>').join('') : '<p class="kosong">Belum ada artikel. Bahagian Artikel di laman utama disorok sehingga ada artikel diterbitkan.</p>');
  document.getElementById('tambahArtikel').onclick = () => borangArtikel({ terbit: false, tarikh: hariIniMY() });
  isi().querySelectorAll('[data-id]').forEach(b => { b.onclick = () => borangArtikel(A.artikel.filter(a => a.id === b.dataset.id)[0]); });
}

function borangArtikel(a) {
  buka(
    '<div class="dlg-kepala"><h2>' + (a.id ? 'Ubah artikel' : 'Artikel baharu') + '</h2><button class="x" type="button" onclick="tutup()">×</button></div>' +
    '<form class="borang" id="fArtikel">' +
      '<label>Tajuk<input name="tajuk" required maxlength="120" value="' + esc(a.tajuk) + '"></label>' +
      '<div class="dua"><label>Slug (alamat)<input name="slug" maxlength="80" pattern="[a-z0-9\\-]*" value="' + esc(a.slug) + '" placeholder="auto dari tajuk"></label>' +
        '<label>Tarikh<input name="tarikh" type="date" value="' + esc(a.tarikh || hariIniMY()) + '"></label></div>' +
      '<p class="kecil" style="margin:-.4rem 0 0" id="contohAlamat"></p>' +
      '<label>Ringkasan (dipapar dalam senarai &amp; carian Google, maks 300 aksara)<textarea name="ringkasan" maxlength="300" rows="2">' + esc(a.ringkasan) + '</textarea></label>' +
      medanGambar('aG', 'Gambar kad (1:1)', a.gambar, 'Dipotong ke 800 × 800. Dipapar dalam carousel artikel di laman utama dan senarai artikel.', '1 / 1') +
      medanGambar('aB', 'Gambar halaman artikel (1200 × 630)', a.gambar_besar, 'Dipapar di atas artikel dan bila pautan dikongsi (WhatsApp, Facebook). Jika tiada, gambar kad digunakan.', '1200 / 630') +
      '<div><b>Isi artikel</b>' +
        '<p class="kecil" style="margin:.2rem 0 .5rem">## Tajuk kecil · **tebal** · *condong* · - senarai · 1. senarai bernombor · &gt; petikan · [teks](https://pautan) · ![keterangan](https://gambar). Baris kosong = perenggan baharu. ' +
        '<label class="btn kedua kecil" style="display:inline-flex;font-weight:800">Masukkan gambar<input type="file" accept="image/*" id="failIsi" hidden></label></p>' +
        '<div class="penulis"><textarea name="isi" id="isiArtikel" aria-label="Isi artikel">' + esc(a.isi) + '</textarea>' +
        '<div><div class="kecil" style="margin-bottom:.3rem">Pratonton</div><div class="pratonton-artikel artikel-isi" id="pratontonIsi"></div></div></div></div>' +
      '<label class="cek"><input type="checkbox" name="terbit"' + (a.terbit ? ' checked' : '') + '> Terbitkan (dipapar di laman)</label>' +
      '<div id="ralatArtikel"></div>' +
      '<div class="deret antara">' + (a.id ? '<button class="btn bahaya" type="button" id="padamArtikel">Padam</button>' : '<span></span>') +
        '<button class="btn" type="submit">Simpan</button></div>' +
    '</form>', 'sangat-lebar');
  const f = document.getElementById('fArtikel');
  const r = document.getElementById('ralatArtikel');
  let slugManual = !!a.slug;
  const alamat = () => { document.getElementById('contohAlamat').textContent = 'Alamat: ' + location.origin + '/artikel/?a=' + (f.slug.value || slugDari(f.tajuk.value) || '…'); };
  const pratonton = () => { document.getElementById('pratontonIsi').innerHTML = ArtikelMD.html(f.isi.value) || '<p class="kecil">Kosong</p>'; };
  f.tajuk.oninput = () => { if (!slugManual) f.slug.value = slugDari(f.tajuk.value); alamat(); };
  f.slug.oninput = () => { slugManual = !!f.slug.value; alamat(); };
  f.slug.onblur = () => { f.slug.value = slugDari(f.slug.value); alamat(); };
  let tunda = null;
  f.isi.oninput = () => { clearTimeout(tunda); tunda = setTimeout(pratonton, 150); };
  alamat(); pratonton();
  const bSimpanA = f.querySelector('[type=submit]');
  pasangMedanGambar('aG', 1, 800, 'artikel-kad', bSimpanA);
  pasangMedanGambar('aB', 1200 / 630, 1200, 'artikel-besar', bSimpanA);
  const muatNaik = async (fail, nama) => {
    r.innerHTML = '<div class="mesej ok"><span class="pusing"></span> Memuat naik gambar…</div>';
    const data = await kecilkanGambar(fail, 1600, 0.84);
    const j = await panggil('aGambar', { data: data, nama: nama });
    r.innerHTML = '';
    return j.url;
  };
  document.getElementById('failIsi').onchange = async e => {
    const fail = e.target.files[0]; if (!fail) return;
    try {
      const url = await muatNaik(fail, 'artikel-isi');
      const t = f.isi, p = t.selectionStart || t.value.length;
      const sisip = '\n\n![](' + url + ')\n\n';
      t.value = t.value.slice(0, p) + sisip + t.value.slice(p);
      pratonton(); r.innerHTML = '<div class="mesej ok">Gambar dimasukkan. Tulis keterangan di antara [ ] jika mahu.</div>';
    } catch (x) { r.innerHTML = ralatHtml(x.message); }
    e.target.value = '';
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    d.terbit = f.terbit.checked; d.id = a.id || '';
    d.slug = slugDari(d.slug) || slugDari(d.tajuk);
    d.gambar = document.getElementById('aG').value.trim();
    d.gambar_besar = document.getElementById('aB').value.trim();
    if ((d.gambar && !/^https:\/\//.test(d.gambar)) || (d.gambar_besar && !/^https:\/\//.test(d.gambar_besar))) { r.innerHTML = ralatHtml('URL gambar mesti bermula https://'); return; }
    const b = f.querySelector('[type=submit]'); b.disabled = true;
    try {
      A.artikel = (await panggil('aArtikelSimpan', { artikel: d })).artikel || [];
      tutup(); lukisArtikel(); toast(d.terbit ? 'Artikel disimpan & diterbitkan' : 'Draf disimpan');
    } catch (x) { r.innerHTML = ralatHtml(ralatBackendLama(x.message)); b.disabled = false; }
  };
  const pd = document.getElementById('padamArtikel');
  if (pd) pd.onclick = async () => {
    if (!confirm('Padam artikel "' + a.tajuk + '"? (Untuk sorok sahaja, nyahtanda "Terbitkan".)')) return;
    try { A.artikel = (await panggil('aArtikelPadam', { id: a.id })).artikel || []; tutup(); lukisArtikel(); toast('Artikel dipadam'); }
    catch (x) { r.innerHTML = ralatHtml(x.message); }
  };
}
