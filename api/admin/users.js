// Admin Users & Audit Logs API (CHỈ super_admin — Tắt đăng ký công khai, tạo/khóa tài khoản nội bộ)
const {
  sanitizeText,
  parseBody,
  supabaseFetch,
  requireAuth,
  writeAuditLog,
} = require('../_lib/security');

const VALID_ROLES = ['super_admin', 'content_editor', 'sales_crm'];

function isStrongPassword(pw) {
  return typeof pw === 'string' && pw.length >= 10 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw) && /[^A-Za-z0-9]/.test(pw);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  const actor = await requireAuth(req, res, ['super_admin']);
  if (!actor) return;

  if (req.method === 'GET') {
    if (req.query?.view === 'audit') {
      const r = await supabaseFetch('/rest/v1/audit_logs?order=created_at.desc&limit=150');
      if (!r.ok) return res.status(500).json({ error: 'Không thể tải nhật ký kiểm toán hệ thống.' });
      return res.status(200).json({ ok: true, items: r.data || [] });
    }
    const r = await supabaseFetch('/rest/v1/user_roles?order=created_at.desc&limit=100');
    if (!r.ok) return res.status(500).json({ error: 'Không thể tải danh sách tài khoản.' });
    return res.status(200).json({ ok: true, items: r.data || [] });
  }

  const body = parseBody(req);

  if (req.method === 'POST') {
    const email = sanitizeText(body.email, 160).toLowerCase();
    const fullName = sanitizeText(body.full_name, 120);
    const role = VALID_ROLES.includes(body.role) ? body.role : null;
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !email.includes('@') || !role) {
      return res.status(400).json({ error: 'Vui lòng nhập Email hợp lệ và chọn Vai trò phân quyền.' });
    }
    if (!isStrongPassword(password)) {
      return res.status(400).json({
        error: 'Mật khẩu phải dài tối thiểu 10 ký tự, bao gồm chữ HOA, chữ thường, chữ số và ký tự đặc biệt.',
      });
    }

    const createRes = await supabaseFetch('/auth/v1/admin/users', {
      method: 'POST',
      useServiceRole: true,
      body: { email, password, email_confirm: true },
    });

    if (!createRes.ok || !createRes.data?.id) {
      return res.status(400).json({ error: 'Không thể tạo tài khoản mới (Email có thể đã tồn tại).' });
    }

    const roleRes = await supabaseFetch('/rest/v1/user_roles', {
      method: 'POST',
      useServiceRole: true,
      headers: { Prefer: 'return=representation' },
      body: { user_id: createRes.data.id, email, full_name: fullName, role, is_active: true },
    });

    if (!roleRes.ok) {
      return res.status(500).json({ error: 'Đã tạo Auth user nhưng lỗi gán vai trò. Vui lòng kiểm tra user_roles.' });
    }

    await writeAuditLog(actor, 'CREATE', 'user_roles', createRes.data.id, { email, role }, req);
    return res.status(201).json({ ok: true, item: Array.isArray(roleRes.data) ? roleRes.data[0] : roleRes.data });
  }

  if (req.method === 'PATCH') {
    const userId = sanitizeText(body.user_id, 60);
    if (!userId) return res.status(400).json({ error: 'Thiếu mã tài khoản.' });
    if (userId === actor.id && body.is_active === false) {
      return res.status(400).json({ error: 'Không thể tự khóa tài khoản super_admin đang đăng nhập.' });
    }
    const patch = {};
    if (VALID_ROLES.includes(body.role)) patch.role = body.role;
    if (typeof body.is_active === 'boolean') patch.is_active = body.is_active;
    if (body.full_name !== undefined) patch.full_name = sanitizeText(body.full_name, 120);

    const r = await supabaseFetch(`/rest/v1/user_roles?user_id=eq.${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: patch,
    });
    if (!r.ok) return res.status(400).json({ error: 'Không thể cập nhật quyền tài khoản.' });
    await writeAuditLog(actor, 'ROLE_CHANGE', 'user_roles', userId, patch, req);
    return res.status(200).json({ ok: true, item: Array.isArray(r.data) ? r.data[0] : r.data });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
};
