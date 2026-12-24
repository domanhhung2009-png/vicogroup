// Admin Products CRUD API (RBAC: super_admin & content_editor được ghi; sales_crm chỉ xem)
const {
  sanitizeText,
  sanitizeSlug,
  parseBody,
  supabaseFetch,
  requireAuth,
  writeAuditLog,
} = require('../_lib/security');

function parseStringList(input) {
  if (Array.isArray(input)) return input.map((s) => sanitizeText(String(s), 200)).filter(Boolean).slice(0, 10);
  if (typeof input === 'string') {
    return input.split('\n').map((s) => sanitizeText(s, 200)).filter(Boolean).slice(0, 10);
  }
  return [];
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const actor = await requireAuth(req, res, ['super_admin', 'content_editor', 'sales_crm']);
    if (!actor) return;
    const market = req.query?.market === 'domestic' || req.query?.market === 'export' ? `&market_type=eq.${req.query.market}` : '';
    const r = await supabaseFetch(`/rest/v1/products?deleted_at=is.null${market}&order=sort_order.asc,created_at.desc&limit=200`);
    if (!r.ok) return res.status(500).json({ error: 'Không thể tải danh sách sản phẩm.' });
    return res.status(200).json({ ok: true, items: r.data || [] });
  }

  const actor = await requireAuth(req, res, ['super_admin', 'content_editor']);
  if (!actor) return;

  const body = parseBody(req);

  if (req.method === 'POST') {
    const nameVi = sanitizeText(body.name_vi, 180);
    const imageUrl = sanitizeText(body.image_url, 600);
    const marketType = body.market_type === 'export' ? 'export' : 'domestic';
    if (!nameVi || !imageUrl) {
      return res.status(400).json({ error: 'Vui lòng nhập Tên sản phẩm (VI) và tải lên Hình ảnh sản phẩm.' });
    }
    const slug = sanitizeSlug(body.slug || nameVi) + '-' + Date.now().toString().slice(-4);
    const payload = {
      slug,
      market_type: marketType,
      category: sanitizeText(body.category, 60) || 'bot-giat',
      category_label_vi: sanitizeText(body.category_label_vi, 80) || 'Bột giặt',
      category_label_en: sanitizeText(body.category_label_en, 80) || 'Detergent',
      brand: sanitizeText(body.brand, 80) || 'VICO',
      name_vi: nameVi,
      name_en: sanitizeText(body.name_en, 180) || nameVi,
      badge_vi: sanitizeText(body.badge_vi, 80),
      badge_en: sanitizeText(body.badge_en, 80),
      short_desc_vi: sanitizeText(body.short_desc_vi, 500),
      short_desc_en: sanitizeText(body.short_desc_en, 500),
      safety_vi: parseStringList(body.safety_vi),
      safety_en: parseStringList(body.safety_en),
      variants_vi: sanitizeText(body.variants_vi, 240),
      variants_en: sanitizeText(body.variants_en, 240),
      usage_vi: sanitizeText(body.usage_vi, 400),
      usage_en: sanitizeText(body.usage_en, 400),
      image_url: imageUrl,
      sort_order: Number(body.sort_order) || 50,
      is_published: body.is_published !== false,
      created_by: actor.id,
    };

    const r = await supabaseFetch('/rest/v1/products', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: payload,
    });
    if (!r.ok) return res.status(400).json({ error: 'Không thể tạo sản phẩm mới (vui lòng kiểm tra dữ liệu).' });
    const created = Array.isArray(r.data) ? r.data[0] : r.data;
    await writeAuditLog(actor, 'CREATE', 'products', created?.id || slug, { name_vi: nameVi, market_type: marketType }, req);
    return res.status(201).json({ ok: true, item: created });
  }

  if (req.method === 'PATCH') {
    const id = sanitizeText(body.id, 60);
    if (!id) return res.status(400).json({ error: 'Thiếu mã sản phẩm cần cập nhật.' });
    const patch = {};
    const fields = [
      ['market_type', 20], ['category', 60], ['category_label_vi', 80], ['category_label_en', 80],
      ['brand', 80], ['name_vi', 180], ['name_en', 180], ['badge_vi', 80], ['badge_en', 80],
      ['short_desc_vi', 500], ['short_desc_en', 500], ['variants_vi', 240], ['variants_en', 240],
      ['usage_vi', 400], ['usage_en', 400], ['image_url', 600],
    ];
    fields.forEach(([k, max]) => {
      if (body[k] !== undefined) patch[k] = sanitizeText(String(body[k]), max);
    });
    if (body.safety_vi !== undefined) patch.safety_vi = parseStringList(body.safety_vi);
    if (body.safety_en !== undefined) patch.safety_en = parseStringList(body.safety_en);
    if (body.sort_order !== undefined) patch.sort_order = Number(body.sort_order) || 50;
    if (typeof body.is_published === 'boolean') patch.is_published = body.is_published;

    const r = await supabaseFetch(`/rest/v1/products?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: patch,
    });
    if (!r.ok) return res.status(400).json({ error: 'Không thể cập nhật sản phẩm.' });
    await writeAuditLog(actor, 'UPDATE', 'products', id, { fields: Object.keys(patch) }, req);
    return res.status(200).json({ ok: true, item: Array.isArray(r.data) ? r.data[0] : r.data });
  }

  if (req.method === 'DELETE') {
    const id = sanitizeText(req.query?.id || body.id, 60);
    if (!id) return res.status(400).json({ error: 'Thiếu mã sản phẩm cần xóa.' });
    // Xóa mềm (Soft delete) để có thể khôi phục khi cần
    const r = await supabaseFetch(`/rest/v1/products?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { deleted_at: new Date().toISOString(), is_published: false },
    });
    if (!r.ok) return res.status(400).json({ error: 'Không thể xóa sản phẩm.' });
    await writeAuditLog(actor, 'DELETE', 'products', id, { softDelete: true }, req);
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
};
