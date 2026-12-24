// Core Security, RBAC, Rate Limiting & Audit Helpers (Chuẩn Web Lớp 2, 4, 8, 9, 11, 12)
const crypto = require('crypto');

const memoryRateStore = new Map();

function getEnv() {
  return {
    supabaseUrl: (process.env.SUPABASE_URL || '').replace(/\/$/, ''),
    anonKey: process.env.SUPABASE_ANON_KEY || '',
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    upstashUrl: (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, ''),
    upstashToken: process.env.UPSTASH_REDIS_REST_TOKEN || '',
  };
}

function isSupabaseConfigured() {
  const { supabaseUrl, anonKey, serviceKey } = getEnv();
  return Boolean(supabaseUrl && anonKey && serviceKey);
}

function getClientIp(req) {
  return (req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || 'unknown').split(',')[0].trim();
}

function hashIp(ip) {
  return crypto.createHash('sha256').update(String(ip || 'unknown')).digest('hex').slice(0, 16);
}

function sanitizeText(val, maxLen = 500) {
  if (typeof val !== 'string') return '';
  return val.replace(/[<>]/g, '').replace(/\u0000/g, '').trim().slice(0, maxLen);
}

function sanitizeMultiline(val, maxLen = 8000) {
  if (typeof val !== 'string') return '';
  return val.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '').replace(/[<>]/g, '').replace(/\u0000/g, '').trim().slice(0, maxLen);
}

function sanitizeSlug(val) {
  return String(val || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'object') return req.body;
  try {
    return JSON.parse(req.body);
  } catch {
    return {};
  }
}

// Rate Limiting (Lớp 9 & 11): Ưu tiên Upstash Redis phân tán, fallback bộ nhớ cục bộ
async function checkRateLimit(bucketKey, maxRequests, windowSeconds) {
  const { upstashUrl, upstashToken } = getEnv();
  const key = `vico:rl:${bucketKey}`;

  if (upstashUrl && upstashToken) {
    try {
      const res = await fetch(`${upstashUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', key],
          ['EXPIRE', key, windowSeconds, 'NX'],
        ]),
      });
      if (res.ok) {
        const data = await res.json();
        const count = Number(data?.[0]?.result || 1);
        return { allowed: count <= maxRequests, remaining: Math.max(0, maxRequests - count) };
      }
    } catch {
      // Fallback safely if Redis temporarily unreachable
    }
  }

  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const entry = memoryRateStore.get(key) || { count: 0, start: now };
  if (now - entry.start > windowMs) {
    entry.count = 1;
    entry.start = now;
  } else {
    entry.count += 1;
  }
  memoryRateStore.set(key, entry);
  return { allowed: entry.count <= maxRequests, remaining: Math.max(0, maxRequests - entry.count) };
}

async function supabaseFetch(path, { method = 'GET', body, headers = {}, useServiceRole = true, timeoutMs = 8000 } = {}) {
  const { supabaseUrl, anonKey, serviceKey } = getEnv();
  const apiKey = useServiceRole ? serviceKey : anonKey;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${supabaseUrl}${path}`, {
      method,
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        ...headers,
      },
      body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
    return { ok: res.ok, status: res.status, data: json };
  } finally {
    clearTimeout(timer);
  }
}

// Xác thực JWT & Kiểm tra phân quyền 3 cấp ở Server (Lớp 4)
async function requireAuth(req, res, allowedRoles = ['super_admin', 'content_editor', 'sales_crm']) {
  if (!isSupabaseConfigured()) {
    res.status(503).json({ error: 'Hệ thống Supabase chưa được cấu hình biến môi trường trên máy chủ.' });
    return null;
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.' });
    return null;
  }

  const { supabaseUrl, anonKey } = getEnv();
  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
  });

  if (!userRes.ok) {
    res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' });
    return null;
  }

  const user = await userRes.json();
  const roleRes = await supabaseFetch(
    `/rest/v1/user_roles?user_id=eq.${encodeURIComponent(user.id)}&select=user_id,email,full_name,role,is_active&limit=1`,
    { useServiceRole: true }
  );

  const profile = Array.isArray(roleRes.data) ? roleRes.data[0] : null;
  if (!profile || !profile.is_active) {
    res.status(403).json({ error: 'Tài khoản chưa được cấp quyền hoặc đã bị tạm khóa bởi Quản trị viên.' });
    return null;
  }

  if (!allowedRoles.includes(profile.role)) {
    res.status(403).json({ error: 'Bạn không có quyền thực hiện thao tác trên phân hệ này.' });
    return null;
  }

  return { id: user.id, email: profile.email || user.email, fullName: profile.full_name, role: profile.role };
}

// Ghi nhật ký kiểm toán hệ thống (Lớp 12) — TUYỆT ĐỐI KHÔNG LOG MẬT KHẨU / TOKEN
async function writeAuditLog(actor, action, resource, resourceId = '', metadata = {}, req = null) {
  if (!isSupabaseConfigured()) return;
  try {
    await supabaseFetch('/rest/v1/audit_logs', {
      method: 'POST',
      useServiceRole: true,
      body: {
        user_id: actor?.id || null,
        user_email: actor?.email || 'system',
        user_role: actor?.role || 'system',
        action,
        resource,
        resource_id: String(resourceId || ''),
        metadata,
        ip_address: req ? hashIp(getClientIp(req)) : '',
      },
    });
  } catch (err) {
    console.error('[audit_logs write error]', err.message);
  }
}

module.exports = {
  getEnv,
  isSupabaseConfigured,
  getClientIp,
  hashIp,
  sanitizeText,
  sanitizeMultiline,
  sanitizeSlug,
  parseBody,
  checkRateLimit,
  supabaseFetch,
  requireAuth,
  writeAuditLog,
};
