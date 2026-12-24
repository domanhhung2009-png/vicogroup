// Admin Sales CRM Leads API (RBAC: CHỈ super_admin & sales_crm — content_editor bị chặn 403 tuyệt đối!)
const {
  sanitizeText,
  parseBody,
  supabaseFetch,
  requireAuth,
  writeAuditLog,
} = require('../_lib/security');

const VALID_STATUSES = ['new', 'discussing', 'closed', 'archived'];

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  const actor = await requireAuth(req, res, ['super_admin', 'sales_crm']);
  if (!actor) return;

  if (req.method === 'GET') {
    const status = VALID_STATUSES.includes(req.query?.status) ? `&status=eq.${req.query.status}` : '';
    const r = await supabaseFetch(`/rest/v1/partner_leads?order=created_at.desc${status}&limit=300`);
    if (!r.ok) return res.status(500).json({ error: 'Không thể tải danh sách đối tác kết nối.' });
    return res.status(200).json({ ok: true, items: r.data || [] });
  }

  const body = parseBody(req);

  // Ghi nhận audit log khi xuất Excel CSV
  if (req.method === 'POST' && body.action === 'log_export') {
    await writeAuditLog(actor, 'EXPORT_CSV', 'partner_leads', '', { count: Number(body.count) || 0 }, req);
    return res.status(200).json({ ok: true });
  }

  if (req.method === 'PATCH') {
    const id = sanitizeText(body.id, 60);
    if (!id) return res.status(400).json({ error: 'Thiếu mã hồ sơ đối tác.' });
    const patch = {};
    if (VALID_STATUSES.includes(body.status)) patch.status = body.status;
    if (body.internal_note !== undefined) patch.internal_note = sanitizeText(body.internal_note, 1500);

    const r = await supabaseFetch(`/rest/v1/partner_leads?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: patch,
    });
    if (!r.ok) return res.status(400).json({ error: 'Không thể cập nhật trạng thái đối tác.' });
    await writeAuditLog(actor, 'UPDATE', 'partner_leads', id, { status: patch.status }, req);
    return res.status(200).json({ ok: true, item: Array.isArray(r.data) ? r.data[0] : r.data });
  }

  if (req.method === 'DELETE') {
    if (actor.role !== 'super_admin') {
      return res.status(403).json({ error: 'Chỉ Ban Quản trị (super_admin) mới có quyền xóa vĩnh viễn hồ sơ đối tác.' });
    }
    const id = sanitizeText(req.query?.id || body.id, 60);
    if (!id) return res.status(400).json({ error: 'Thiếu mã hồ sơ cần xóa.' });
    const r = await supabaseFetch(`/rest/v1/partner_leads?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!r.ok) return res.status(400).json({ error: 'Không thể xóa hồ sơ đối tác.' });
    await writeAuditLog(actor, 'DELETE', 'partner_leads', id, {}, req);
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
};
