// Admin Image Upload API -> Supabase Storage bucket "vico-media" (Lớp 3, 4, 8, 9)
// Chỉ cho phép image/jpeg, image/png, image/webp <= 3MB; không lưu base64 vào Database
const {
  getEnv,
  getClientIp,
  hashIp,
  sanitizeText,
  parseBody,
  checkRateLimit,
  requireAuth,
  writeAuditLog,
} = require('../_lib/security');

const ALLOWED_MIME = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const MAX_BYTES = 3 * 1024 * 1024; // 3MB

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  const actor = await requireAuth(req, res, ['super_admin', 'content_editor']);
  if (!actor) return;

  const rl = await checkRateLimit(`upload:${actor.id}:${hashIp(getClientIp(req))}`, 15, 300);
  if (!rl.allowed) {
    return res.status(429).json({ error: 'Bạn tải ảnh quá nhanh. Vui lòng chờ vài phút rồi thử lại.' });
  }

  try {
    const body = parseBody(req);
    const mimeType = sanitizeText(body.mimeType, 40).toLowerCase();
    const folder = body.folder === 'news' ? 'news' : 'products';
    const base64Data = typeof body.base64 === 'string' ? body.base64.replace(/^data:image\/[a-z]+;base64,/, '') : '';

    if (!ALLOWED_MIME[mimeType]) {
      return res.status(400).json({ error: 'Chỉ chấp nhận định dạng ảnh JPG, PNG hoặc WebP.' });
    }
    if (!base64Data) {
      return res.status(400).json({ error: 'Dữ liệu tệp ảnh không hợp lệ.' });
    }

    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length > MAX_BYTES) {
      return res.status(400).json({ error: 'Dung lượng ảnh vượt quá giới hạn 3MB. Vui lòng nén ảnh trước khi tải lên.' });
    }

    const ext = ALLOWED_MIME[mimeType];
    const objectPath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { supabaseUrl, serviceKey } = getEnv();

    const upRes = await fetch(`${supabaseUrl}/storage/v1/object/vico-media/${objectPath}`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': mimeType,
        'x-upsert': 'false',
      },
      body: buffer,
    });

    if (!upRes.ok) {
      return res.status(500).json({ error: 'Không thể tải ảnh lên Supabase Storage. Hãy chắc chắn bucket vico-media đã được tạo.' });
    }

    const publicUrl = `${supabaseUrl}/storage/v1/object/public/vico-media/${objectPath}`;
    await writeAuditLog(actor, 'UPLOAD', 'storage:vico-media', objectPath, { size: buffer.length, mimeType }, req);

    return res.status(200).json({ ok: true, url: publicUrl, path: objectPath });
  } catch (err) {
    console.error('[api/admin/upload error]', err.message);
    return res.status(500).json({ error: 'Lỗi hệ thống khi xử lý tệp ảnh.' });
  }
};
