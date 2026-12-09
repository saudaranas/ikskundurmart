function urlArtikel(slug) { return '/artikel/' + encodeURIComponent(slug) + '/'; }
/* ============ IKS Kundur Mart – artikel/artikel.js ============
 * /artikel/          senarai artikel yang diterbitkan
 * /artikel/SLUG/     baca satu artikel (?a=SLUG lama dialih ke URL bersih)
 */
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('tahun').textContent = new Date().getFullYear();
  const qa = new URLSearchParams(location.search).get('a');
  const m = location.pathname.match(/^\/artikel\/([^/]+)\/?$/);
  const slug = qa || (m ? decodeURIComponent(m[1]) : null);
  if (qa) history.replaceState(null, '', urlArtikel(qa));
  if (slug) bacaArtikel(slug); else senarai();
});

/* ---------- Sidebar kanan: cari, artikel terkini, produk pilihan, kedai ---------- */
let _semuaArtikel = null;
async function semuaArtikel() {
  if (_semuaArtikel) return _semuaArtikel;
  try { _semuaArtikel = adaApi() ? ((await api('artikel')).artikel || []) : []; } catch (e) { _semuaArtikel = []; }
  return _semuaArtikel;
}
function susun(utamaHtml) {
  return '<div class="susun-baca"><div class="lajur-utama">' + utamaHtml + '</div>' +
    '<aside class="sisi" id="sisi" aria-label="Sidebar">' +
      '<section class="kotak-sisi"><h2>Cari artikel</h2>' +
        '<form id="borangCari" role="search"><input type="search" id="cariArtikel" placeholder="Contoh: dodol" aria-label="Cari artikel"></form></section>' +
      '<section class="kotak-sisi" id="sisiTerkini" hidden><h2>Artikel terkini</h2><ul class="senarai-sisi"></ul></section>' +
      '<section class="kotak-sisi" id="sisiProduk" hidden><h2>Produk pilihan</h2><div class="produk-sisi"></div>' +
        '<a class="btn kecil" href="/#produk">Lihat semua produk</a></section>' +
      '<section class="kotak-sisi"><h2>Singgah ke kedai</h2><p>' + esc(IKS.ALAMAT) + '</p><p>' + IKS.WAKTU.map(esc).join('<br>') + '</p>' +
        '<a class="btn kecil kedua" href="' + esc(IKS.MAPS) + '" target="_blank" rel="noopener">Buka di Google Maps</a></section>' +
    '</aside></div>';
}
async function isiSisi(slugKini, padanCari) {
  const borang = document.getElementById('borangCari'), input = document.getElementById('cariArtikel');
  const q = new URLSearchParams(location.search).get('q') || '';
  input.value = q;
  borang.onsubmit = e => { e.preventDefault(); if (padanCari) padanCari(input.value); else location.href = '/artikel/?q=' + encodeURIComponent(input.value.trim()); };
  if (padanCari) input.oninput = () => padanCari(input.value);
  const art = await semuaArtikel();
  if (art.length) {
    const t = document.getElementById('sisiTerkini');
    t.querySelector('ul').innerHTML = art.slice(0, 6).map(a => '<li' + (a.slug === slugKini ? ' class="kini"' : '') + '><a href="' + esc(urlArtikel(a.slug)) + '">' +
      esc(a.tajuk) + '</a>' + (a.tarikh ? '<time>' + esc(tarikhPapar(a.tarikh)) + '</time>' : '') + '</li>').join('');
    t.hidden = false;
  }
  if (!adaApi()) return;
  try {
    const pr = ((await api('produk')).produk || []).filter(p => p.aktif !== false && p.nama).slice(0, 3);
    if (!pr.length) return;
    const box = document.getElementById('sisiProduk');
    box.querySelector('.produk-sisi').innerHTML = pr.map(p => '<a class="item-sisi" href="/#produk">' + gambarProduk(p, 'gambar-sisi') +
      '<span><b>' + esc(p.nama) + '</b><span class="harga">' + rm(p.harga) + '</span></span></a>').join('');
    box.hidden = false;
  } catch (e) { /* sidebar produk pilihan sahaja; abaikan ralat */ }
}

function setMeta(tajuk, keterangan, gambar) {
  document.title = tajuk;
  const set = (sel, attr, nilai) => {
    let m = document.querySelector(sel);
    if (!m) { m = document.createElement('meta'); m.setAttribute(attr, sel.match(/"(.+)"/)[1]); document.head.appendChild(m); }
    m.setAttribute('content', nilai);
  };
  set('meta[name="description"]', 'name', keterangan);
  set('meta[property="og:title"]', 'property', tajuk);
  set('meta[property="og:description"]', 'property', keterangan);
  if (gambar) set('meta[property="og:image"]', 'property', gambar);
}

function kadArtikelSenarai(a) {
  return '<a class="kad-artikel" href="' + esc(urlArtikel(a.slug)) + '">' +
    ((a.gambar || a.gambar_besar) ? '<img src="' + esc(a.gambar || a.gambar_besar) + '" alt="" loading="lazy">' : '') +
    '<span class="isi">' + (a.tarikh ? '<time datetime="' + esc(a.tarikh) + '">' + esc(tarikhPapar(a.tarikh)) + '</time>' : '') +
      '<b>' + esc(a.tajuk) + '</b>' + (a.ringkasan ? '<span class="ringkas-teks">' + esc(a.ringkasan) + '</span>' : '') + '</span></a>';
}

async function senarai() {
  const el = document.getElementById('utama');
  let artikel = [];
  if (adaApi()) {
    try { artikel = (await api('artikel')).artikel || []; }
    catch (e) {
      // Backend yang belum dikemas kini tiada aksi "artikel" → anggap belum ada artikel
      if (!/tidak dikenali/i.test(e.message)) { el.innerHTML = '<div class="baca">' + ralatHtml(e.message) + '</div>'; return; }
    }
  }
  _semuaArtikel = artikel;
  el.innerHTML = susun('<div class="baca"><h1>Artikel</h1>' +
    (artikel.length ? '<p class="kosong" id="tiadaPadan" hidden>Tiada artikel yang sepadan.</p><div class="senarai-artikel" id="senaraiArtikel">' + artikel.map(kadArtikelSenarai).join('') + '</div>'
      : '<p class="kosong">Belum ada artikel.</p>') +
    '</div>');
  const tapis = q => {
    const k = String(q || '').toLowerCase().trim();
    const kad = document.querySelectorAll('#senaraiArtikel .kad-artikel');
    let n = 0;
    kad.forEach((c, i) => { const a = artikel[i]; const ok = !k || (a.tajuk + ' ' + (a.ringkasan || '') + ' ' + (a.isi || '')).toLowerCase().includes(k); c.hidden = !ok; if (ok) n++; });
    const t = document.getElementById('tiadaPadan'); if (t) t.hidden = n > 0;
  };
  isiSisi(null, tapis);
  const q = new URLSearchParams(location.search).get('q'); if (q) tapis(q);
}

async function bacaArtikel(slug) {
  const el = document.getElementById('utama');
  let a = null, ralat = '';
  if (adaApi()) {
    try { a = (await api('artikelSatu', { slug: slug })).artikel; }
    catch (e) { ralat = /tidak dikenali|tidak dijumpai/i.test(e.message) ? '' : e.message; }
  }
  if (!a) {
    setMeta('Artikel tidak dijumpai – IKS Kundur', 'Artikel dari IKS Kundur.');
    el.innerHTML = '<div class="baca"><a class="balik" href="/artikel/">&larr; Semua artikel</a>' +
      (ralat ? ralatHtml(ralat) : '<h1>Artikel tidak dijumpai</h1><p>Artikel ini mungkin telah dipadam atau belum diterbitkan.</p>') + '</div>';
    return;
  }
  const nama = document.querySelector('[data-nama]').textContent || 'IKS Kundur';
  const ket = a.ringkasan || String(a.isi || '').replace(/[#*>\[\]()!_`-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
  // Gambar halaman/kongsi 1200×630; jika tiada, guna gambar kad 1:1
  const besar = a.gambar_besar || a.gambar;
  setMeta(a.tajuk + ' – ' + nama, ket, besar);
  el.innerHTML = susun(
    '<article class="baca">' +
      '<a class="balik" href="/artikel/">&larr; Semua artikel</a>' +
      '<h1>' + esc(a.tajuk) + '</h1>' +
      (a.tarikh ? '<p class="meta"><time datetime="' + esc(a.tarikh) + '">' + esc(tarikhPapar(a.tarikh)) + '</time></p>' : '') +
      (besar ? '<img class="muka" src="' + esc(besar) + '" alt="">' : '') +
      '<div class="artikel-isi">' + ArtikelMD.html(a.isi) + '</div>' +
      '<div class="hujung-artikel">' +
        '<a class="btn wa" href="https://wa.me/?text=' + encodeURIComponent(a.tajuk + ' ' + location.origin + urlArtikel(slug)) + '" target="_blank" rel="noopener">Kongsi ke WhatsApp</a>' +
        '<a class="btn emas" href="/#produk">Lihat produk di kedai</a>' +
      '</div>' +
      '<section class="berkaitan" id="berkaitan" hidden><h2>Artikel berkaitan</h2><div class="senarai-artikel"></div></section>' +
    '</article>');
  isiSisi(slug);
  artikelBerkaitan(a);
}

/* Artikel berkaitan: 3 artikel lain, diutamakan yang berkongsi perkataan dalam tajuk */
async function artikelBerkaitan(a) {
  const henti = new Set('dan dari di ke untuk yang dengan cara apa ini itu iks kundur supaya lebih'.split(' '));
  const kata = t => String(t || '').toLowerCase().split(/[^a-z0-9]+/).filter(k => k.length > 2 && !henti.has(k));
  const asas = new Set(kata(a.tajuk + ' ' + (a.ringkasan || '')));
  const lain = (await semuaArtikel()).filter(x => x.slug !== a.slug)
    .map((x, i) => ({ x: x, skor: kata(x.tajuk + ' ' + (x.ringkasan || '')).filter(k => asas.has(k)).length, i: i }))
    .sort((p, q) => q.skor - p.skor || p.i - q.i).slice(0, 3).map(o => o.x);
  if (!lain.length) return;
  const el = document.getElementById('berkaitan');
  el.querySelector('.senarai-artikel').innerHTML = lain.map(kadArtikelSenarai).join('');
  el.hidden = false;
}
