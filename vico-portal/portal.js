// VICO Portal — Secure CMS & Sales CRM Client (JWT + RBAC 3-Tier + Storage Upload + Audit)
(function () {
  const TOKEN_KEY = 'vico_portal_jwt_v1';
  let currentUser = null;
  let allProducts = [];
  let allNews = [];
  let allLeads = [];

  function escapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showToast(msg, type = 'success') {
    const box = document.getElementById('portal-toast');
    if (!box) return;
    const el = document.createElement('div');
    const bg = type === 'error' ? 'bg-red-600' : type === 'info' ? 'bg-slate-800' : 'bg-emerald-600';
    el.className = `${bg} text-white px-4 py-3 rounded-xl shadow-xl text-xs font-bold flex items-center gap-2 transition`;
    el.innerHTML = `<span>${type === 'error' ? '⚠️' : '✅'}</span><span>${escapeHtml(msg)}</span>`;
    box.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 3600);
  }

  function getToken() { return sessionStorage.getItem(TOKEN_KEY) || ''; }
  function setToken(t) { if (t) sessionStorage.setItem(TOKEN_KEY, t); else sessionStorage.removeItem(TOKEN_KEY); }

  async function apiFetch(url, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && url !== '/api/admin/auth') {
      logout('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
      throw new Error(data.error || 'Unauthorized');
    }
    if (!res.ok) throw new Error(data.error || 'Có lỗi xảy ra khi kết nối máy chủ.');
    return data;
  }

  function logout(reason) {
    setToken('');
    currentUser = null;
    document.getElementById('dashboard-screen').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
    if (reason) showToast(reason, 'info');
  }

  function canEditContent() { return currentUser && ['super_admin', 'content_editor'].includes(currentUser.role); }
  function canAccessLeads() { return currentUser && ['super_admin', 'sales_crm'].includes(currentUser.role); }
  function isSuperAdmin() { return currentUser && currentUser.role === 'super_admin'; }

  function renderLoading(el) {
    el.innerHTML = `<div class="p-10 text-center text-sm text-slate-500 font-semibold">⏳ Đang tải dữ liệu bảo mật...</div>`;
  }

  function initDashboard(user) {
    currentUser = user;
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('dashboard-screen').classList.remove('hidden');
    document.getElementById('user-email-label').textContent = user.email;
    document.getElementById('user-role-badge').textContent = user.role;

    const allowedTabs = [];
    if (canEditContent()) allowedTabs.push('products', 'news');
    if (canAccessLeads()) allowedTabs.push('leads');
    if (isSuperAdmin()) allowedTabs.push('users');

    document.querySelectorAll('.nav-tab').forEach((btn) => {
      const tab = btn.getAttribute('data-tab');
      btn.classList.toggle('hidden', !allowedTabs.includes(tab));
    });

    document.getElementById('btn-add-product')?.classList.toggle('hidden', !canEditContent());
    document.getElementById('btn-add-news')?.classList.toggle('hidden', !canEditContent());

    switchTab(allowedTabs[0] || 'products');
  }

  function switchTab(tab) {
    document.querySelectorAll('.nav-tab').forEach((b) => {
      const active = b.getAttribute('data-tab') === tab;
      b.classList.toggle('bg-[#0b2447]', active);
      b.classList.toggle('text-white', active);
      b.classList.toggle('text-slate-700', !active);
    });
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('hidden', p.id !== `tab-${tab}`));

    if (tab === 'products') loadProducts();
    if (tab === 'news') loadNews();
    if (tab === 'leads') loadLeads();
    if (tab === 'users') { loadUsers(); loadAuditLogs(); }
  }

  // ----- TỰ ĐỘNG TỐI ƯU ẢNH HD (<= 1600px, WebP/JPEG) & UPLOAD SUPABASE STORAGE (Hỗ trợ ảnh gốc tới 20MB) -----
  function compressImageToDataUrl(file, maxDim = 1600, quality = 0.86) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ.'));
        img.onload = () => {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          // Ưu tiên WebP (nhẹ & sắc nét), fallback JPEG nếu trình duyệt không hỗ trợ
          let outMime = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
          let dataUrl = canvas.toDataURL(outMime, quality);
          if (!dataUrl.startsWith(`data:${outMime}`)) {
            outMime = 'image/jpeg';
            dataUrl = canvas.toDataURL(outMime, quality);
          }
          // Nếu ảnh vẫn > 2.5MB sau nén lần 1, giảm chất lượng thêm một nấc
          if (dataUrl.length > 3.3 * 1024 * 1024) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.72);
            outMime = 'image/jpeg';
          }
          resolve({ base64: dataUrl, mimeType: outMime });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function bindImageUploader(fileInputId, urlInputSelector, previewId, folder) {
    const fileInput = document.getElementById(fileInputId);
    const preview = document.getElementById(previewId);
    if (!fileInput) return;

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        showToast('Chỉ chấp nhận ảnh định dạng JPG, PNG hoặc WebP.', 'error');
        fileInput.value = '';
        return;
      }
      if (file.size > 20 * 1024 * 1024) {
        showToast('Ảnh gốc quá lớn (> 20MB). Vui lòng chọn ảnh dưới 20MB.', 'error');
        fileInput.value = '';
        return;
      }
      showToast('Đang tối ưu ảnh HD & tải lên Supabase Storage...', 'info');
      try {
        const optimized = await compressImageToDataUrl(file);
        const res = await apiFetch('/api/admin/upload', {
          method: 'POST',
          body: JSON.stringify({ mimeType: optimized.mimeType, folder, base64: optimized.base64 }),
        });
        const urlInput = document.querySelector(urlInputSelector);
        if (urlInput) urlInput.value = res.url;
        if (preview) { preview.src = res.url; preview.classList.remove('hidden'); }
        showToast('Đã tối ưu & tải ảnh lên Supabase Storage thành công!');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        fileInput.value = '';
      }
    });
  }

  // ----- PHÂN HỆ 1: SẢN PHẨM -----
  async function loadProducts() {
    const wrap = document.getElementById('products-list-wrap');
    renderLoading(wrap);
    try {
      const res = await apiFetch('/api/admin/products');
      allProducts = res.items || [];
      renderProductsTable();
    } catch (err) {
      wrap.innerHTML = `<div class="p-8 text-center text-red-600 text-sm font-semibold">${escapeHtml(err.message)}</div>`;
    }
  }

  function renderProductsTable() {
    const wrap = document.getElementById('products-list-wrap');
    const filter = document.getElementById('prod-filter-market').value;
    const list = filter === 'all' ? allProducts : allProducts.filter((p) => p.market_type === filter);

    if (!list.length) {
      wrap.innerHTML = `<div class="p-10 text-center text-slate-500 text-sm">Chưa có sản phẩm nào trong mục này. Bấm "+ Thêm sản phẩm mới" để bắt đầu.</div>`;
      return;
    }

    wrap.innerHTML = `
      <table class="w-full text-left border-collapse text-xs sm:text-sm">
        <thead class="bg-slate-50 text-[11px] uppercase text-slate-500 font-extrabold border-b border-slate-200">
          <tr>
            <th class="py-3 px-4">Sản phẩm</th>
            <th class="py-3 px-4">Thị trường</th>
            <th class="py-3 px-4">Thương hiệu</th>
            <th class="py-3 px-4">Trạng thái</th>
            <th class="py-3 px-4 text-right">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${list.map((p) => `
            <tr class="border-b border-slate-100 hover:bg-slate-50">
              <td class="py-3 px-4 flex items-center gap-3">
                <img src="${escapeHtml(p.image_url)}" alt="" class="w-12 h-12 rounded-lg object-contain border border-slate-200 bg-white shrink-0" />
                <div>
                  <div class="font-bold text-slate-900">${escapeHtml(p.name_vi)}</div>
                  <div class="text-xs text-slate-500">${escapeHtml(p.name_en)}</div>
                </div>
              </td>
              <td class="py-3 px-4">
                <span class="px-2.5 py-1 rounded-full text-[11px] font-bold ${p.market_type === 'export' ? 'bg-cyan-100 text-cyan-800' : 'bg-blue-100 text-blue-800'}">
                  ${p.market_type === 'export' ? 'Xuất khẩu' : 'Nội địa'}
                </span>
              </td>
              <td class="py-3 px-4 font-semibold">${escapeHtml(p.brand)}</td>
              <td class="py-3 px-4">
                <button data-toggle-prod="${p.id}" data-pub="${p.is_published}" class="px-2.5 py-1 rounded-full text-[11px] font-bold ${p.is_published ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}">
                  ${p.is_published ? 'Đang hiển thị' : 'Đang ẩn'}
                </button>
              </td>
              <td class="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                <button data-edit-prod="${p.id}" class="bg-sky-50 hover:bg-sky-100 text-[#0e4da4] text-xs font-bold px-3 py-1.5 rounded-lg">Sửa</button>
                <button data-del-prod="${p.id}" class="bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold px-3 py-1.5 rounded-lg">Xóa</button>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>`;

    wrap.querySelectorAll('[data-toggle-prod]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          await apiFetch('/api/admin/products', {
            method: 'PATCH',
            body: JSON.stringify({ id: b.dataset.toggleProd, is_published: b.dataset.pub !== 'true' }),
          });
          showToast('Đã cập nhật trạng thái hiển thị sản phẩm.');
          loadProducts();
        } catch (err) { showToast(err.message, 'error'); }
      });
    });

    wrap.querySelectorAll('[data-edit-prod]').forEach((b) => {
      b.addEventListener('click', () => openProductEditor(allProducts.find((x) => x.id === b.dataset.editProd)));
    });

    wrap.querySelectorAll('[data-del-prod]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!confirm('Bạn chắc chắn muốn ẩn/xóa mềm sản phẩm này?')) return;
        try {
          await apiFetch(`/api/admin/products?id=${encodeURIComponent(b.dataset.delProd)}`, { method: 'DELETE' });
          showToast('Đã xóa mềm sản phẩm.');
          loadProducts();
        } catch (err) { showToast(err.message, 'error'); }
      });
    });
  }

  function openProductEditor(prod = null) {
    const modal = document.getElementById('product-editor-modal');
    const form = document.getElementById('product-editor-form');
    const preview = document.getElementById('prod-image-preview');
    document.getElementById('prod-modal-title').textContent = prod ? 'Cập Nhật Sản Phẩm' : 'Thêm Sản Phẩm Mới';
    form.reset();
    form.id.value = prod?.id || '';
    form.market_type.value = prod?.market_type || 'domestic';
    form.category.value = prod?.category || 'bot-giat';
    form.brand.value = prod?.brand || 'VICO';
    form.name_vi.value = prod?.name_vi || '';
    form.name_en.value = prod?.name_en || '';
    form.badge_vi.value = prod?.badge_vi || '';
    form.badge_en.value = prod?.badge_en || '';
    form.short_desc_vi.value = prod?.short_desc_vi || '';
    form.short_desc_en.value = prod?.short_desc_en || '';
    form.safety_vi.value = Array.isArray(prod?.safety_vi) ? prod.safety_vi.join('\n') : '';
    form.safety_en.value = Array.isArray(prod?.safety_en) ? prod.safety_en.join('\n') : '';
    form.variants_vi.value = prod?.variants_vi || '';
    form.variants_en.value = prod?.variants_en || '';
    form.image_url.value = prod?.image_url || '';
    form.is_published.checked = prod ? Boolean(prod.is_published) : true;
    if (prod?.image_url) { preview.src = prod.image_url; preview.classList.remove('hidden'); }
    else preview.classList.add('hidden');
    modal.classList.remove('hidden');
  }

  // ----- PHÂN HỆ 2: TIN TỨC & SỰ KIỆN -----
  async function loadNews() {
    const wrap = document.getElementById('news-list-wrap');
    renderLoading(wrap);
    try {
      const res = await apiFetch('/api/admin/news');
      allNews = res.items || [];
      renderNewsTable();
    } catch (err) {
      wrap.innerHTML = `<div class="p-8 text-center text-red-600 text-sm font-semibold">${escapeHtml(err.message)}</div>`;
    }
  }

  function renderNewsTable() {
    const wrap = document.getElementById('news-list-wrap');
    if (!allNews.length) {
      wrap.innerHTML = `<div class="p-10 text-center text-slate-500 text-sm">Chưa có bài viết nào. Bấm "+ Soạn bài viết mới" để xuất bản tin tức.</div>`;
      return;
    }
    wrap.innerHTML = `
      <table class="w-full text-left border-collapse text-xs sm:text-sm">
        <thead class="bg-slate-50 text-[11px] uppercase text-slate-500 font-extrabold border-b border-slate-200">
          <tr>
            <th class="py-3 px-4">Bài viết</th>
            <th class="py-3 px-4">Danh mục</th>
            <th class="py-3 px-4">Trạng thái</th>
            <th class="py-3 px-4">Ngày đăng</th>
            <th class="py-3 px-4 text-right">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${allNews.map((n) => `
            <tr class="border-b border-slate-100 hover:bg-slate-50">
              <td class="py-3 px-4 flex items-center gap-3">
                <img src="${escapeHtml(n.cover_image_url)}" alt="" class="w-16 h-11 rounded-lg object-cover border border-slate-200 shrink-0" />
                <div>
                  <div class="font-bold text-slate-900">${escapeHtml(n.title_vi)}</div>
                  <div class="text-xs text-slate-500">${escapeHtml(n.title_en)}</div>
                </div>
              </td>
              <td class="py-3 px-4 text-xs font-semibold">${escapeHtml(n.category_vi)}</td>
              <td class="py-3 px-4">
                <span class="px-2.5 py-1 rounded-full text-[11px] font-bold ${n.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                  ${n.status === 'published' ? 'Đã xuất bản' : 'Bản nháp'}
                </span>
              </td>
              <td class="py-3 px-4 text-xs text-slate-500">${new Date(n.published_at).toLocaleDateString('vi-VN')}</td>
              <td class="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                <button data-edit-news="${n.id}" class="bg-sky-50 hover:bg-sky-100 text-[#0e4da4] text-xs font-bold px-3 py-1.5 rounded-lg">Sửa</button>
                <button data-del-news="${n.id}" class="bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold px-3 py-1.5 rounded-lg">Xóa</button>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>`;

    wrap.querySelectorAll('[data-edit-news]').forEach((b) => {
      b.addEventListener('click', () => openNewsEditor(allNews.find((x) => x.id === b.dataset.editNews)));
    });
    wrap.querySelectorAll('[data-del-news]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!confirm('Xóa mềm bài viết này?')) return;
        try {
          await apiFetch(`/api/admin/news?id=${encodeURIComponent(b.dataset.delNews)}`, { method: 'DELETE' });
          showToast('Đã xóa mềm bài viết.');
          loadNews();
        } catch (err) { showToast(err.message, 'error'); }
      });
    });
  }

  function openNewsEditor(post = null) {
    const modal = document.getElementById('news-editor-modal');
    const form = document.getElementById('news-editor-form');
    const preview = document.getElementById('news-image-preview');
    document.getElementById('news-modal-title').textContent = post ? 'Chỉnh Sửa Bài Viết' : 'Soạn Bài Viết Mới';
    form.reset();
    form.id.value = post?.id || '';
    form.category_vi.value = post?.category_vi || 'Tin doanh nghiệp';
    form.category_en.value = post?.category_en || 'Corporate News';
    form.status.value = post?.status || 'published';
    form.title_vi.value = post?.title_vi || '';
    form.title_en.value = post?.title_en || '';
    form.summary_vi.value = post?.summary_vi || '';
    form.summary_en.value = post?.summary_en || '';
    form.content_vi.value = post?.content_vi || '';
    form.content_en.value = post?.content_en || '';
    form.cover_image_url.value = post?.cover_image_url || '';
    if (post?.cover_image_url) { preview.src = post.cover_image_url; preview.classList.remove('hidden'); }
    else preview.classList.add('hidden');
    modal.classList.remove('hidden');
  }

  // ----- PHÂN HỆ 3: SALES CRM LEADS -----
  async function loadLeads() {
    const wrap = document.getElementById('leads-list-wrap');
    renderLoading(wrap);
    try {
      const res = await apiFetch('/api/admin/leads');
      allLeads = res.items || [];
      renderLeadsTable();
    } catch (err) {
      wrap.innerHTML = `<div class="p-8 text-center text-red-600 text-sm font-semibold">${escapeHtml(err.message)}</div>`;
    }
  }

  function renderLeadsTable() {
    const wrap = document.getElementById('leads-list-wrap');
    const statusF = document.getElementById('lead-filter-status').value;
    const q = (document.getElementById('lead-search').value || '').trim().toLowerCase();
    const list = allLeads.filter((l) => {
      const okStatus = statusF === 'all' || l.status === statusF;
      const okQ = !q || [l.full_name, l.phone, l.company, l.purpose, l.message].some((v) => String(v || '').toLowerCase().includes(q));
      return okStatus && okQ;
    });

    if (!list.length) {
      wrap.innerHTML = `<div class="p-10 text-center text-slate-500 text-sm">Chưa có hồ sơ đối tác kết nối nào khớp bộ lọc.</div>`;
      return;
    }

    wrap.innerHTML = `
      <table class="w-full text-left border-collapse text-xs sm:text-sm">
        <thead class="bg-slate-50 text-[11px] uppercase text-slate-500 font-extrabold border-b border-slate-200">
          <tr>
            <th class="py-3 px-4">Mã / Ngày</th>
            <th class="py-3 px-4">Đại diện / Đơn vị</th>
            <th class="py-3 px-4">Mục đích & Nội dung</th>
            <th class="py-3 px-4">Trạng thái chăm sóc</th>
            <th class="py-3 px-4">Ghi chú nội bộ</th>
          </tr>
        </thead>
        <tbody>
          ${list.map((l) => `
            <tr class="border-b border-slate-100 hover:bg-slate-50 align-top">
              <td class="py-3 px-4 whitespace-nowrap">
                <div class="font-extrabold text-[#0b2447]">${escapeHtml(l.lead_code)}</div>
                <div class="text-[11px] text-slate-500">${new Date(l.created_at).toLocaleString('vi-VN')}</div>
              </td>
              <td class="py-3 px-4">
                <div class="font-bold text-slate-900">${escapeHtml(l.full_name)}</div>
                <div class="text-xs text-slate-500">${escapeHtml(l.company || '—')}</div>
                <a href="tel:${escapeHtml(l.phone)}" class="inline-block mt-1 text-xs font-extrabold text-emerald-700 hover:underline">📞 ${escapeHtml(l.phone)}</a>
              </td>
              <td class="py-3 px-4 max-w-xs">
                <span class="inline-block text-[11px] font-bold bg-sky-50 text-[#0e4da4] px-2 py-0.5 rounded-full mb-1">${escapeHtml(l.purpose)}</span>
                <p class="text-xs text-slate-600">${escapeHtml(l.message || '—')}</p>
              </td>
              <td class="py-3 px-4">
                <select data-lead-status="${l.id}" class="text-xs font-bold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white">
                  <option value="new" ${l.status === 'new' ? 'selected' : ''}>Mới</option>
                  <option value="discussing" ${l.status === 'discussing' ? 'selected' : ''}>Đang trao đổi</option>
                  <option value="closed" ${l.status === 'closed' ? 'selected' : ''}>Đã chốt</option>
                  <option value="archived" ${l.status === 'archived' ? 'selected' : ''}>Lưu trữ</option>
                </select>
              </td>
              <td class="py-3 px-4">
                <div class="flex gap-1.5">
                  <input data-lead-note-input="${l.id}" value="${escapeHtml(l.internal_note)}" placeholder="Ghi chú sale..." class="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 w-44" />
                  <button data-save-note="${l.id}" class="bg-[#0b2447] text-white text-xs font-bold px-2.5 py-1.5 rounded-lg">Lưu</button>
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>`;

    wrap.querySelectorAll('[data-lead-status]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        try {
          await apiFetch('/api/admin/leads', { method: 'PATCH', body: JSON.stringify({ id: sel.dataset.leadStatus, status: sel.value }) });
          showToast('Đã cập nhật trạng thái chăm sóc.');
        } catch (err) { showToast(err.message, 'error'); }
      });
    });

    wrap.querySelectorAll('[data-save-note]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.saveNote;
        const note = wrap.querySelector(`[data-lead-note-input="${id}"]`)?.value || '';
        try {
          await apiFetch('/api/admin/leads', { method: 'PATCH', body: JSON.stringify({ id, internal_note: note }) });
          showToast('Đã lưu ghi chú chăm sóc.');
        } catch (err) { showToast(err.message, 'error'); }
      });
    });
  }

  // ----- PHÂN HỆ 4: NHÂN SỰ & AUDIT LOGS (CHỈ super_admin) -----
  async function loadUsers() {
    const wrap = document.getElementById('users-list-wrap');
    renderLoading(wrap);
    try {
      const res = await apiFetch('/api/admin/users');
      const items = res.items || [];
      wrap.innerHTML = `
        <table class="w-full text-left border-collapse text-xs">
          <thead class="bg-slate-50 uppercase text-slate-500 font-extrabold border-b">
            <tr><th class="py-2.5 px-3">Email / Họ tên</th><th class="py-2.5 px-3">Vai trò</th><th class="py-2.5 px-3">Trạng thái</th></tr>
          </thead>
          <tbody>
            ${items.map((u) => `
              <tr class="border-b border-slate-100">
                <td class="py-2.5 px-3"><div class="font-bold">${escapeHtml(u.email)}</div><div class="text-slate-500">${escapeHtml(u.full_name)}</div></td>
                <td class="py-2.5 px-3 font-extrabold text-[#0e4da4]">${escapeHtml(u.role)}</td>
                <td class="py-2.5 px-3">
                  <button data-toggle-user="${u.user_id}" data-active="${u.is_active}" class="px-2.5 py-1 rounded-full font-bold ${u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}">
                    ${u.is_active ? 'Đang hoạt động' : 'Đã khóa'}
                  </button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>`;
      wrap.querySelectorAll('[data-toggle-user]').forEach((b) => {
        b.addEventListener('click', async () => {
          try {
            await apiFetch('/api/admin/users', { method: 'PATCH', body: JSON.stringify({ user_id: b.dataset.toggleUser, is_active: b.dataset.active !== 'true' }) });
            showToast('Đã cập nhật trạng thái tài khoản.');
            loadUsers();
          } catch (err) { showToast(err.message, 'error'); }
        });
      });
    } catch (err) {
      wrap.innerHTML = `<div class="p-6 text-red-600 text-xs font-semibold">${escapeHtml(err.message)}</div>`;
    }
  }

  async function loadAuditLogs() {
    const wrap = document.getElementById('audit-list-wrap');
    renderLoading(wrap);
    try {
      const res = await apiFetch('/api/admin/users?view=audit');
      const items = res.items || [];
      if (!items.length) { wrap.innerHTML = `<div class="p-6 text-center text-xs text-slate-500">Chưa có nhật ký hoạt động.</div>`; return; }
      wrap.innerHTML = `
        <table class="w-full text-left border-collapse text-xs">
          <thead class="bg-slate-50 uppercase text-slate-500 font-extrabold border-b">
            <tr><th class="py-2.5 px-3">Thời gian</th><th class="py-2.5 px-3">Tài khoản</th><th class="py-2.5 px-3">Hành động</th><th class="py-2.5 px-3">Tài nguyên</th></tr>
          </thead>
          <tbody>
            ${items.map((a) => `
              <tr class="border-b border-slate-100">
                <td class="py-2 px-3 text-slate-500 whitespace-nowrap">${new Date(a.created_at).toLocaleString('vi-VN')}</td>
                <td class="py-2 px-3"><span class="font-bold">${escapeHtml(a.user_email)}</span> <span class="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded">${escapeHtml(a.user_role)}</span></td>
                <td class="py-2 px-3 font-extrabold text-[#0b2447]">${escapeHtml(a.action)}</td>
                <td class="py-2 px-3 text-slate-600">${escapeHtml(a.resource)} ${a.resource_id ? '(' + escapeHtml(a.resource_id.slice(0, 18)) + ')' : ''}</td>
              </tr>`).join('')}
          </tbody>
        </table>`;
    } catch (err) {
      wrap.innerHTML = `<div class="p-6 text-red-600 text-xs font-semibold">${escapeHtml(err.message)}</div>`;
    }
  }

  // ----- KHỞI TẠO SỰ KIỆN -----
  document.addEventListener('DOMContentLoaded', async () => {
    document.getElementById('login-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('login-error');
      const btn = document.getElementById('btn-login-submit');
      errBox.classList.add('hidden');
      btn.disabled = true;
      btn.textContent = '⏳ Đang xác thực...';
      try {
        const res = await apiFetch('/api/admin/auth', {
          method: 'POST',
          body: JSON.stringify({
            email: document.getElementById('login-email').value.trim(),
            password: document.getElementById('login-password').value,
          }),
        });
        setToken(res.accessToken);
        initDashboard(res.user);
        showToast(`Chào mừng ${res.user.fullName || res.user.email} (${res.user.role})!`);
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Đăng Nhập Hệ Thống';
      }
    });

    document.getElementById('btn-logout')?.addEventListener('click', () => logout('Đã đăng xuất an toàn.'));
    document.querySelectorAll('.nav-tab').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
    document.getElementById('prod-filter-market')?.addEventListener('change', renderProductsTable);
    document.getElementById('btn-add-product')?.addEventListener('click', () => openProductEditor(null));
    document.getElementById('btn-add-news')?.addEventListener('click', () => openNewsEditor(null));
    document.getElementById('lead-filter-status')?.addEventListener('change', renderLeadsTable);
    document.getElementById('lead-search')?.addEventListener('input', renderLeadsTable);
    document.getElementById('btn-refresh-audit')?.addEventListener('click', loadAuditLogs);

    bindImageUploader('prod-image-file', '#product-editor-form input[name="image_url"]', 'prod-image-preview', 'products');
    bindImageUploader('news-image-file', '#news-editor-form input[name="cover_image_url"]', 'news-image-preview', 'news');

    document.getElementById('product-editor-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const id = fd.get('id');
      const catMap = { 'bot-giat': ['Bột giặt', 'Detergent Powder'], 'nuoc-giat': ['Nước giặt xả', 'Liquid Detergent'], 'rua-chen': ['Nước rửa chén', 'Dishwashing Liquid'] };
      const cat = fd.get('category');
      const payload = {
        id: id || undefined,
        market_type: fd.get('market_type'),
        category: cat,
        category_label_vi: catMap[cat]?.[0] || 'Sản phẩm',
        category_label_en: catMap[cat]?.[1] || 'Product',
        brand: fd.get('brand'),
        name_vi: fd.get('name_vi'),
        name_en: fd.get('name_en'),
        badge_vi: fd.get('badge_vi'),
        badge_en: fd.get('badge_en'),
        short_desc_vi: fd.get('short_desc_vi'),
        short_desc_en: fd.get('short_desc_en'),
        safety_vi: fd.get('safety_vi'),
        safety_en: fd.get('safety_en'),
        variants_vi: fd.get('variants_vi'),
        variants_en: fd.get('variants_en'),
        image_url: fd.get('image_url'),
        is_published: e.target.is_published.checked,
      };
      try {
        await apiFetch('/api/admin/products', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
        document.getElementById('product-editor-modal').classList.add('hidden');
        showToast(id ? 'Đã cập nhật sản phẩm!' : 'Đã thêm sản phẩm mới!');
        loadProducts();
      } catch (err) { showToast(err.message, 'error'); }
    });

    document.getElementById('news-editor-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const id = fd.get('id');
      const payload = Object.fromEntries(fd.entries());
      if (!id) delete payload.id;
      try {
        await apiFetch('/api/admin/news', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
        document.getElementById('news-editor-modal').classList.add('hidden');
        showToast(id ? 'Đã cập nhật bài viết!' : 'Đã tạo bài viết mới!');
        loadNews();
      } catch (err) { showToast(err.message, 'error'); }
    });

    document.getElementById('btn-export-leads')?.addEventListener('click', async () => {
      if (!allLeads.length) { showToast('Không có dữ liệu để xuất.', 'info'); return; }
      const headers = ['Ma ho so', 'Trang thai', 'Ho ten', 'So dien thoai', 'Don vi / Khu vuc', 'Muc dich', 'Noi dung', 'Ghi chu noi bo', 'Ngay gui'];
      const rows = allLeads.map((l) => [l.lead_code, l.status, l.full_name, l.phone, l.company, l.purpose, l.message, l.internal_note, l.created_at].map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(','));
      const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `VICO-SalesCRM-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      try { await apiFetch('/api/admin/leads', { method: 'POST', body: JSON.stringify({ action: 'log_export', count: allLeads.length }) }); } catch {}
      showToast('Đã xuất file Excel (CSV) và ghi nhận nhật ký kiểm toán!');
    });

    document.getElementById('create-user-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      try {
        await apiFetch('/api/admin/users', { method: 'POST', body: JSON.stringify(payload) });
        e.target.reset();
        showToast('Đã cấp tài khoản nhân viên mới thành công!');
        loadUsers();
        loadAuditLogs();
      } catch (err) { showToast(err.message, 'error'); }
    });

    // Tự động khôi phục phiên nếu JWT còn hiệu lực
    if (getToken()) {
      try {
        const res = await apiFetch('/api/admin/auth');
        if (res.user) initDashboard(res.user);
      } catch {
        setToken('');
      }
    }
  });
})();
