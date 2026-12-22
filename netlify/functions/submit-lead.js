// Serverless Function mẫu (Chuẩn Web Lớp 2, 8, 9, 12)
// Khi deploy lên Netlify/Vercel Production, frontend sẽ gửi POST về /.netlify/functions/submit-lead

const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 phút
const MAX_REQUESTS_PER_WINDOW = 5;
const ipMemoryStore = new Map(); // Lưu ý: Production quy mô lớn nên thay bằng Upstash Redis (Lớp 9 & 11)

function sanitizeText(str, maxLen = 300) {
  if (typeof str !== 'string') return '';
  return str.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  try {
    // 1. Rate Limiting cơ bản theo IP
    const ip = event.headers['x-nf-client-connection-ip'] || event.headers['x-forwarded-for'] || 'unknown';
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
      return {
        statusCode: 429,
        body: JSON.stringify({ error: 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau 1 phút.' }),
      };
    }

    // 2. Parse & Validate Input (Lớp 2)
    const body = JSON.parse(event.body || '{}');
    const type = body.type === 'OEM' || body.type === 'NPP' ? body.type : null;
    const name = sanitizeText(body.name, 120);
    const phone = sanitizeText(body.phone, 20);
    const company = sanitizeText(body.company, 150);
    const details = sanitizeText(body.details, 500);

    if (!type || !name || !/^[0-9+\-\s]{8,16}$/.test(phone)) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Vui lòng nhập đầy đủ Họ tên và Số điện thoại hợp lệ.' }),
      };
    }

    // 3. Ghi dữ liệu về Google Sheets / Supabase nếu đã cấu hình biến môi trường (Lớp 5)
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

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: true, message: 'Đã tiếp nhận yêu cầu thành công.' }),
    };
  } catch (err) {
    console.error('[submit-lead error]', err.message);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Hệ thống đang bận, vui lòng liên hệ Hotline 1800 558 829.' }),
    };
  }
};
