// VICO Group v2.0 — Shared Multi-Page Shell (Header, Global Search, Footer, Lightbox, Live Data & Bilingual VI/EN)
(function () {
  const STORAGE_KEY_LANG = 'vico_lang_v1';
  const CACHE_KEY_DATA = 'vico_public_cache_v2';
  const CACHE_TTL_MS = 180000;

  let currentLang = localStorage.getItem(STORAGE_KEY_LANG) === 'en' ? 'en' : 'vi';
  const langListeners = [];
  let cachedCatalog = null;

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeAssetUrl(url) {
    const s = String(url || '').trim();
    if (!s) return '/assets/slides/vidan-thqg.jpg';
    if (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('data:') || s.startsWith('/')) {
      return s;
    }
    return '/' + s.replace(/^\.\//, '');
  }

  function showToast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'fixed top-20 right-4 z-[120] flex flex-col gap-2 max-w-sm';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    const bg = type === 'error' ? 'bg-red-600' : type === 'info' ? 'bg-slate-800' : 'bg-emerald-600';
    toast.className = `${bg} text-white px-5 py-3.5 rounded-xl shadow-xl text-sm font-medium flex items-center gap-2.5 transition-all duration-300`;
    toast.innerHTML = `<span>${type === 'error' ? '⚠️' : '✅'}</span><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 3600);
  }

  const SHELL_I18N = {
    vi: {
      sub: 'Công ty TNHH VICO • 300.000+ tấn/năm',
      navHome: 'Trang chủ',
      navAbout: 'Giới thiệu',
      navProducts: 'Sản phẩm',
      navNews: 'Tin tức',
      navCoop: 'Hợp tác OEM/ODM',
      adminBtn: 'Quản trị',
      ctaConnect: 'Kết nối hợp tác',
      searchBtn: 'Tìm kiếm',
      searchPh: 'Tìm sản phẩm (Vì Dân, VICO 5S, Max100, Waha...), tin tức, nhà máy...',
      searchQuick: 'Gợi ý tìm nhanh:',
      searchEmpty: 'Không tìm thấy kết quả phù hợp. Thử từ khóa khác như Vì Dân, VF, Max100, Waha...',
      secProducts: 'Sản phẩm VICO',
      secNews: 'Tin tức & Sự kiện',
      secFactories: 'Hệ thống 05 Nhà máy',
      footerAbout: 'Tập đoàn sản xuất chất tẩy rửa & hóa mỹ phẩm hàng đầu Việt Nam từ 1994, vận hành 05 nhà máy tại Hải Phòng & Bình Dương đạt chuẩn ISO 9001, ISO 14001, GMP ASEAN & SMETA.',
      footerContact: 'Trụ sở & Liên hệ chính thức',
      footerAddr: '📍 Số 275, đường 208, Phường An Hải, TP. Hải Phòng',
      footerHotline: '📞 Hotline miễn cước:',
      footerLinks: 'Danh mục trang',
      footerCopy: '© 2026 Công ty TNHH VICO. Bảo lưu mọi quyền.',
      footerNote: 'Cổng thông tin chính thức VICO Group • Kiến trúc Đa trang Chuẩn SEO',
      mobCall: '📞 Gọi Hotline',
      mobProd: '🧴 Sản phẩm',
      mobCoop: '🤝 Hợp tác',
      sovereignty: '🇻🇳 Quần đảo Hoàng Sa và Trường Sa là của Việt Nam',
    },
    en: {
      sub: 'VICO Co., Ltd • 300,000+ tons/year',
      navHome: 'Home',
      navAbout: 'About VICO',
      navProducts: 'Products',
      navNews: 'News',
      navCoop: 'OEM/ODM',
      adminBtn: 'Admin',
      ctaConnect: 'Partner With Us',
      searchBtn: 'Search',
      searchPh: 'Search products (Vi Dan, VICO 5S, Max100, Waha...), news, factories...',
      searchQuick: 'Quick suggestions:',
      searchEmpty: 'No matching results found. Try Vi Dan, VF, Max100, Waha, or Export...',
      secProducts: 'VICO Products',
      secNews: 'News & Events',
      secFactories: '05 Manufacturing Plants',
      footerAbout: 'Vietnam’s leading detergent & home care manufacturing group since 1994, operating 05 ISO 9001, ISO 14001, GMP ASEAN & SMETA certified facilities in Hai Phong & Binh Duong.',
      footerContact: 'Headquarters & Official Contact',
      footerAddr: '📍 No. 275, Road 208, An Hai Ward, Hai Phong City, Vietnam',
      footerHotline: '📞 Toll-Free Hotline:',
      footerLinks: 'Navigation',
      footerCopy: '© 2026 VICO Co., Ltd. All rights reserved.',
      footerNote: 'Official VICO Group Portal • Multi-Page SEO Architecture',
      mobCall: '📞 Hotline',
      mobProd: '🧴 Products',
      mobCoop: '🤝 Partner',
      sovereignty: '🇻🇳 Hoang Sa and Truong Sa archipelagos belong to Vietnam',
    },
  };

  function st(key) {
    return (SHELL_I18N[currentLang] && SHELL_I18N[currentLang][key]) || SHELL_I18N.vi[key] || key;
  }

  function getActiveNav() {
    const p = window.location.pathname.toLowerCase();
    if (p.startsWith('/gioi-thieu')) return 'about';
    if (p.startsWith('/san-pham')) return 'products';
    if (p.startsWith('/tin-tuc')) return 'news';
    if (p.startsWith('/hop-tac')) return 'coop';
    return 'home';
  }

  function getFallbackCatalog() {
    const D = window.VICO_DATA || {};
    const dom = (D.products || []).map((p) => ({
      ...p,
      slug: p.id,
      marketType: 'domestic',
      img: normalizeAssetUrl(p.img),
    }));
    const exp = (D.oemShowcase || []).map((o) => ({
      id: o.id || 'export-' + String(o.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      slug: o.id || 'export-' + String(o.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      marketType: 'export',
      category: 'xuat-khau',
      categoryLabel: 'Sản phẩm xuất khẩu',
      categoryLabelEn: 'Export Product',
      brand: o.brand || 'VICO Export',
      name: o.name,
      nameEn: o.nameEn || o.name,
      badge: o.market || 'Chuẩn xuất khẩu',
      badgeEn: o.marketEn || 'Export Standard',
      img: normalizeAssetUrl(o.img),
      shortDesc: o.shortDesc || 'Sản phẩm xuất khẩu đạt chuẩn ISO 9001, ISO 14001 & GMP ASEAN sản xuất tại hệ thống 05 nhà máy VICO.',
      shortDescEn: o.shortDescEn || 'Export-grade product manufactured across VICO’s 05 ISO 9001, ISO 14001 & GMP ASEAN certified factories.',
      safety: o.safety || ['Đạt chuẩn kiểm định xuất khẩu quốc tế', 'Tùy biến công thức & bao bì theo thị trường đích', 'Truy xuất nguồn gốc 100% theo lô sản xuất'],
      safetyEn: o.safetyEn || ['Meets international export compliance', 'Customizable formula & packaging per destination', '100% batch traceability'],
      variants: o.variants || 'Đóng gói linh hoạt OEM/ODM theo yêu cầu đối tác',
      variantsEn: o.variantsEn || 'Flexible OEM/ODM packaging per partner specs',
      usage: o.usage || 'Theo tiêu chuẩn nhãn mác thị trường xuất khẩu.',
      usageEn: o.usageEn || 'Per destination market labeling specifications.',
    }));
    const news = (D.newsFallback || []).map((n) => ({
      ...n,
      slug: n.slug || n.id,
      cover_image_url: normalizeAssetUrl(n.cover_image_url),
    }));
    return { products: [...dom, ...exp], news, factories: D.factories || [] };
  }

  async function loadCatalog(force = false) {
    if (cachedCatalog && !force) return cachedCatalog;
    const fallback = getFallbackCatalog();
    if (!force) {
      try {
        const raw = sessionStorage.getItem(CACHE_KEY_DATA);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Date.now() - parsed.ts < CACHE_TTL_MS && Array.isArray(parsed.data?.products) && parsed.data.products.length >= 20) {
            cachedCatalog = parsed.data;
            return cachedCatalog;
          }
        }
      } catch {}
    }

    try {
      const res = await fetch('/api/public-data', { cache: 'no-store' });
      if (!res.ok) throw new Error('API fallback');
      const data = await res.json();
      const mapProd = (row, marketType) => ({
        id: row.slug || row.id,
        slug: row.slug || row.id,
        marketType,
        category: row.category || (marketType === 'export' ? 'xuat-khau' : 'bot-giat'),
        categoryLabel: row.category_label_vi || (marketType === 'export' ? 'Sản phẩm xuất khẩu' : 'Chăm sóc nhà cửa'),
        categoryLabelEn: row.category_label_en || (marketType === 'export' ? 'Export Product' : 'Home Care'),
        brand: row.brand || 'VICO',
        name: row.name_vi,
        nameEn: row.name_en || row.name_vi,
        badge: row.badge_vi || 'Chính hãng VICO',
        badgeEn: row.badge_en || 'Genuine VICO',
        img: normalizeAssetUrl(row.image_url),
        shortDesc: row.short_desc_vi || '',
        shortDescEn: row.short_desc_en || row.short_desc_vi || '',
        safety: Array.isArray(row.safety_vi) ? row.safety_vi : [],
        safetyEn: Array.isArray(row.safety_en) ? row.safety_en : [],
        variants: row.variants_vi || '',
        variantsEn: row.variants_en || row.variants_vi || '',
        usage: row.usage_vi || '',
        usageEn: row.usage_en || row.usage_vi || '',
      });

      const domList = Array.isArray(data.products) ? data.products.map((r) => mapProd(r, 'domestic')) : [];
      const expList = Array.isArray(data.exportProducts) ? data.exportProducts.map((r) => mapProd(r, 'export')) : [];
      const newsList = Array.isArray(data.news) && data.news.length
        ? data.news.map((n) => ({ ...n, slug: n.slug || n.id, cover_image_url: normalizeAssetUrl(n.cover_image_url) }))
        : fallback.news;

      if (domList.length + expList.length > 0) {
        // Deduplicate by slug
        const seen = new Set();
        const combined = [...domList, ...expList].filter((p) => {
          if (seen.has(p.slug)) return false;
          seen.add(p.slug);
          return true;
        });
        cachedCatalog = { products: combined, news: newsList, factories: fallback.factories };
        try {
          sessionStorage.setItem(CACHE_KEY_DATA, JSON.stringify({ ts: Date.now(), data: cachedCatalog }));
        } catch {}
        return cachedCatalog;
      }
    } catch {}

    cachedCatalog = fallback;
    return cachedCatalog;
  }

  function renderHeader() {
    const slot = document.getElementById('vico-header-slot');
    if (!slot) return;
    const active = getActiveNav();
    const linkCls = (id) =>
      id === active
        ? 'text-[#0e4da4] border-b-2 border-amber-500 pb-0.5'
        : 'text-[#0c2d57] hover:text-[#0e4da4] transition';

    slot.innerHTML = `
      <header class="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-slate-200/80 shadow-sm">
        <div class="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 py-2.5 sm:py-3 flex items-center justify-between gap-3">
          <a href="/" class="vico-secret-logo flex items-center gap-2.5 sm:gap-3 group shrink-0">
            <img src="/assets/logo-vico-clean.png" onerror="this.onerror=null;this.src='/assets/logo-vico.jpg';" alt="Logo Công ty TNHH VICO" class="h-11 sm:h-14 w-auto object-contain shrink-0 block" />
            <div class="vn-safe-heading">
              <div class="font-black text-base sm:text-lg tracking-tight text-[#0b2447] whitespace-nowrap">VICO GROUP</div>
              <div class="text-[11px] font-medium text-slate-500 hidden xl:block">${escapeHtml(st('sub'))}</div>
            </div>
          </a>

          <nav class="hidden lg:flex items-center gap-5 xl:gap-7 text-[13px] font-extrabold uppercase tracking-wide vn-safe-heading">
            <a href="/" class="${linkCls('home')}">${escapeHtml(st('navHome'))}</a>
            <a href="/gioi-thieu" class="${linkCls('about')}">${escapeHtml(st('navAbout'))}</a>
            <a href="/san-pham" class="${linkCls('products')}">${escapeHtml(st('navProducts'))}</a>
            <a href="/tin-tuc" class="${linkCls('news')}">${escapeHtml(st('navNews'))}</a>
            <a href="/hop-tac" class="${linkCls('coop')}">${escapeHtml(st('navCoop'))}</a>
          </nav>

          <div class="flex items-center gap-1.5 sm:gap-2">
            <button id="btn-open-global-search" type="button" title="${escapeHtml(st('searchBtn'))}" class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 text-[#0c2d57] transition">
              <span>🔍</span>
              <span class="hidden sm:inline">${escapeHtml(st('searchBtn'))}</span>
            </button>
            <button id="lang-toggle" type="button" title="Switch language VI / EN" class="px-2.5 sm:px-3 py-2 text-xs font-extrabold uppercase rounded-xl border border-slate-200 text-[#0c2d57] hover:bg-slate-100 transition">
              ${currentLang === 'vi' ? 'EN' : 'VI'}
            </button>
            <a href="/vico-portal" title="Cổng Quản trị CMS & Sales CRM VICO" class="inline-flex items-center gap-1 px-2.5 py-2 text-[11px] sm:text-xs font-bold rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-amber-800 transition whitespace-nowrap">
              <span>⚙️</span><span>${escapeHtml(st('adminBtn'))}</span>
            </a>
            <a href="/hop-tac#form-hop-tac" class="hidden md:inline-flex items-center bg-[#0e4da4] hover:bg-blue-800 text-white text-xs sm:text-[13px] font-extrabold uppercase tracking-wide px-4 xl:px-5 py-2.5 rounded-xl shadow transition whitespace-nowrap">
              ${escapeHtml(st('ctaConnect'))}
            </a>
            <button id="btn-mobile-menu" type="button" aria-label="Menu" class="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 text-[#0b2447] font-black text-lg">
              ☰
            </button>
          </div>
        </div>

        <!-- Mobile Drawer Menu -->
        <div id="mobile-nav-drawer" class="hidden lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1.5 shadow-lg">
          <a href="/" class="block px-3 py-2 rounded-xl text-sm font-extrabold uppercase ${active === 'home' ? 'bg-sky-50 text-[#0e4da4]' : 'text-[#0b2447]'}">${escapeHtml(st('navHome'))}</a>
          <a href="/gioi-thieu" class="block px-3 py-2 rounded-xl text-sm font-extrabold uppercase ${active === 'about' ? 'bg-sky-50 text-[#0e4da4]' : 'text-[#0b2447]'}">${escapeHtml(st('navAbout'))}</a>
          <a href="/san-pham" class="block px-3 py-2 rounded-xl text-sm font-extrabold uppercase ${active === 'products' ? 'bg-sky-50 text-[#0e4da4]' : 'text-[#0b2447]'}">${escapeHtml(st('navProducts'))}</a>
          <a href="/tin-tuc" class="block px-3 py-2 rounded-xl text-sm font-extrabold uppercase ${active === 'news' ? 'bg-sky-50 text-[#0e4da4]' : 'text-[#0b2447]'}">${escapeHtml(st('navNews'))}</a>
          <a href="/hop-tac" class="block px-3 py-2 rounded-xl text-sm font-extrabold uppercase ${active === 'coop' ? 'bg-sky-50 text-[#0e4da4]' : 'text-[#0b2447]'}">${escapeHtml(st('navCoop'))}</a>
        </div>
      </header>
    `;

    document.getElementById('lang-toggle')?.addEventListener('click', () => {
      setLang(currentLang === 'vi' ? 'en' : 'vi');
    });
    document.getElementById('btn-open-global-search')?.addEventListener('click', openGlobalSearch);
    document.getElementById('btn-mobile-menu')?.addEventListener('click', () => {
      document.getElementById('mobile-nav-drawer')?.classList.toggle('hidden');
    });
    bindSecretLogoTrigger();
  }

  function renderFooter() {
    const slot = document.getElementById('vico-footer-slot');
    if (!slot) return;
    slot.innerHTML = `
      <footer class="bg-[#0e4da4] text-blue-100 pt-12 pb-24 lg:pb-12 border-t border-blue-700">
        <div class="max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16">
          <div class="grid md:grid-cols-3 gap-8 pb-8 border-b border-blue-400/30">
            <div class="space-y-3">
              <div class="vico-secret-logo flex items-center gap-3 cursor-pointer">
                <img src="/assets/logo-vico-clean.png" onerror="this.onerror=null;this.src='/assets/logo-vico.jpg';" alt="Logo VICO" class="h-14 w-auto object-contain shrink-0 block" />
                <div class="font-black text-white text-lg">CÔNG TY TNHH VICO</div>
              </div>
              <p class="text-xs leading-relaxed text-blue-100/90">${escapeHtml(st('footerAbout'))}</p>
            </div>
            <div class="space-y-2 text-xs">
              <div class="font-bold text-white text-sm mb-2">${escapeHtml(st('footerContact'))}</div>
              <p>${escapeHtml(st('footerAddr'))}</p>
              <p>${escapeHtml(st('footerHotline'))} <a href="tel:1800558829" class="text-white font-bold hover:underline">1800 558 829</a></p>
              <p>✉️ Email: <a href="mailto:vico@vicogroup.com.vn" class="text-white hover:underline">vico@vicogroup.com.vn</a></p>
            </div>
            <div class="space-y-2 text-xs">
              <div class="font-bold text-white text-sm mb-2">${escapeHtml(st('footerLinks'))}</div>
              <div><a href="/" class="hover:text-white transition">→ ${escapeHtml(st('navHome'))}</a></div>
              <div><a href="/gioi-thieu" class="hover:text-white transition">→ ${escapeHtml(st('navAbout'))}</a></div>
              <div><a href="/san-pham" class="hover:text-white transition">→ ${escapeHtml(st('navProducts'))}</a></div>
              <div><a href="/tin-tuc" class="hover:text-white transition">→ ${escapeHtml(st('navNews'))}</a></div>
              <div><a href="/hop-tac" class="hover:text-white transition">→ ${escapeHtml(st('navCoop'))}</a></div>
            </div>
          </div>
          <div class="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-blue-100/80">
            <div>${escapeHtml(st('footerCopy'))}</div>
            <div>${escapeHtml(st('footerNote'))}</div>
          </div>
        </div>
      </footer>

      <!-- Floating Hotline Desktop -->
      <div class="hidden lg:flex fixed bottom-6 right-6 z-40">
        <a href="tel:1800558829" class="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-3 rounded-full shadow-2xl flex items-center gap-2 transition">
          <span>📞</span><span>1800 558 829</span>
        </a>
      </div>

      <!-- Mobile Bottom Bar -->
      <div class="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 px-3 py-2 grid grid-cols-3 gap-2 shadow-2xl">
        <a href="tel:1800558829" class="bg-emerald-600 text-white text-xs font-bold py-2.5 rounded-xl text-center">${escapeHtml(st('mobCall'))}</a>
        <a href="/san-pham" class="bg-[#0c2d57] text-white text-xs font-bold py-2.5 rounded-xl text-center">${escapeHtml(st('mobProd'))}</a>
        <a href="/hop-tac#form-hop-tac" class="bg-[#0e4da4] text-white text-xs font-bold py-2.5 rounded-xl text-center">${escapeHtml(st('mobCoop'))}</a>
      </div>
    `;
    bindSecretLogoTrigger();
  }

  function ensureModals() {
    if (!document.getElementById('vico-global-search-modal')) {
      const m = document.createElement('div');
      m.id = 'vico-global-search-modal';
      m.className = 'hidden fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm p-4 sm:p-8 flex items-start justify-center overflow-y-auto';
      m.innerHTML = `
        <div class="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden mt-6 sm:mt-12">
          <div class="p-4 sm:p-5 border-b border-slate-200 flex items-center gap-3 bg-slate-50">
            <span class="text-xl">🔍</span>
            <input id="global-search-input" type="search" autocomplete="off" class="flex-1 bg-transparent text-sm sm:text-base font-semibold text-slate-900 focus:outline-none" />
            <button id="btn-close-global-search" type="button" class="w-9 h-9 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold">✕</button>
          </div>
          <div class="px-4 sm:px-5 py-3 border-b border-slate-100 flex flex-wrap items-center gap-2 bg-white">
            <span id="gs-quick-lbl" class="text-xs font-bold text-slate-500"></span>
            <button type="button" data-gs-chip="Vì Dân" class="gs-chip text-xs font-bold px-3 py-1 rounded-full bg-sky-50 text-[#0e4da4] hover:bg-sky-100">Vì Dân</button>
            <button type="button" data-gs-chip="VICO 5S" class="gs-chip text-xs font-bold px-3 py-1 rounded-full bg-sky-50 text-[#0e4da4] hover:bg-sky-100">VICO 5S</button>
            <button type="button" data-gs-chip="Max100" class="gs-chip text-xs font-bold px-3 py-1 rounded-full bg-sky-50 text-[#0e4da4] hover:bg-sky-100">Max100</button>
            <button type="button" data-gs-chip="Waha" class="gs-chip text-xs font-bold px-3 py-1 rounded-full bg-sky-50 text-[#0e4da4] hover:bg-sky-100">Waha</button>
            <button type="button" data-gs-chip="VF" class="gs-chip text-xs font-bold px-3 py-1 rounded-full bg-sky-50 text-[#0e4da4] hover:bg-sky-100">VF</button>
            <button type="button" data-gs-chip="Xuất khẩu" class="gs-chip text-xs font-bold px-3 py-1 rounded-full bg-amber-50 text-amber-800 hover:bg-amber-100">Xuất khẩu</button>
          </div>
          <div id="global-search-results" class="p-4 sm:p-5 max-h-[65vh] overflow-y-auto space-y-5"></div>
        </div>
      `;
      document.body.appendChild(m);

      m.addEventListener('click', (e) => { if (e.target === m) closeGlobalSearch(); });
      document.getElementById('btn-close-global-search')?.addEventListener('click', closeGlobalSearch);
      document.getElementById('global-search-input')?.addEventListener('input', (e) => renderGlobalSearchResults(e.target.value));
      m.querySelectorAll('.gs-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          const inp = document.getElementById('global-search-input');
          if (inp) {
            inp.value = chip.getAttribute('data-gs-chip') || '';
            renderGlobalSearchResults(inp.value);
            inp.focus();
          }
        });
      });
    }

    if (!document.getElementById('lightbox-modal')) {
      const lb = document.createElement('div');
      lb.id = 'lightbox-modal';
      lb.className = 'hidden fixed inset-0 z-[110] bg-slate-950/92 backdrop-blur-sm p-4 sm:p-8 flex flex-col items-center justify-center';
      lb.innerHTML = `
        <button id="close-lightbox" type="button" aria-label="Đóng" class="absolute top-4 right-4 sm:top-6 sm:right-6 w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white text-xl font-bold transition">✕</button>
        <div class="max-w-6xl w-full max-h-[85vh] flex flex-col items-center justify-center gap-3">
          <img id="lightbox-img" src="" alt="Phóng to hình ảnh VICO" class="max-w-full max-h-[78vh] object-contain rounded-2xl shadow-2xl bg-white p-2" />
          <p id="lightbox-caption" class="text-white text-sm sm:text-base font-bold text-center max-w-3xl"></p>
        </div>
      `;
      document.body.appendChild(lb);
      lb.addEventListener('click', (e) => { if (e.target === lb) lb.classList.add('hidden'); });
      document.getElementById('close-lightbox')?.addEventListener('click', () => lb.classList.add('hidden'));
    }
  }

  async function openGlobalSearch() {
    ensureModals();
    const m = document.getElementById('vico-global-search-modal');
    const inp = document.getElementById('global-search-input');
    const qLbl = document.getElementById('gs-quick-lbl');
    if (inp) inp.placeholder = st('searchPh');
    if (qLbl) qLbl.textContent = st('searchQuick');
    m.classList.remove('hidden');
    await loadCatalog();
    renderGlobalSearchResults(inp ? inp.value : '');
    setTimeout(() => inp?.focus(), 60);
  }

  function closeGlobalSearch() {
    document.getElementById('vico-global-search-modal')?.classList.add('hidden');
  }

  function renderGlobalSearchResults(query) {
    const box = document.getElementById('global-search-results');
    if (!box) return;
    const cat = cachedCatalog || getFallbackCatalog();
    const q = String(query || '').trim().toLowerCase();
    const isEn = currentLang === 'en';

    const prods = cat.products.filter((p) => {
      if (!q) return true;
      const hay = `${p.name} ${p.nameEn} ${p.brand} ${p.categoryLabel} ${p.categoryLabelEn} ${p.shortDesc}`.toLowerCase();
      return hay.includes(q);
    }).slice(0, q ? 8 : 4);

    const news = cat.news.filter((n) => {
      if (!q) return true;
      const hay = `${n.title_vi} ${n.title_en} ${n.summary_vi} ${n.category_vi}`.toLowerCase();
      return hay.includes(q);
    }).slice(0, q ? 4 : 2);

    const facts = cat.factories.filter((f) => {
      if (!q) return false;
      const hay = `${f.name} ${f.nameEn} ${f.address} ${f.capacity}`.toLowerCase();
      return hay.includes(q);
    });

    if (!prods.length && !news.length && !facts.length) {
      box.innerHTML = `<div class="text-center py-8 text-sm text-slate-500">${escapeHtml(st('searchEmpty'))}</div>`;
      return;
    }

    let html = '';
    if (prods.length) {
      html += `<div>
        <div class="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2.5">${escapeHtml(st('secProducts'))} (${prods.length})</div>
        <div class="grid sm:grid-cols-2 gap-3">
          ${prods.map((p) => `
            <a href="/san-pham/${encodeURIComponent(p.slug)}" class="flex items-center gap-3 p-2.5 rounded-2xl border border-slate-200 hover:border-[#0e4da4] hover:bg-sky-50/50 transition">
              <img src="${escapeHtml(p.img)}" alt="${escapeHtml(isEn ? p.nameEn : p.name)}" class="w-14 h-14 object-contain bg-white rounded-xl border border-slate-100 shrink-0 p-1" />
              <div class="min-w-0">
                <div class="text-[11px] font-extrabold text-[#0e4da4] uppercase">${escapeHtml(p.brand)} • ${escapeHtml(isEn ? p.categoryLabelEn : p.categoryLabel)}</div>
                <div class="text-sm font-bold text-[#0b2447] truncate">${escapeHtml(isEn ? p.nameEn : p.name)}</div>
              </div>
            </a>
          `).join('')}
        </div>
      </div>`;
    }

    if (news.length) {
      html += `<div>
        <div class="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2.5">${escapeHtml(st('secNews'))} (${news.length})</div>
        <div class="space-y-2">
          ${news.map((n) => `
            <a href="/tin-tuc/${encodeURIComponent(n.slug)}" class="flex items-center gap-3 p-2.5 rounded-2xl border border-slate-200 hover:border-[#0e4da4] hover:bg-sky-50/50 transition">
              <img src="${escapeHtml(n.cover_image_url)}" alt="${escapeHtml(isEn ? n.title_en : n.title_vi)}" class="w-16 h-12 object-contain bg-white p-0.5 rounded-xl border border-slate-100 shrink-0" />
              <div class="min-w-0">
                <div class="text-xs font-bold text-[#0b2447] line-clamp-2">${escapeHtml(isEn ? n.title_en : n.title_vi)}</div>
              </div>
            </a>
          `).join('')}
        </div>
      </div>`;
    }

    if (facts.length) {
      html += `<div>
        <div class="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2.5">${escapeHtml(st('secFactories'))}</div>
        <div class="space-y-2">
          ${facts.map((f) => `
            <a href="/gioi-thieu#ban-do-nha-may" class="block p-3 rounded-2xl border border-slate-200 hover:border-[#0e4da4] hover:bg-sky-50/50 transition">
              <div class="text-sm font-bold text-[#0b2447]">🏭 ${escapeHtml(isEn ? f.nameEn : f.name)}</div>
              <div class="text-xs text-slate-600 mt-0.5">${escapeHtml(isEn ? f.addressEn : f.address)}</div>
            </a>
          `).join('')}
        </div>
      </div>`;
    }

    box.innerHTML = html;
  }

  function openLightbox(src, caption = '') {
    ensureModals();
    const modal = document.getElementById('lightbox-modal');
    const img = document.getElementById('lightbox-img');
    const cap = document.getElementById('lightbox-caption');
    if (img) img.src = normalizeAssetUrl(src);
    if (cap) cap.textContent = caption;
    modal.classList.remove('hidden');
  }

  function bindZoomButtons(scope = document) {
    scope.querySelectorAll('.btn-zoom-img').forEach((el) => {
      if (el.dataset.zoomBound === '1') return;
      el.dataset.zoomBound = '1';
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const src = el.getAttribute('data-zoom-img');
        const cap = el.getAttribute('data-zoom-cap') || '';
        if (src) openLightbox(src, cap);
      });
    });
  }

  function bindSecretLogoTrigger() {
    let tapCount = 0;
    let tapTimer = null;
    document.querySelectorAll('.vico-secret-logo').forEach((el) => {
      if (el.dataset.secretBound === '1') return;
      el.dataset.secretBound = '1';
      el.addEventListener('click', (e) => {
        tapCount += 1;
        clearTimeout(tapTimer);
        if (tapCount >= 2) e.preventDefault();
        if (tapCount >= 5) {
          tapCount = 0;
          window.location.href = '/vico-portal';
          return;
        }
        tapTimer = setTimeout(() => { tapCount = 0; }, 3000);
      });
    });
  }

  function applyAutoI18n() {
    const isEn = currentLang === 'en';
    document.querySelectorAll('[data-en]').forEach((el) => {
      if (el.dataset.vi === undefined) el.dataset.vi = el.textContent;
      el.textContent = isEn ? el.getAttribute('data-en') : el.dataset.vi;
    });
    document.querySelectorAll('[data-en-html]').forEach((el) => {
      if (el.dataset.viHtml === undefined) el.dataset.viHtml = el.innerHTML;
      el.innerHTML = isEn ? el.getAttribute('data-en-html') : el.dataset.viHtml;
    });
    document.querySelectorAll('[data-en-ph]').forEach((el) => {
      if (el.dataset.viPh === undefined) el.dataset.viPh = el.getAttribute('placeholder') || '';
      el.setAttribute('placeholder', isEn ? el.getAttribute('data-en-ph') : el.dataset.viPh);
    });
  }

  function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'vi';
    localStorage.setItem(STORAGE_KEY_LANG, currentLang);
    document.documentElement.lang = currentLang;
    renderHeader();
    renderFooter();
    applyAutoI18n();
    langListeners.forEach((cb) => {
      try { cb(currentLang); } catch {}
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeGlobalSearch();
      document.getElementById('lightbox-modal')?.classList.add('hidden');
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openGlobalSearch();
    }
  });

  window.VICO_APP = {
    getLang: () => currentLang,
    setLang,
    applyAutoI18n,
    onLangChange: (cb) => langListeners.push(cb),
    escapeHtml,
    normalizeAssetUrl,
    showToast,
    loadCatalog,
    openLightbox,
    bindZoomButtons,
    openGlobalSearch,
  };

  function initDevicePreviewSwitcher() {
    if (window.self !== window.top || window.location.search.includes('preview_frame=1')) return;
    if (document.getElementById('vico-device-dock')) return;

    const dock = document.createElement('div');
    dock.id = 'vico-device-dock';
    dock.className = 'hidden lg:flex fixed left-3 top-1/2 -translate-y-1/2 z-[95] flex-col gap-1.5 bg-white/95 backdrop-blur border border-slate-200/90 rounded-2xl p-1.5 shadow-2xl';
    dock.innerHTML = `
      <button type="button" data-dev="desktop" title="Chế độ Máy tính (Desktop)" class="dev-btn w-11 h-11 rounded-xl bg-[#0e4da4] text-white flex items-center justify-center transition shadow-sm">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>
      </button>
      <button type="button" data-dev="tablet" title="Xem thử Máy tính bảng (768px)" class="dev-btn w-11 h-11 rounded-xl text-slate-600 hover:bg-sky-50 hover:text-[#0e4da4] flex items-center justify-center transition">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18" stroke-width="2.5" stroke-linecap="round"/></svg>
      </button>
      <button type="button" data-dev="mobile" title="Xem thử Điện thoại (390px)" class="dev-btn w-11 h-11 rounded-xl text-slate-600 hover:bg-sky-50 hover:text-[#0e4da4] flex items-center justify-center transition">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18" stroke-width="2.5" stroke-linecap="round"/></svg>
      </button>
    `;
    document.body.appendChild(dock);

    const overlay = document.createElement('div');
    overlay.id = 'vico-device-overlay';
    overlay.className = 'hidden fixed inset-0 z-[92] bg-slate-900/90 backdrop-blur-md flex flex-col items-center justify-center p-4 pl-20';
    overlay.innerHTML = `
      <div class="mb-3 flex items-center gap-3 bg-white/10 border border-white/20 text-white px-4 py-2 rounded-full text-xs font-bold">
        <span id="vico-dev-label">Chế độ xem thử</span>
        <button id="vico-dev-close" type="button" class="bg-amber-400 hover:bg-amber-300 text-[#0b2447] font-extrabold px-3 py-1 rounded-full transition">✕ Toàn màn hình</button>
      </div>
      <div id="vico-dev-shell" class="bg-slate-950 rounded-[36px] p-3 border-4 border-slate-700 shadow-2xl transition-all duration-300 max-h-[86vh] flex flex-col">
        <div class="w-16 h-1.5 bg-slate-700 rounded-full mx-auto mb-2.5 shrink-0"></div>
        <iframe id="vico-dev-iframe" src="about:blank" class="bg-white rounded-[24px] w-full flex-1 border-0"></iframe>
      </div>
    `;
    document.body.appendChild(overlay);

    function setDeviceMode(mode) {
      dock.querySelectorAll('.dev-btn').forEach((b) => {
        const active = b.getAttribute('data-dev') === mode;
        b.classList.toggle('bg-[#0e4da4]', active);
        b.classList.toggle('text-white', active);
        b.classList.toggle('shadow-sm', active);
        b.classList.toggle('text-slate-600', !active);
      });

      const iframe = document.getElementById('vico-dev-iframe');
      const shell = document.getElementById('vico-dev-shell');
      const lbl = document.getElementById('vico-dev-label');

      if (mode === 'desktop') {
        overlay.classList.add('hidden');
        document.body.style.overflow = '';
        if (iframe) iframe.src = 'about:blank';
        return;
      }

      const url = new URL(window.location.href);
      url.searchParams.set('preview_frame', '1');
      if (iframe && iframe.src !== url.toString()) {
        iframe.src = url.toString();
      }
      if (mode === 'tablet') {
        shell.style.width = '792px';
        shell.style.height = '84vh';
        lbl.textContent = currentLang === 'en' ? 'Tablet Preview • 768px' : 'Xem thử Máy tính bảng • 768px';
      } else {
        shell.style.width = '414px';
        shell.style.height = '84vh';
        lbl.textContent = currentLang === 'en' ? 'Mobile Preview • 390px' : 'Xem thử Điện thoại • 390px';
      }
      overlay.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    }

    dock.querySelectorAll('.dev-btn').forEach((b) => {
      b.addEventListener('click', () => setDeviceMode(b.getAttribute('data-dev')));
    });
    document.getElementById('vico-dev-close')?.addEventListener('click', () => setDeviceMode('desktop'));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) setDeviceMode('desktop'); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !overlay.classList.contains('hidden')) setDeviceMode('desktop'); });
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.lang = currentLang;
    ensureModals();
    renderHeader();
    renderFooter();
    applyAutoI18n();
    bindZoomButtons(document);
    initDevicePreviewSwitcher();
  });
})();
