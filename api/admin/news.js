// Admin News & Events CRUD API (RBAC: super_admin & content_editor được ghi)
const {
  sanitizeText,
  sanitizeMultiline,
  sanitizeSlug,
  parseBody,
  supabaseFetch,
  requireAuth,
  writeAuditLog,
} = require('../_lib/security');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const actor = await requireAuth(req, res, ['super_admin', 'content_editor', 'sales_crm']);
    if (!actor) return;
    const r = await supabaseFetch('/rest/v1/news_posts?deleted_at=is.null&order=published_at.desc,created_at.desc&limit=100');
    if (!r.ok) return res.status(500).json({ error: 'Không thể tải danh sách tin tức.' });
    return res.status(200).json({ ok: true, items: r.data || [] });
  }

  const actor = await requireAuth(req, res, ['super_admin', 'content_editor']);
  if (!actor) return;

  const body = parseBody(req);

  if (req.method === 'POST') {
    const titleVi = sanitizeText(body.title_vi, 220);
    if (!titleVi) return res.status(400).json({ error: 'Vui lòng nhập Tiêu đề bài viết (Tiếng Việt).' });
    const slug = sanitizeSlug(body.slug || titleVi) + '-' + Date.now().toString().slice(-4);
    const status = body.status === 'published' ? 'published' : 'draft';

    const payload = {
      slug,
      category_vi: sanitizeText(body.category_vi, 80) || 'Tin doanh nghiệp',
      category_en: sanitizeText(body.category_en, 80) || 'Corporate News',
      title_vi: titleVi,
      title_en: sanitizeText(body.title_en, 220) || titleVi,
      summary_vi: sanitizeText(body.summary_vi, 500),
      summary_en: sanitizeText(body.summary_en, 500),
      content_vi: sanitizeMultiline(body.content_vi, 12000),
      content_en: sanitizeMultiline(body.content_en, 12000),
      cover_image_url: sanitizeText(body.cover_image_url, 600) || './assets/factory/capacity-2.jpg',
      status,
      published_at: body.published_at ? new Date(body.published_at).toISOString() : new Date().toISOString(),
      created_by: actor.id,
    };

    const r = await supabaseFetch('/rest/v1/news_posts', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: payload,
    });
    if (!r.ok) return res.status(400).json({ error: 'Không thể tạo bài viết mới.' });
    const created = Array.isArray(r.data) ? r.data[0] : r.data;
    await writeAuditLog(actor, 'CREATE', 'news_posts', created?.id || slug, { title_vi: titleVi, status }, req);
    return res.status(201).json({ ok: true, item: created });
  }

  if (req.method === 'PATCH') {
    const id = sanitizeText(body.id, 60);
    if (!id) return res.status(400).json({ error: 'Thiếu mã bài viết cần cập nhật.' });
    const patch = {};
    [
      ['category_vi', 80], ['category_en', 80], ['title_vi', 220], ['title_en', 220],
      ['summary_vi', 500], ['summary_en', 500], ['cover_image_url', 600],
    ].forEach(([k, max]) => {
      if (body[k] !== undefined) patch[k] = sanitizeText(String(body[k]), max);
    });
    if (body.content_vi !== undefined) patch.content_vi = sanitizeMultiline(body.content_vi, 12000);
    if (body.content_en !== undefined) patch.content_en = sanitizeMultiline(body.content_en, 12000);
    if (body.status === 'draft' || body.status === 'published') patch.status = body.status;
    if (body.published_at) patch.published_at = new Date(body.published_at).toISOString();

    const r = await supabaseFetch(`/rest/v1/news_posts?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: patch,
    });
    if (!r.ok) return res.status(400).json({ error: 'Không thể cập nhật bài viết.' });
    await writeAuditLog(actor, 'UPDATE', 'news_posts', id, { fields: Object.keys(patch) }, req);
    return res.status(200).json({ ok: true, item: Array.isArray(r.data) ? r.data[0] : r.data });
  }

  if (req.method === 'DELETE') {
    const id = sanitizeText(req.query?.id || body.id, 60);
    if (!id) return res.status(400).json({ error: 'Thiếu mã bài viết cần xóa.' });
    const r = await supabaseFetch(`/rest/v1/news_posts?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { deleted_at: new Date().toISOString(), status: 'draft' },
    });
    if (!r.ok) return res.status(400).json({ error: 'Không thể xóa bài viết.' });
    await writeAuditLog(actor, 'DELETE', 'news_posts', id, { softDelete: true }, req);
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
};
