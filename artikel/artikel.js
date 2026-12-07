/* ============ IKS Kundur Mart – artikel/artikel.js ============
 * /artikel/          senarai artikel yang diterbitkan
 * /artikel/?a=SLUG   baca satu artikel
 */
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('tahun').textContent = new Date().getFullYear();
  const slug = new URLSearchParams(location.search).get('a');
  if (slug) bacaArtikel(slug); else senarai();
});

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
  return '<a class="kad-artikel" href="?a=' + esc(encodeURIComponent(a.slug)) + '">' +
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
  el.innerHTML = '<div class="baca"><h1>Artikel</h1>' +
    (artikel.length ? '<div class="senarai-artikel">' + artikel.map(kadArtikelSenarai).join('') + '</div>'
      : '<p class="kosong">Belum ada artikel.</p>') +
    '</div>';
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
    el.innerHTML = '<div class="baca"><a class="balik" href="./">&larr; Semua artikel</a>' +
      (ralat ? ralatHtml(ralat) : '<h1>Artikel tidak dijumpai</h1><p>Artikel ini mungkin telah dipadam atau belum diterbitkan.</p>') + '</div>';
    return;
  }
  const nama = document.querySelector('[data-nama]').textContent || 'IKS Kundur';
  const ket = a.ringkasan || String(a.isi || '').replace(/[#*>\[\]()!_`-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
  // Gambar halaman/kongsi 1200×630; jika tiada, guna gambar kad 1:1
  const besar = a.gambar_besar || a.gambar;
  setMeta(a.tajuk + ' – ' + nama, ket, besar);
  el.innerHTML =
    '<article class="baca">' +
      '<a class="balik" href="./">&larr; Semua artikel</a>' +
      '<h1>' + esc(a.tajuk) + '</h1>' +
      (a.tarikh ? '<p class="meta"><time datetime="' + esc(a.tarikh) + '">' + esc(tarikhPapar(a.tarikh)) + '</time></p>' : '') +
      (besar ? '<img class="muka" src="' + esc(besar) + '" alt="">' : '') +
      '<div class="artikel-isi">' + ArtikelMD.html(a.isi) + '</div>' +
      '<p style="margin-top:2rem"><a class="btn emas" href="../#produk">Lihat produk di kedai</a></p>' +
    '</article>';
}
