// Public Partnership Lead Submission API (Chuẩn Web Lớp 2, 8, 9, 12)
// Endpoint: POST /api/submit-lead
const {
  isSupabaseConfigured,
  getClientIp,
  hashIp,
  sanitizeText,
  parseBody,
  checkRateLimit,
  supabaseFetch,
} = require('./_lib/security');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`lead:${hashIp(ip)}`, 5, 60);
    if (!rl.allowed) {
      return res.status(429).json({ error: 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau 1 phút.' });
    }

    const body = parseBody(req);
    const fullName = sanitizeText(body.name, 120);
    const phone = sanitizeText(body.phone, 24);
    const company = sanitizeText(body.company, 160);
    const purpose = sanitizeText(body.scope || body.purpose, 160) || 'Hợp tác Sản xuất theo yêu cầu kỹ thuật';
    const message = sanitizeText(body.note || body.details || body.message, 1000);

    if (fullName.length < 2 || !/^[0-9+\-\s()]{8,20}$/.test(phone)) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ Họ tên và Số điện thoại hợp lệ (8–15 chữ số).' });
    }

    const leadCode = 'VICO-' + Date.now().toString().slice(-6) + Math.floor(10 + Math.random() * 89);

    if (isSupabaseConfigured()) {
      const dbRes = await supabaseFetch('/rest/v1/partner_leads', {
        method: 'POST',
        useServiceRole: true,
        headers: { Prefer: 'return=minimal' },
        body: {
          lead_code: leadCode,
          purpose,
          full_name: fullName,
          phone,
          company,
          message,
          status: 'new',
          source_ip_hash: hashIp(ip),
        },
      });
      if (!dbRes.ok) {
        console.error('[submit-lead db error]', dbRes.status);
        return res.status(500).json({ error: 'Không thể lưu yêu cầu lúc này. Vui lòng gọi Hotline 1800 558 829.' });
      }
    }

    if (process.env.GOOGLE_SHEETS_WEBHOOK_URL) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      await fetch(process.env.GOOGLE_SHEETS_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadCode, purpose, fullName, phone, company, message, createdAt: new Date().toISOString() }),
        signal: controller.signal,
      }).finally(() => clearTimeout(timeout));
    }

    return res.status(200).json({
      ok: true,
      leadCode,
      storedInDb: isSupabaseConfigured(),
      message: 'Đã tiếp nhận thông tin kết nối hợp tác thành công.',
    });
  } catch (err) {
    console.error('[api/submit-lead error]', err.message);
    return res.status(500).json({ error: 'Hệ thống đang bận, vui lòng liên hệ Hotline 1800 558 829.' });
  }
};
