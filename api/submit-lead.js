// Vercel Serverless Function (Chuẩn Web Lớp 2, 8, 9, 12)
// Endpoint: POST /api/submit-lead

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 5;
const ipMemoryStore = new Map();

function sanitizeText(str, maxLen = 300) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const now = Date.now();
    const record = ipMemoryStore.get(ip) || { count: 0, start: now };
    if (now - record.start > RATE_LIMIT_WINDOW_MS) {
      record.count = 1;
      record.start = now;
    } else {
      record.count += 1;
    }
    ipMemoryStore.set(ip, record);

    if (record.count > MAX_REQUESTS_PER_WINDOW) {
      return res.status(429).json({ error: 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau 1 phút.' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const allowedTypes = ['PARTNER', 'PRODUCTION', 'DISTRIBUTION', 'EXPORT', 'OEM', 'NPP'];
    const type = allowedTypes.includes(body.type) ? body.type : 'PARTNER';
    const name = sanitizeText(body.name, 120);
    const phone = sanitizeText(body.phone, 20);
    const company = sanitizeText(body.company, 150);
    const details = sanitizeText(body.details, 500);

    if (!type || !name || !/^[0-9+\-\s]{8,16}$/.test(phone)) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ Họ tên và Số điện thoại hợp lệ.' });
    }

    if (process.env.GOOGLE_SHEETS_WEBHOOK_URL) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      await fetch(process.env.GOOGLE_SHEETS_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, name, phone, company, details, createdAt: new Date().toISOString() }),
        signal: controller.signal,
      }).finally(() => clearTimeout(timeout));
    }

    return res.status(200).json({ ok: true, message: 'Đã tiếp nhận yêu cầu thành công.' });
  } catch (err) {
    console.error('[api/submit-lead error]', err.message);
    return res.status(500).json({ error: 'Hệ thống đang bận, vui lòng liên hệ Hotline 1800 558 829.' });
  }
};
