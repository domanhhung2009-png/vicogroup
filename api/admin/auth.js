// Admin Authentication API (Lớp 4 Auth + Lớp 9 Brute-force Rate Limiting + Lớp 12 Audit Log)
// Endpoints: POST /api/admin/auth (login) | GET /api/admin/auth (verify session)
const {
  getEnv,
  isSupabaseConfigured,
  getClientIp,
  hashIp,
  sanitizeText,
  parseBody,
  checkRateLimit,
  supabaseFetch,
  requireAuth,
  writeAuditLog,
} = require('../_lib/security');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const actor = await requireAuth(req, res);
    if (!actor) return;
    return res.status(200).json({ ok: true, user: actor });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  if (!isSupabaseConfigured()) {
    return res.status(503).json({
      error: 'Cổng quản trị chưa kết nối Supabase. Vui lòng cấu hình SUPABASE_URL, SUPABASE_ANON_KEY và SUPABASE_SERVICE_ROLE_KEY trên Vercel.',
    });
  }

  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`login:${hashIp(ip)}`, 5, 900); // Tối đa 5 lần / 15 phút
    if (!rl.allowed) {
      return res.status(429).json({
        error: 'Bạn đã thử đăng nhập quá số lần cho phép. Vui lòng thử lại sau 15 phút để đảm bảo an toàn tài khoản.',
      });
    }

    const body = parseBody(req);
    const email = sanitizeText(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';

    if (!email || !email.includes('@') || password.length < 8) {
      return res.status(400).json({ error: 'Vui lòng nhập Email và Mật khẩu hợp lệ.' });
    }

    const { supabaseUrl, anonKey } = getEnv();
    const authRes = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: anonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const authData = await authRes.json();
    if (!authRes.ok || !authData.access_token || !authData.user) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không chính xác.' });
    }

    const roleRes = await supabaseFetch(
      `/rest/v1/user_roles?user_id=eq.${encodeURIComponent(authData.user.id)}&select=user_id,email,full_name,role,is_active&limit=1`,
      { useServiceRole: true }
    );
    const profile = Array.isArray(roleRes.data) ? roleRes.data[0] : null;

    if (!profile || !profile.is_active) {
      return res.status(403).json({ error: 'Tài khoản của bạn chưa được phân quyền quản trị hoặc đã bị tạm khóa.' });
    }

    const actor = { id: authData.user.id, email: profile.email, fullName: profile.full_name, role: profile.role };
    await writeAuditLog(actor, 'LOGIN', 'auth', actor.id, { method: 'password' }, req);

    return res.status(200).json({
      ok: true,
      accessToken: authData.access_token,
      expiresIn: authData.expires_in || 3600,
      user: actor,
    });
  } catch (err) {
    console.error('[api/admin/auth error]', err.message);
    return res.status(500).json({ error: 'Không thể kết nối máy chủ xác thực lúc này.' });
  }
};
