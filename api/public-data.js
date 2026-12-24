// Public Data API (Lớp 10 Caching + Lớp 13 Graceful Fallback)
// Endpoint: GET /api/public-data
const { getEnv, supabaseFetch } = require('./_lib/security');

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');

  const { supabaseUrl, anonKey } = getEnv();
  if (!supabaseUrl || !anonKey) {
    return res.status(200).json({ configured: false, products: [], news: [] });
  }

  try {
    const [prodRes, newsRes] = await Promise.all([
      supabaseFetch(
        '/rest/v1/products?is_published=eq.true&deleted_at=is.null&order=sort_order.asc,created_at.desc&limit=100',
        { useServiceRole: false }
      ),
      supabaseFetch(
        '/rest/v1/news_posts?status=eq.published&deleted_at=is.null&order=published_at.desc&limit=24',
        { useServiceRole: false }
      ),
    ]);

    if (!prodRes.ok || !newsRes.ok) {
      return res.status(200).json({ configured: false, products: [], news: [] });
    }

    return res.status(200).json({
      configured: true,
      products: Array.isArray(prodRes.data) ? prodRes.data : [],
      news: Array.isArray(newsRes.data) ? newsRes.data : [],
    });
  } catch (err) {
    console.error('[api/public-data error]', err.message);
    return res.status(200).json({ configured: false, products: [], news: [] });
  }
};
