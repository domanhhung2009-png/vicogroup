// VICO Group Webapp — Application Logic (Full Real Images + Chuẩn Web 13 Lớp + Mini CRM)
(function () {
  const DATA = window.VICO_DATA;
  const STORAGE_KEY_LEADS = 'vico_crm_leads_v1';
  const STORAGE_KEY_RATE = 'vico_rate_limit_v1';
  const ADMIN_PIN = '2026';

  let currentLang = 'vi';
  let currentCategory = 'all';
  let currentSearch = '';
  let currentSlideIdx = 0;
  let slideTimer = null;
  let mapInstance = null;
  let tileLayer = null;
  let currentMapStyle = 'm';
  let mapMarkers = [];

  // ----- 1. TRIỆT TIÊU WATERMARK NETLIFY CHỦ ĐỘNG -----
  function purgeWatermarks() {
    ['[data-netlify-badge]', 'iframe[src*="netlify"]', '#netlify-drawer'].forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => el.remove());
    });
  }
  new MutationObserver(purgeWatermarks).observe(document.documentElement, { childList: true, subtree: true });

  // ----- 2. TIỆN ÍCH AN TOÀN -----
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function checkRateLimit() {
    try {
      const now = Date.now();
      const logs = JSON.parse(localStorage.getItem(STORAGE_KEY_RATE) || '[]').filter((t) => now - t < 60000);
      if (logs.length >= 4) return false;
      logs.push(now);
      localStorage.setItem(STORAGE_KEY_RATE, JSON.stringify(logs));
      return true;
    } catch {
      return true;
    }
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    const bg = type === 'error' ? 'bg-red-600' : type === 'info' ? 'bg-slate-800' : 'bg-emerald-600';
    toast.className = `${bg} text-white px-5 py-3.5 rounded-xl shadow-xl text-sm font-medium flex items-center gap-2.5 transition-all duration-300`;
    toast.innerHTML = `<span>${type === 'error' ? '⚠️' : '✅'}</span><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 3800);
  }

  // ----- 3. SONG NGỮ VI / EN -----
  const I18N = {
    vi: {
      navHome: 'Trang chủ',
      navOem: 'Gia công OEM/ODM',
      navNpp: 'Nhà phân phối',
      navProducts: 'Sản phẩm',
      navFactories: '5 Nhà máy',
      ctaQuote: 'Báo giá OEM',
      heroBadge: 'THÀNH LẬP TỪ 1994 • HƠN 30 NĂM TIÊN PHONG NGÀNH CHẤT TẨY RỬA VIỆT NAM',
      heroTitle: 'Đối Tác Sản Xuất & Gia Công Chất Tẩy Rửa Hàng Đầu Việt Nam',
      heroSub: 'Sở hữu hệ thống 05 nhà máy hiện đại tại Hải Phòng & Bình Dương với tổng công suất trên 300.000 tấn/năm. Đạt chuẩn ISO 9001 & ISO 14001, đồng hành cùng P&G, Kao, Metro, Toyota Tsusho, Wilmar và triệu gia đình Việt.',
      heroCta1: 'Yêu cầu báo giá OEM/ODM',
      heroCta2: 'Đăng ký làm Nhà phân phối',
      route1Title: 'Đặt Gia Công OEM / ODM',
      route1Desc: 'Sản xuất nhãn hàng riêng, xuất khẩu quốc tế, chủ động nguyên liệu LAS.',
      route2Title: 'Hợp Tác Nhà Phân Phối',
      route2Desc: 'Nguồn hàng thiết yếu quay vòng nhanh, chiết khấu trực tiếp từ nhà máy.',
      route3Title: 'Sản Phẩm & Người Tiêu Dùng',
      route3Desc: 'Vì Dân, VICO 5S, VF, Flora, Max100 — kiểm nghiệm Lab quốc tế, an toàn cho gia đình.',
    },
    en: {
      navHome: 'Home',
      navOem: 'OEM / ODM',
      navNpp: 'Distributors',
      navProducts: 'Products',
      navFactories: '5 Factories',
      ctaQuote: 'OEM Quote',
      heroBadge: 'ESTABLISHED 1994 • 30+ YEARS LEADING DETERGENT MANUFACTURER IN VIETNAM',
      heroTitle: 'Vietnam’s Leading Detergent & Home Care OEM/ODM Manufacturer',
      heroSub: 'Operating 05 modern factories in Hai Phong & Binh Duong with 300,000+ tons/year capacity. ISO 9001 & ISO 14001 certified, trusted partner of P&G, Kao, Metro, Toyota Tsusho & Wilmar.',
      heroCta1: 'Request OEM/ODM Quote',
      heroCta2: 'Become a Distributor',
      route1Title: 'OEM / ODM Manufacturing',
      route1Desc: 'Private label & export production with in-house LAS surfactant plant.',
      route2Title: 'Distribution Partnership',
      route2Desc: 'Fast-moving essential products with direct factory pricing & regional support.',
      route3Title: 'Consumer Brands & Trust',
      route3Desc: 'Vi Dan (National Brand), VICO 5S, VF, Flora, Max100 — lab-tested family safety.',
    },
  };

  function applyLanguage(lang) {
    currentLang = lang;
    const dict = I18N[lang];
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });
    const btn = document.getElementById('lang-toggle');
    if (btn) btn.textContent = lang === 'vi' ? 'EN' : 'VI';
  }

  // ----- 4. HERO BANNER SLIDER (ẢNH THẬT TỪ VICOGROUP.COM.VN) -----
  function initHeroSlider() {
    const imgEl = document.getElementById('hero-slide-img');
    const capEl = document.getElementById('hero-slide-caption');
    const dotsEl = document.getElementById('hero-slide-dots');
    if (!imgEl || !dotsEl) return;

    function showSlide(idx) {
      currentSlideIdx = (idx + DATA.heroSlides.length) % DATA.heroSlides.length;
      const slide = DATA.heroSlides[currentSlideIdx];
      imgEl.src = slide.img;
      imgEl.alt = slide.caption;
      if (capEl) capEl.textContent = slide.caption;
      dotsEl.innerHTML = DATA.heroSlides
        .map(
          (_, i) =>
            `<button data-idx="${i}" class="h-2 rounded-full transition-all ${i === currentSlideIdx ? 'w-7 bg-cyan-400' : 'w-2 bg-white/40 hover:bg-white/70'}" aria-label="Slide ${i + 1}"></button>`
        )
        .join('');
      dotsEl.querySelectorAll('button').forEach((b) => {
        b.addEventListener('click', () => {
          showSlide(Number(b.getAttribute('data-idx')));
          resetTimer();
        });
      });
    }

    function resetTimer() {
      clearInterval(slideTimer);
      slideTimer = setInterval(() => showSlide(currentSlideIdx + 1), 4500);
    }

    document.getElementById('hero-prev')?.addEventListener('click', () => {
      showSlide(currentSlideIdx - 1);
      resetTimer();
    });
    document.getElementById('hero-next')?.addEventListener('click', () => {
      showSlide(currentSlideIdx + 1);
      resetTimer();
    });

    showSlide(0);
    resetTimer();
  }

  // ----- 5. RENDER LOGO ĐỐI TÁC THẬT & SẢN PHẨM GIA CÔNG OEM THẬT -----
  function renderPartners() {
    const el = document.getElementById('partners-logo-bar');
    if (!el) return;
    el.innerHTML = DATA.partners
      .map(
        (p) => `
      <div class="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex items-center justify-center shadow-sm hover:shadow transition" title="${escapeHtml(p.name)}">
        <img src="${p.img}" alt="${escapeHtml(p.name)}" class="h-9 sm:h-10 w-auto max-w-[120px] object-contain" loading="lazy" />
      </div>`
      )
      .join('');
  }

  function renderOemSection() {
    const catEl = document.getElementById('oem-categories-grid');
    if (catEl) {
      catEl.innerHTML = DATA.oemCategories
        .map(
          (item, idx) => `
        <div class="bg-white border border-sky-200 rounded-2xl p-4 shadow-sm hover:shadow-md transition">
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-[#0e4da4]">0${idx + 1} • OEM/ODM</span>
            <span class="text-[11px] font-bold bg-sky-100 text-[#0e4da4] px-2.5 py-0.5 rounded-full">${escapeHtml(item.cap)}</span>
          </div>
          <h4 class="text-base font-extrabold text-[#0c2d57] vn-safe-heading mb-1">${escapeHtml(item.title)}</h4>
          <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(item.desc)}</p>
        </div>`
        )
        .join('');
    }

    const showcaseEl = document.getElementById('oem-showcase-grid');
    if (showcaseEl) {
      showcaseEl.innerHTML = DATA.oemShowcase
        .map(
          (item) => `
        <div class="bg-white rounded-2xl overflow-hidden text-slate-900 shadow-lg hover:-translate-y-1 transition flex flex-col group">
          <div data-zoom-img="${item.img}" data-zoom-cap="${escapeHtml(item.name)} — ${escapeHtml(item.market)}" class="btn-zoom-img cursor-zoom-in relative h-72 sm:h-80 w-full bg-white flex items-center justify-center overflow-hidden border-b border-slate-100">
            <img src="${item.img}" alt="${escapeHtml(item.name)}" class="w-full h-full object-contain group-hover:scale-105 transition duration-300" loading="lazy" />
            <span class="absolute bottom-2.5 right-2.5 bg-slate-900/75 text-white text-[11px] font-bold px-2.5 py-1 rounded-full backdrop-blur">🔍 Phóng to</span>
          </div>
          <div class="p-4 text-center">
            <div class="text-sm font-extrabold text-slate-900 leading-snug">${escapeHtml(item.name)}</div>
            <div class="text-xs font-semibold text-cyan-700 mt-1">${escapeHtml(item.market)}</div>
          </div>
        </div>`
        )
        .join('');
      bindZoomButtons(showcaseEl);
    }
  }

  function openLightbox(src, caption) {
    const lb = document.getElementById('image-lightbox');
    const img = document.getElementById('lightbox-img');
    const cap = document.getElementById('lightbox-caption');
    if (!lb || !img) return;
    img.src = src;
    img.alt = caption || '';
    if (cap) cap.textContent = caption || '';
    lb.classList.remove('hidden');
  }

  function bindZoomButtons(scope) {
    scope.querySelectorAll('.btn-zoom-img').forEach((el) => {
      el.addEventListener('click', () => {
        openLightbox(el.getAttribute('data-zoom-img'), el.getAttribute('data-zoom-cap'));
      });
    });
  }

  // ----- 6. RENDER SẢN PHẨM THẬT (12 SẢN PHẨM CÓ ẢNH CHỤP THẬT) -----
  function renderProducts() {
    const grid = document.getElementById('products-grid');
    const empty = document.getElementById('products-empty');
    if (!grid || !empty) return;

    const filtered = DATA.products.filter((p) => {
      const matchCat = currentCategory === 'all' || p.category === currentCategory;
      const q = currentSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.shortDesc.toLowerCase().includes(q) ||
        p.variants.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });

    if (filtered.length === 0) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }
    empty.classList.add('hidden');

    grid.innerHTML = filtered
      .map(
        (p) => `
      <article class="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-xl transition overflow-hidden flex flex-col group">
        <div data-zoom-img="${p.img}" data-zoom-cap="${escapeHtml(p.name)}" class="btn-zoom-img cursor-zoom-in relative h-80 sm:h-96 w-full bg-white flex items-center justify-center border-b border-slate-100 overflow-hidden">
          <img src="${p.img}" alt="${escapeHtml(p.name)}" class="w-full h-full object-contain group-hover:scale-[1.04] transition duration-300" loading="lazy" />
          <span class="absolute top-2.5 left-2.5 text-[11px] font-extrabold uppercase bg-[#0b2447]/90 text-white px-2.5 py-1 rounded-full shadow-sm backdrop-blur">${escapeHtml(p.categoryLabel)}</span>
          <span class="absolute top-2.5 right-2.5 text-[11px] font-bold bg-emerald-50/95 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full">✓ ${escapeHtml(p.badge)}</span>
          <span class="absolute bottom-2.5 right-2.5 bg-slate-900/70 text-white text-[11px] font-bold px-2.5 py-1 rounded-full opacity-90 group-hover:opacity-100 transition">🔍 Xem rõ bao bì</span>
        </div>
        <div class="p-5 flex-1 flex flex-col justify-between">
          <div>
            <div class="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">${escapeHtml(p.brand)}</div>
            <h3 class="text-lg font-extrabold text-slate-900 vn-safe-heading mt-0.5 mb-2">${escapeHtml(p.name)}</h3>
            <p class="text-xs sm:text-sm text-slate-600 leading-relaxed mb-3">${escapeHtml(p.shortDesc)}</p>
            <ul class="space-y-1 mb-4">
              ${p.safety
                .slice(0, 2)
                .map((s) => `<li class="text-xs text-slate-700 flex items-start gap-1.5"><span class="text-emerald-600 font-bold">✓</span><span>${escapeHtml(s)}</span></li>`)
                .join('')}
            </ul>
          </div>
          <div class="flex items-center gap-2 pt-3 border-t border-slate-100">
            <button data-product-id="${p.id}" class="btn-product-detail flex-1 bg-slate-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-bold py-2.5 px-3 rounded-xl transition">
              Xem chi tiết & Chứng nhận
            </button>
            <a href="#npp-section" class="text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 px-3 py-2.5 rounded-xl border border-amber-200 transition">
              Nhập sỉ
            </a>
          </div>
        </div>
      </article>`
      )
      .join('');

    bindZoomButtons(grid);
    grid.querySelectorAll('.btn-product-detail').forEach((btn) => {
      btn.addEventListener('click', () => openProductModal(btn.getAttribute('data-product-id')));
    });
  }

  function openProductModal(id) {
    const p = DATA.products.find((x) => x.id === id);
    const modal = document.getElementById('product-modal');
    const body = document.getElementById('product-modal-body');
    if (!p || !modal || !body) return;

    body.innerHTML = `
      <div class="grid sm:grid-cols-12 gap-6 items-center mb-5 bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200">
        <div data-zoom-img="${p.img}" data-zoom-cap="${escapeHtml(p.name)}" class="btn-zoom-img cursor-zoom-in sm:col-span-6 h-80 sm:h-96 bg-white rounded-xl flex items-center justify-center border border-slate-100 overflow-hidden relative">
          <img src="${p.img}" alt="${escapeHtml(p.name)}" class="w-full h-full object-contain" />
          <span class="absolute bottom-2.5 right-2.5 bg-slate-900/75 text-white text-[11px] font-bold px-2.5 py-1 rounded-full">🔍 Phóng to toàn màn hình</span>
        </div>
        <div class="sm:col-span-6">
          <span class="text-xs font-extrabold uppercase bg-blue-100 text-blue-800 px-3 py-1 rounded-full">${escapeHtml(p.brand)} • ${escapeHtml(p.badge)}</span>
          <h3 class="text-2xl font-black text-[#0b2447] vn-safe-heading mt-3">${escapeHtml(p.name)}</h3>
          <p class="text-sm text-slate-600 mt-2 leading-relaxed">${escapeHtml(p.shortDesc)}</p>
        </div>
      </div>
      <div class="space-y-4 text-sm text-slate-700">
        <div>
          <h4 class="font-bold text-slate-900 mb-2">Cam kết An toàn & Kiểm định Chất lượng</h4>
          <ul class="space-y-1.5">
            ${p.safety.map((s) => `<li class="flex items-start gap-2"><span class="text-emerald-600 font-bold">✓</span><span>${escapeHtml(s)}</span></li>`).join('')}
          </ul>
        </div>
        <div class="bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div class="font-bold text-slate-900 mb-1">Quy cách đóng gói phổ biến</div>
          <p>${escapeHtml(p.variants)}</p>
        </div>
        <div class="bg-blue-50/70 p-4 rounded-xl border border-blue-100">
          <div class="font-bold text-blue-950 mb-1">Hướng dẫn sử dụng hiệu quả</div>
          <p>${escapeHtml(p.usage)}</p>
        </div>
        <div class="flex flex-wrap gap-3 pt-2">
          <a href="tel:${DATA.contact.hotlineRaw}" class="flex-1 text-center bg-blue-700 hover:bg-blue-800 text-white font-semibold py-3 px-4 rounded-xl transition">
            Gọi Hotline ${DATA.contact.hotline} (Điểm bán chính hãng)
          </a>
          <a href="#oem-section" onclick="document.getElementById('product-modal').classList.add('hidden')" class="flex-1 text-center bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold py-3 px-4 rounded-xl transition">
            Đặt gia công dòng sản phẩm này
          </a>
        </div>
      </div>`;
    modal.classList.remove('hidden');
    bindZoomButtons(body);
  }

  // ----- 7. BẢN ĐỒ 5 NHÀ MÁY (GOOGLE STREET SẠCH & CHỦ QUYỀN) -----
  function initFactoryMap() {
    const mapEl = document.getElementById('vico-map');
    const listEl = document.getElementById('factories-list');
    if (!mapEl || !listEl) return;

    listEl.innerHTML = DATA.factories
      .map(
        (f) => `
      <div data-factory-id="${f.id}" class="factory-card cursor-pointer bg-white border border-slate-200 hover:border-blue-500 rounded-2xl p-4 transition shadow-sm">
        <div class="flex items-center justify-between gap-2 mb-1">
          <span class="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full ${f.region === 'north' ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'}">
            ${f.region === 'north' ? 'Miền Bắc • Hải Phòng' : 'Miền Nam • Bình Dương'}
          </span>
          <span class="text-xs font-semibold text-slate-500">Từ ${f.year}</span>
        </div>
        <h4 class="font-bold text-slate-900 vn-safe-heading">${escapeHtml(f.name)}</h4>
        <div class="text-xs font-semibold text-cyan-700 mt-1">Công suất: ${escapeHtml(f.capacity)}</div>
        <p class="text-xs text-slate-600 mt-1">${escapeHtml(f.address)}</p>
        <div class="mt-2.5 flex items-center gap-3">
          <span class="text-xs font-semibold text-blue-700">Xem trên bản đồ →</span>
          <a href="https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lng}" target="_blank" rel="noopener" onclick="event.stopPropagation()" class="text-xs font-semibold text-emerald-700 hover:underline">
            Chỉ đường Google Maps ↗
          </a>
        </div>
      </div>`
      )
      .join('');

    if (typeof window.L === 'undefined') {
      mapEl.innerHTML = `<div class="h-full flex flex-col items-center justify-center p-8 text-center bg-slate-100 text-slate-700">
        <p class="font-bold text-base mb-2">Bản đồ trực tuyến đang tạm gián đoạn kết nối</p>
        <p class="text-sm mb-3">Bạn vẫn có thể mở chỉ đường Google Maps từ danh sách 5 nhà máy bên cạnh.</p>
        <div class="sovereignty-banner">Quần đảo Hoàng Sa và Trường Sa là của Việt Nam</div>
      </div>`;
      return;
    }

    mapInstance = L.map('vico-map', { scrollWheelZoom: false }).setView([20.845, 106.715], 11);
    setMapTile('m');

    DATA.factories.forEach((f) => {
      const marker = L.marker([f.lat, f.lng]).addTo(mapInstance);
      marker.bindPopup(`
        <div style="min-width:230px;font-family:'Be Vietnam Pro',sans-serif;">
          <div style="font-weight:800;color:#0b2447;font-size:14px;margin-bottom:4px;">${escapeHtml(f.name)}</div>
          <div style="font-size:12px;color:#0891b2;font-weight:700;margin-bottom:4px;">Công suất: ${escapeHtml(f.capacity)}</div>
          <div style="font-size:12px;color:#334155;margin-bottom:8px;">${escapeHtml(f.address)}</div>
          <a href="https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lng}" target="_blank" rel="noopener"
             style="display:inline-block;background:#145da0;color:#fff;padding:6px 12px;border-radius:8px;font-size:12px;font-weight:600;text-decoration:none;">
            Chỉ Đường Google Maps
          </a>
          <div style="margin-top:8px;padding-top:6px;border-top:1px solid #e2e8f0;font-size:11px;color:#92400e;font-weight:600;">
            ★ Quần đảo Hoàng Sa và Trường Sa là của Việt Nam
          </div>
        </div>
      `);
      mapMarkers.push({ id: f.id, marker, factory: f });
    });

    listEl.querySelectorAll('.factory-card').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-factory-id');
        const found = mapMarkers.find((m) => m.id === id);
        if (found && mapInstance) {
          mapInstance.flyTo([found.factory.lat, found.factory.lng], 14, { duration: 0.9 });
          found.marker.openPopup();
        }
      });
    });

    document.getElementById('btn-map-north')?.addEventListener('click', () => mapInstance?.flyTo([20.845, 106.715], 11, { duration: 0.9 }));
    document.getElementById('btn-map-south')?.addEventListener('click', () => mapInstance?.flyTo([11.1068, 106.6975], 13, { duration: 0.9 }));
    document.getElementById('btn-map-layer')?.addEventListener('click', (e) => {
      currentMapStyle = currentMapStyle === 'm' ? 'y' : 'm';
      setMapTile(currentMapStyle);
      e.currentTarget.textContent = currentMapStyle === 'm' ? 'Chế độ Vệ tinh' : 'Chế độ Đường phố';
    });
  }

  function setMapTile(style) {
    if (!mapInstance) return;
    if (tileLayer) mapInstance.removeLayer(tileLayer);
    tileLayer = L.tileLayer(`https://mt{s}.google.com/vt/lyrs=${style}&x={x}&y={y}&z={z}&hl=vi`, {
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 20,
      attribution: 'Google Maps • Quần đảo Hoàng Sa và Trường Sa là của Việt Nam',
    }).addTo(mapInstance);
  }

  // ----- 8. MINI CRM LEADS & ZALO 30 GIÂY -----
  function getLeads() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY_LEADS) || '[]');
    } catch {
      return [];
    }
  }

  function saveLead(lead) {
    const leads = getLeads();
    leads.unshift({ ...lead, id: 'LD-' + Date.now().toString().slice(-6), createdAt: new Date().toLocaleString('vi-VN') });
    localStorage.setItem(STORAGE_KEY_LEADS, JSON.stringify(leads));
  }

  function bindLeadForm(formId, type) {
    const form = document.getElementById(formId);
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!checkRateLimit()) {
        showToast('Bạn vừa gửi nhiều yêu cầu liên tiếp. Vui lòng chờ 1 phút để tránh spam.', 'error');
        return;
      }

      const fd = new FormData(form);
      const name = (fd.get('name') || '').toString().trim();
      const phone = (fd.get('phone') || '').toString().trim();
      const company = (fd.get('company') || '').toString().trim();
      const scope = (fd.get('scope') || '').toString().trim();
      const note = (fd.get('note') || '').toString().trim();

      if (name.length < 2) {
        showToast('Vui lòng nhập Họ và tên hợp lệ.', 'error');
        return;
      }
      if (!/^[0-9+\-\s]{8,16}$/.test(phone)) {
        showToast('Số điện thoại chưa đúng định dạng (8–15 chữ số).', 'error');
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      const oldText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="inline-block animate-spin mr-2">⏳</span> Đang gửi yêu cầu...';

      const details = `${scope}${note ? ' | ' + note : ''}`;
      saveLead({ type, name, phone, company, details });

      try {
        await fetch('/api/submit-lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type, name, phone, company, details }),
        });
      } catch {
        // Local prototype mode
      }

      setTimeout(() => {
        submitBtn.disabled = false;
        submitBtn.innerHTML = oldText;
        form.reset();

        const zaloMsg =
          type === 'OEM'
            ? `Chào VICO Group, tôi là ${name} (${company || 'Đối tác OEM'}), SĐT: ${phone}. Tôi muốn nhận tư vấn & báo giá gia công OEM/ODM: ${details}.`
            : `Chào VICO Group, tôi là ${name}, SĐT: ${phone}. Tôi muốn đăng ký hợp tác Nhà phân phối khu vực/kênh: ${details}.`;

        const resultBox = document.getElementById(`${formId}-result`);
        if (resultBox) {
          resultBox.classList.remove('hidden');
          resultBox.innerHTML = `
            <div class="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-4 text-sm space-y-2.5">
              <div class="font-bold">✅ Đã tiếp nhận yêu cầu ${type} thành công!</div>
              <p class="text-xs text-emerald-800">Thông tin đã lưu vào CRM VICO. Kết nối ngay qua Zalo để nhận báo giá / chính sách trong 30 giây:</p>
              <a href="https://zalo.me/${DATA.contact.zaloPhone}?text=${encodeURIComponent(zaloMsg)}" target="_blank" rel="noopener"
                 class="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-xs transition">
                💬 Nhắn Zalo VICO ngay (Đã soạn sẵn nội dung)
              </a>
            </div>`;
        }
        showToast(`Đã ghi nhận yêu cầu ${type}! Đội ngũ VICO sẽ phản hồi sớm.`);
      }, 450);
    });
  }

  // ----- 9. ADMIN MINI CRM -----
  function initAdminCrm() {
    const modal = document.getElementById('admin-modal');
    const loginView = document.getElementById('admin-login-view');
    const dashView = document.getElementById('admin-dash-view');
    const pinInput = document.getElementById('admin-pin-input');

    document.querySelectorAll('.btn-open-admin').forEach((btn) => {
      btn.addEventListener('click', () => {
        modal.classList.remove('hidden');
        pinInput.focus();
      });
    });

    document.getElementById('btn-admin-login')?.addEventListener('click', () => {
      if (pinInput.value.trim() === ADMIN_PIN) {
        loginView.classList.add('hidden');
        dashView.classList.remove('hidden');
        renderAdminLeads('ALL');
        showToast('Đăng nhập Admin Mini CRM thành công.');
      } else {
        showToast('Mã PIN không chính xác (Mã demo mặc định: 2026).', 'error');
      }
    });

    document.getElementById('admin-filter')?.addEventListener('change', (e) => renderAdminLeads(e.target.value));

    document.getElementById('btn-export-csv')?.addEventListener('click', () => {
      const leads = getLeads();
      if (!leads.length) {
        showToast('Chưa có dữ liệu khách hàng để xuất file.', 'info');
        return;
      }
      const headers = ['Ma Lead', 'Phan loai', 'Ho ten', 'So dien thoai', 'Cong ty / Khu vuc', 'Chi tiet nhu cau', 'Thoi gian'];
      const rows = leads.map((l) => [l.id, l.type, l.name, l.phone, l.company, l.details, l.createdAt].map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(','));
      const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `VICO-Leads-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Đã tải xuống file Excel (CSV) danh sách khách hàng!');
    });
  }

  function renderAdminLeads(filterType) {
    const tbody = document.getElementById('admin-leads-body');
    const countEl = document.getElementById('admin-leads-count');
    if (!tbody) return;
    const all = getLeads();
    const list = filterType === 'ALL' ? all : all.filter((l) => l.type === filterType);
    if (countEl) countEl.textContent = `${list.length} yêu cầu`;

    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-slate-500 text-sm">Chưa có yêu cầu khách hàng nào trong mục này. Hãy thử gửi Form OEM hoặc Nhà phân phối để kiểm tra!</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map(
        (l) => `
      <tr class="border-b border-slate-100 hover:bg-slate-50">
        <td class="py-3 px-3">
          <span class="text-xs font-bold px-2 py-0.5 rounded-full ${l.type === 'OEM' ? 'bg-cyan-100 text-cyan-800' : 'bg-amber-100 text-amber-800'}">${escapeHtml(l.type)}</span>
          <div class="text-[11px] text-slate-400 mt-1">${escapeHtml(l.createdAt)}</div>
        </td>
        <td class="py-3 px-3">
          <div class="font-bold text-slate-900 text-sm">${escapeHtml(l.name)}</div>
          <div class="text-xs text-slate-500">${escapeHtml(l.company || '—')}</div>
        </td>
        <td class="py-3 px-3 font-semibold text-sm text-blue-700">${escapeHtml(l.phone)}</td>
        <td class="py-3 px-3 text-xs text-slate-600 max-w-xs">${escapeHtml(l.details)}</td>
        <td class="py-3 px-3">
          <div class="flex gap-1.5">
            <a href="tel:${escapeHtml(l.phone)}" class="bg-emerald-600 text-white text-xs px-2.5 py-1.5 rounded-lg font-semibold">Gọi</a>
            <a href="https://zalo.me/${escapeHtml(l.phone.replace(/[^0-9]/g, ''))}" target="_blank" rel="noopener" class="bg-blue-600 text-white text-xs px-2.5 py-1.5 rounded-lg font-semibold">Zalo</a>
          </div>
        </td>
      </tr>`
      )
      .join('');
  }

  // ----- 10. KHỞI CHẠY -----
  document.addEventListener('DOMContentLoaded', () => {
    purgeWatermarks();
    applyLanguage('vi');
    initHeroSlider();
    renderPartners();
    renderOemSection();
    renderProducts();
    initFactoryMap();
    bindLeadForm('oem-form', 'OEM');
    bindLeadForm('npp-form', 'NPP');
    initAdminCrm();
    bindZoomButtons(document);

    document.getElementById('lang-toggle')?.addEventListener('click', () => {
      applyLanguage(currentLang === 'vi' ? 'en' : 'vi');
    });

    document.querySelectorAll('.cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.cat-btn').forEach((b) => {
          b.classList.remove('bg-slate-900', 'text-white');
          b.classList.add('bg-white', 'text-slate-700');
        });
        btn.classList.remove('bg-white', 'text-slate-700');
        btn.classList.add('bg-slate-900', 'text-white');
        currentCategory = btn.getAttribute('data-cat');
        renderProducts();
      });
    });

    document.getElementById('product-search')?.addEventListener('input', (e) => {
      currentSearch = e.target.value;
      renderProducts();
    });

    document.getElementById('btn-reset-search')?.addEventListener('click', () => {
      currentCategory = 'all';
      currentSearch = '';
      const input = document.getElementById('product-search');
      if (input) input.value = '';
      document.querySelectorAll('.cat-btn').forEach((b) => {
        const isAll = b.getAttribute('data-cat') === 'all';
        b.classList.toggle('bg-slate-900', isAll);
        b.classList.toggle('text-white', isAll);
        b.classList.toggle('bg-white', !isAll);
        b.classList.toggle('text-slate-700', !isAll);
      });
      renderProducts();
    });
  });
})();
