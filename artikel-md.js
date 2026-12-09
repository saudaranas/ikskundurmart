/* ============ IKS Kundur Mart – artikel-md.js ============
 * Markdown terhad untuk artikel. Semua teks di-escape dahulu; HTML mentah
 * dipapar sebagai teks biasa. Disokong:
 *   ## Tajuk, ### Subtajuk        perenggan (baris kosong memisahkan)
 *   **tebal**, *condong*          - senarai / 1. senarai bernombor
 *   > petikan                     ![keterangan](https://gambar.jpg)
 *   [teks](https://pautan) atau [teks](#produk) / [teks](/artikel/)
 */
const ArtikelMD = (() => {
  const urlGambar = u => /^https:\/\/[^\s"'<>\\()]+$/.test(u);
  const urlPautan = u => /^https:\/\/[^\s"'<>\\]+$/.test(u) || /^#[\w\-=.]*$/.test(u) || /^\/[\w\-./?=&%#]*$/.test(u) || /^\.\.?\/[\w\-./?=&%]*$/.test(u);

  function sebaris(t) {
    const re = /!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|\*([^*\s][^*]*?)\*/g;
    let out = '', i = 0, m;
    while ((m = re.exec(t))) {
      out += esc(t.slice(i, m.index));
      if (m[2] !== undefined) {
        out += urlGambar(m[2]) ? '<img src="' + esc(m[2]) + '" alt="' + esc(m[1]) + '" loading="lazy">' : esc(m[0]);
      } else if (m[4] !== undefined) {
        if (urlPautan(m[4])) {
          const luar = /^https:/.test(m[4]);
          out += '<a href="' + esc(String(m[4]).replace(/^(https:\/\/ikskundurmart\.com)?\/artikel\/\?a=([^&#]+)$/, '/artikel/$2/')) + '"' + (luar ? ' target="_blank" rel="noopener nofollow"' : '') + '>' + sebaris(m[3]) + '</a>';
        } else out += esc(m[0]);
      } else if (m[5] !== undefined) out += '<strong>' + sebaris(m[5]) + '</strong>';
      else out += '<em>' + sebaris(m[6]) + '</em>';
      i = re.lastIndex;
    }
    return out + esc(t.slice(i));
  }

  function html(md) {
    const baris = String(md || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let para = [], senarai = null, petik = [];
    const tutupPara = () => { if (para.length) { out.push('<p>' + para.map(sebaris).join('<br>') + '</p>'); para = []; } };
    const tutupSenarai = () => { if (senarai) { out.push('<' + senarai.jenis + '>' + senarai.item.map(x => '<li>' + sebaris(x) + '</li>').join('') + '</' + senarai.jenis + '>'); senarai = null; } };
    const tutupPetik = () => { if (petik.length) { out.push('<blockquote><p>' + petik.map(sebaris).join('<br>') + '</p></blockquote>'); petik = []; } };
    const tutupSemua = () => { tutupPara(); tutupSenarai(); tutupPetik(); };
    baris.forEach(b => {
      const t = b.trim();
      let m;
      if (!t) { tutupSemua(); return; }
      if ((m = t.match(/^(#{1,3})\s+(.+)$/))) { tutupSemua(); const h = m[1].length === 3 ? 'h3' : 'h2'; out.push('<' + h + '>' + sebaris(m[2]) + '</' + h + '>'); return; }
      if ((m = t.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/))) {
        tutupSemua();
        if (urlGambar(m[2])) out.push('<figure><img src="' + esc(m[2]) + '" alt="' + esc(m[1]) + '" loading="lazy">' + (m[1] ? '<figcaption>' + esc(m[1]) + '</figcaption>' : '') + '</figure>');
        else out.push('<p>' + esc(t) + '</p>');
        return;
      }
      if ((m = t.match(/^[-*]\s+(.+)$/)) || (m = t.match(/^\d+[.)]\s+(.+)$/))) {
        const jenis = /^\d/.test(t) ? 'ol' : 'ul';
        tutupPara(); tutupPetik();
        if (senarai && senarai.jenis !== jenis) tutupSenarai();
        if (!senarai) senarai = { jenis: jenis, item: [] };
        senarai.item.push(m[1]); return;
      }
      if ((m = t.match(/^>\s?(.*)$/))) { tutupPara(); tutupSenarai(); petik.push(m[1]); return; }
      tutupSenarai(); tutupPetik(); para.push(t);
    });
    tutupSemua();
    return out.join('\n');
  }

  return { html: html };
})();
