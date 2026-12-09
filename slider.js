/* ============ IKS Kundur Mart – slider.js (hero slider kedai) ============
 * Tiada library. Slaid diurus dalam /admin/ → Slider (disimpan dalam Google Sheet).
 * Slaid poster: gambar (komputer 16:9, 1600×900) + gambar_mobile (telefon 4:5, 1080×1350).
 *   Telefon (≤640px) dapat poster 4:5 melalui <picture>, bingkai jadi 4:5. Komputer 16:9.
 * Jika backend belum ada slaid, SLIDER_LALAI (slaid teks) dipaparkan.
 */

// Poster lalai = gambar sebenar kedai (sama seperti dalam Tetapan). Dipakai sebelum data dari Sheet sampai.
const SLIDER_LALAI = [
  { id: 'skedai', warna: 'gula', gambar: 'https://ikskundurmart.com/img/slaid/kedai-komputer.jpg?v=2', gambar_mobile: 'https://ikskundurmart.com/img/slaid/kedai-telefon.jpg?v=2', tajuk: 'Kedai kami di Kampung Kundur Hulu', subtajuk: '', butang: '', pautan: '/#lokasi' },
  { id: 'skacaudodol', warna: 'gula', gambar: 'https://ikskundurmart.com/img/slaid/kacau-dodol-komputer.jpg?v=2', gambar_mobile: 'https://ikskundurmart.com/img/slaid/kacau-dodol-telefon.jpg?v=2', tajuk: 'Dodol Paneh, dikacau di kedai', subtajuk: '', butang: '', pautan: '/#produk' },
  { id: 'sgeraidodol', warna: 'gula', gambar: 'https://ikskundurmart.com/img/slaid/gerai-dodol-komputer.jpg?v=2', gambar_mobile: 'https://ikskundurmart.com/img/slaid/gerai-dodol-telefon.jpg?v=2', tajuk: 'Dodol, wajik dan sirat', subtajuk: '', butang: '', pautan: '/#produk' },
  { id: 'srakkuih', warna: 'gula', gambar: 'https://ikskundurmart.com/img/slaid/rak-kuih-komputer.jpg?v=2', gambar_mobile: 'https://ikskundurmart.com/img/slaid/rak-kuih-telefon.jpg?v=2', tajuk: 'Kuih, kerepek dan buah tangan kampung', subtajuk: '', butang: '', pautan: '/#produk' },
  { id: 'skeluarga', warna: 'gula', gambar: 'https://ikskundurmart.com/img/slaid/keluarga-komputer.jpg?v=2', gambar_mobile: 'https://ikskundurmart.com/img/slaid/keluarga-telefon.jpg?v=2', tajuk: 'Singgah bersama keluarga', subtajuk: '', butang: '', pautan: '/#lokasi' }
];

const Slider = (() => {
  const SELANG = 5000;
  const kurangGerak = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pautanSah = p => /^#[\w\-=.]{0,80}$/.test(p || '') || /^\/(?!\/)[\w\-\/=.?&#%]{0,120}$/.test(p || '') || /^https:\/\/[^\s"'<>\\]+$/.test(p || '');
  const gambarSah = g => /^https:\/\/[^\s"'<>\\()]+$/.test(g || '');
  const anak = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function htmlSlaid(s, i, n) {
    const gambar = gambarSah(s.gambar) ? s.gambar : '';
    const warna = ['gula', 'pandan', 'santan'].indexOf(s.warna) >= 0 ? s.warna : 'gula';
    let btn = '';
    if (s.butang && pautanSah(s.pautan)) {
      const luar = /^https:/.test(s.pautan) && s.pautan.indexOf(location.origin) !== 0;
      btn = '<a class="btn emas" href="' + esc(s.pautan) + '"' + (luar ? ' target="_blank" rel="noopener"' : '') + '>' + esc(s.butang) + '</a>';
    }
    return '<div class="slaid' + (gambar ? ' ada-gambar' : ' w-' + warna) + '" role="group" aria-roledescription="slaid" aria-label="' + (i + 1) + ' daripada ' + n + '">' +
      (gambar ? '<img class="slaid-gambar" alt="" decoding="async" data-src="' + esc(gambar) + '"' + (i === 0 ? ' fetchpriority="high"' : '') + '>' : '') +
      '<div class="slaid-isi wrap">' +
        (s.tajuk ? '<h2>' + esc(s.tajuk) + '</h2>' : '') +
        (s.subtajuk ? '<p>' + esc(s.subtajuk) + '</p>' : '') + btn +
      '</div></div>';
  }

  function htmlPoster(s, i, n) {
    const alt = esc(s.tajuk || 'IKS Kundur');
    const m = gambarSah(s.gambar_mobile) ? s.gambar_mobile : '';
    const muat = i === 0 ? ' fetchpriority="high"' : '';
    const img = m
      ? '<picture><source media="(max-width: 640px)" data-srcset="' + esc(m) + '"><img alt="' + alt + '" decoding="async" data-src="' + esc(s.gambar) + '"' + muat + '></picture>'
      : '<img class="tiada-m" alt="' + alt + '" decoding="async" data-src="' + esc(s.gambar) + '"' + muat + '>';
    let isi = img;
    if (pautanSah(s.pautan)) {
      const luar = /^https:/.test(s.pautan) && s.pautan.indexOf(location.origin) !== 0;
      isi = '<a href="' + esc(s.pautan) + '"' + (luar ? ' target="_blank" rel="noopener"' : '') + '>' + img + '</a>';
    }
    return '<div class="slaid slaid-poster" role="group" aria-roledescription="slaid" aria-label="' + (i + 1) + ' daripada ' + n + '">' + isi + '</div>';
  }

  /** Pasang slider dalam el. Pulangkan objek { henti() }. */
  function pasang(el, senarai, pilihan) {
    pilihan = pilihan || {};
    if (el._slider) el._slider.henti();
    let slaid = (senarai || []).filter(s => s && (s.tajuk || gambarSah(s.gambar)));
    // Ada poster bergambar → mod poster (slaid tanpa gambar tidak dipapar)
    const poster = slaid.filter(s => gambarSah(s.gambar));
    const modPoster = poster.length > 0;
    if (modPoster) slaid = poster;
    if (!slaid.length) { el.innerHTML = ''; el.hidden = true; return null; }
    el.hidden = false;
    const n = slaid.length;
    const statik = !!pilihan.statik;
    const anakKiri = '<button class="slider-anak kiri" type="button" aria-label="Slaid sebelum">' + anak + '</button>';
    const anakKanan = '<button class="slider-anak kanan" type="button" aria-label="Slaid seterusnya">' + anak + '</button>';
    const titikHtml = '<div class="slider-titik">' + slaid.map((s, i) => '<button type="button" data-i="' + i + '" aria-label="Slaid ' + (i + 1) + '"></button>').join('') + '</div>';
    el.classList.toggle('mod-poster', modPoster);
    if (modPoster) {
      const adaMobile = slaid.some(s => gambarSah(s.gambar_mobile));
      el.innerHTML = '<div class="wrap">' +
        '<div class="slaid-bingkai' + (adaMobile ? ' ada-mobile' : '') + '"><div class="slider-trek">' + slaid.map((s, i) => htmlPoster(s, i, n)).join('') + '</div></div>' +
        (n > 1 ? '<div class="slider-kawalan">' + anakKiri + titikHtml + anakKanan + '</div>' : '') +
        '</div>';
    } else {
      el.innerHTML =
        '<div class="slider-trek">' + slaid.map((s, i) => htmlSlaid(s, i, n)).join('') + '</div>' +
        (n > 1 ? anakKiri + anakKanan + titikHtml : '');
    }
    el.setAttribute('aria-roledescription', 'karusel');
    const trek = el.querySelector('.slider-trek');
    const kepingan = [...trek.children];
    const titik = [...el.querySelectorAll('.slider-titik button')];
    let kini = 0, pemasa = null, jeda = 0, mati = false;

    const muatGambar = i => {
      const k = kepingan[(i + n) % n];
      k.querySelectorAll('source[data-srcset]').forEach(so => { so.srcset = so.dataset.srcset; so.removeAttribute('data-srcset'); });
      const img = k.querySelector('img[data-src]');
      if (img) { img.src = img.dataset.src; img.removeAttribute('data-src'); }
    };
    const pergi = (i, segera) => {
      kini = (i + n) % n;
      muatGambar(kini); if (n > 1) muatGambar(kini + 1);
      trek.style.transition = segera ? 'none' : '';
      trek.style.transform = 'translateX(' + (-100 * kini) + '%)';
      kepingan.forEach((k, j) => {
        const aktif = j === kini;
        k.setAttribute('aria-hidden', String(!aktif));
        k.querySelectorAll('a,button').forEach(a => { a.tabIndex = aktif ? 0 : -1; });
      });
      el.classList.toggle('terang', modPoster || kepingan[kini].classList.contains('w-santan'));
      titik.forEach((t, j) => t.setAttribute('aria-current', j === kini ? 'true' : 'false'));
    };
    const berhenti = () => { clearInterval(pemasa); pemasa = null; };
    const mula = () => {
      berhenti();
      if (mati || statik || n < 2 || jeda || document.hidden) return;
      pemasa = setInterval(() => pergi(kini + 1), SELANG);
    };
    const tahan = () => { jeda++; berhenti(); };
    const lepas = () => { jeda = Math.max(0, jeda - 1); mula(); };

    pergi(0, true);
    if (n > 1) {
      el.querySelector('.kiri').onclick = () => { pergi(kini - 1); mula(); };
      el.querySelector('.kanan').onclick = () => { pergi(kini + 1); mula(); };
      el.querySelector('.slider-titik').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { pergi(+b.dataset.i); mula(); } };
      el.onmouseenter = tahan; el.onmouseleave = lepas;
      el.onfocusin = tahan; el.onfocusout = e => { if (!el.contains(e.relatedTarget)) lepas(); };
      el.onkeydown = e => {
        if (e.key === 'ArrowLeft') { pergi(kini - 1); } else if (e.key === 'ArrowRight') { pergi(kini + 1); }
      };

      // Leret (swipe) – jeda semasa sentuh, sambung 4 saat selepas dilepaskan
      let x0 = null, y0 = 0, dx = 0, mendatar = null, lebar = 1, sambung = null;
      trek.addEventListener('touchstart', e => {
        if (e.touches.length !== 1) return;
        clearTimeout(sambung); berhenti();
        x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; mendatar = null; lebar = el.offsetWidth || 1;
      }, { passive: true });
      trek.addEventListener('touchmove', e => {
        if (x0 === null) return;
        const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
        if (mendatar === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) mendatar = Math.abs(mx) > Math.abs(my);
        if (!mendatar) return;
        dx = mx;
        trek.style.transition = 'none';
        trek.style.transform = 'translateX(calc(' + (-100 * kini) + '% + ' + dx + 'px))';
      }, { passive: true });
      const habisSentuh = () => {
        if (x0 === null) return;
        x0 = null;
        if (mendatar && Math.abs(dx) > Math.min(60, lebar * 0.15)) pergi(kini + (dx < 0 ? 1 : -1)); else pergi(kini);
        sambung = setTimeout(mula, 4000);
      };
      trek.addEventListener('touchend', habisSentuh);
      trek.addEventListener('touchcancel', habisSentuh);
    }
    const nampak = () => (document.hidden ? berhenti() : mula());
    document.addEventListener('visibilitychange', nampak);
    mula();

    const api = {
      henti() { mati = true; berhenti(); document.removeEventListener('visibilitychange', nampak); },
      pergi: i => pergi(i)
    };
    el._slider = api;
    return api;
  }

  return { pasang: pasang, pautanSah: pautanSah, gambarSah: gambarSah };
})();
