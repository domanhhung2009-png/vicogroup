-- ============================================================================
-- VICO GROUP — FULL-STACK PRODUCTION DATABASE SCHEMA, RBAC, RLS & SEED
-- Chuẩn Web 13 Lớp: Lớp 3 (DB & Storage), Lớp 4 (Auth & RBAC), Lớp 8 (RLS)
-- Hướng dẫn chạy: Dán toàn bộ nội dung file này vào Supabase SQL Editor -> Run
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. BẢNG PHÂN QUYỀN NGƯỜI DÙNG (user_roles) — RBAC 3 CẤP
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'content_editor', 'sales_crm')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_roles_role_active ON public.user_roles (role, is_active);

-- ----------------------------------------------------------------------------
-- 2. BẢNG SẢN PHẨM (products) — NỘI ĐỊA & XUẤT KHẨU (SONG NGỮ VI / EN)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  market_type TEXT NOT NULL CHECK (market_type IN ('domestic', 'export')),
  category TEXT NOT NULL DEFAULT 'bot-giat',
  category_label_vi TEXT NOT NULL DEFAULT '',
  category_label_en TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT 'VICO',
  name_vi TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  badge_vi TEXT NOT NULL DEFAULT '',
  badge_en TEXT NOT NULL DEFAULT '',
  short_desc_vi TEXT NOT NULL DEFAULT '',
  short_desc_en TEXT NOT NULL DEFAULT '',
  safety_vi JSONB NOT NULL DEFAULT '[]'::jsonb,
  safety_en JSONB NOT NULL DEFAULT '[]'::jsonb,
  variants_vi TEXT NOT NULL DEFAULT '',
  variants_en TEXT NOT NULL DEFAULT '',
  usage_vi TEXT NOT NULL DEFAULT '',
  usage_en TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 100,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_public_filter
  ON public.products (market_type, is_published, deleted_at, sort_order);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products (category);

-- ----------------------------------------------------------------------------
-- 3. BẢNG TIN TỨC & SỰ KIỆN (news_posts) — SONG NGỮ VI / EN
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.news_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  category_vi TEXT NOT NULL DEFAULT 'Tin doanh nghiệp',
  category_en TEXT NOT NULL DEFAULT 'Corporate News',
  title_vi TEXT NOT NULL,
  title_en TEXT NOT NULL DEFAULT '',
  summary_vi TEXT NOT NULL DEFAULT '',
  summary_en TEXT NOT NULL DEFAULT '',
  content_vi TEXT NOT NULL DEFAULT '',
  content_en TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT NOT NULL DEFAULT './assets/factory/capacity-2.jpg',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_news_public_list
  ON public.news_posts (status, deleted_at, published_at DESC);

-- ----------------------------------------------------------------------------
-- 4. BẢNG ĐỐI TÁC KẾT NỐI HỢP TÁC (partner_leads) — SALES CRM BẢO MẬT
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.partner_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_code TEXT NOT NULL UNIQUE,
  purpose TEXT NOT NULL DEFAULT 'Hợp tác Sản xuất theo yêu cầu kỹ thuật',
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'discussing', 'closed', 'archived')),
  internal_note TEXT NOT NULL DEFAULT '',
  source_ip_hash TEXT NOT NULL DEFAULT '',
  assigned_to UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_partner_leads_status_date
  ON public.partner_leads (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_partner_leads_purpose ON public.partner_leads (purpose);

-- ----------------------------------------------------------------------------
-- 5. BẢNG NHẬT KÝ KIỂM TOÁN HỆ THỐNG (audit_logs)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  user_email TEXT NOT NULL DEFAULT 'system',
  user_role TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL CHECK (action IN ('LOGIN', 'CREATE', 'UPDATE', 'DELETE', 'EXPORT_CSV', 'UPLOAD', 'ROLE_CHANGE')),
  resource TEXT NOT NULL,
  resource_id TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs (action, resource);

-- ----------------------------------------------------------------------------
-- 6. TRIGGER TỰ ĐỘNG CẬP NHẬT updated_at
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_user_roles_updated ON public.user_roles;
CREATE TRIGGER trg_user_roles_updated BEFORE UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated ON public.products;
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_news_posts_updated ON public.news_posts;
CREATE TRIGGER trg_news_posts_updated BEFORE UPDATE ON public.news_posts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_partner_leads_updated ON public.partner_leads;
CREATE TRIGGER trg_partner_leads_updated BEFORE UPDATE ON public.partner_leads
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. HÀM KIỂM TRA VAI TRÒ AN TOÀN CHO RLS (SECURITY DEFINER)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.user_roles
  WHERE user_id = auth.uid() AND is_active = TRUE
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- 8. BẬT ROW LEVEL SECURITY (RLS) CHO TOÀN BỘ 5 BẢNG — BẮT BUỘC LỚP 8
-- ----------------------------------------------------------------------------
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Policy: user_roles
DROP POLICY IF EXISTS "user_roles_self_or_super_select" ON public.user_roles;
CREATE POLICY "user_roles_self_or_super_select" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.get_my_role() = 'super_admin');

DROP POLICY IF EXISTS "user_roles_super_write" ON public.user_roles;
CREATE POLICY "user_roles_super_write" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.get_my_role() = 'super_admin')
  WITH CHECK (public.get_my_role() = 'super_admin');

-- Policy: products
DROP POLICY IF EXISTS "products_public_read" ON public.products;
CREATE POLICY "products_public_read" ON public.products
  FOR SELECT TO anon, authenticated
  USING (
    (is_published = TRUE AND deleted_at IS NULL)
    OR public.get_my_role() IN ('super_admin', 'content_editor', 'sales_crm')
  );

DROP POLICY IF EXISTS "products_editor_write" ON public.products;
CREATE POLICY "products_editor_write" ON public.products
  FOR ALL TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'content_editor'))
  WITH CHECK (public.get_my_role() IN ('super_admin', 'content_editor'));

-- Policy: news_posts
DROP POLICY IF EXISTS "news_public_read" ON public.news_posts;
CREATE POLICY "news_public_read" ON public.news_posts
  FOR SELECT TO anon, authenticated
  USING (
    (status = 'published' AND deleted_at IS NULL)
    OR public.get_my_role() IN ('super_admin', 'content_editor', 'sales_crm')
  );

DROP POLICY IF EXISTS "news_editor_write" ON public.news_posts;
CREATE POLICY "news_editor_write" ON public.news_posts
  FOR ALL TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'content_editor'))
  WITH CHECK (public.get_my_role() IN ('super_admin', 'content_editor'));

-- Policy: partner_leads (CHẶN TUYỆT ĐỐI anon & content_editor!)
DROP POLICY IF EXISTS "leads_sales_super_select" ON public.partner_leads;
CREATE POLICY "leads_sales_super_select" ON public.partner_leads
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'sales_crm'));

DROP POLICY IF EXISTS "leads_sales_super_update" ON public.partner_leads;
CREATE POLICY "leads_sales_super_update" ON public.partner_leads
  FOR UPDATE TO authenticated
  USING (public.get_my_role() IN ('super_admin', 'sales_crm'))
  WITH CHECK (public.get_my_role() IN ('super_admin', 'sales_crm'));

DROP POLICY IF EXISTS "leads_super_delete" ON public.partner_leads;
CREATE POLICY "leads_super_delete" ON public.partner_leads
  FOR DELETE TO authenticated
  USING (public.get_my_role() = 'super_admin');

-- Policy: audit_logs (CHỈ super_admin được xem; mọi vai trò khác & anon bị chặn 100%)
DROP POLICY IF EXISTS "audit_super_select" ON public.audit_logs;
CREATE POLICY "audit_super_select" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.get_my_role() = 'super_admin');

-- ----------------------------------------------------------------------------
-- 9. SUPABASE STORAGE BUCKET (vico-media) — CHỈ CHO ẢNH <= 3MB
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'vico-media',
  'vico-media',
  TRUE,
  3145728,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = TRUE,
  file_size_limit = 3145728,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "vico_media_public_read" ON storage.objects;
CREATE POLICY "vico_media_public_read" ON storage.objects
  FOR SELECT TO public
  USING (bucket_id = 'vico-media');

DROP POLICY IF EXISTS "vico_media_editor_write" ON storage.objects;
CREATE POLICY "vico_media_editor_write" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'vico-media' AND public.get_my_role() IN ('super_admin', 'content_editor'));

DROP POLICY IF EXISTS "vico_media_editor_delete" ON storage.objects;
CREATE POLICY "vico_media_editor_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'vico-media' AND public.get_my_role() IN ('super_admin', 'content_editor'));

-- ----------------------------------------------------------------------------
-- 10. DỮ LIỆU SEED BAN ĐẦU (12 SẢN PHẨM NỘI ĐỊA + 8 XUẤT KHẨU + 3 TIN TỨC)
-- ----------------------------------------------------------------------------
INSERT INTO public.products (
  slug, market_type, category, category_label_vi, category_label_en, brand,
  name_vi, name_en, badge_vi, badge_en, short_desc_vi, short_desc_en,
  safety_vi, safety_en, variants_vi, variants_en, usage_vi, usage_en, image_url, sort_order
) VALUES
('vidan-robot-5sao','domestic','bot-giat','Bột giặt','Detergent Powder','Vì Dân','Bột giặt Vì Dân Robot 5 Sao Cao Cấp','Vi Dan Robot 5-Star Premium Detergent Powder','Thương hiệu Quốc gia','Vietnam National Brand','Đánh bật vết bẩn cứng đầu với sức mạnh làm sạch vượt trội, giữ vải trắng sáng và lưu hương dài lâu.','Removes tough stains with superior cleaning power, keeping fabrics bright white with long-lasting fragrance.','["Đạt danh hiệu Thương hiệu Quốc gia (Vietnam Value)","Sản xuất chuẩn ISO 9001 & ISO 14001","Không hại da tay, an toàn cho cả giặt tay & giặt máy"]'::jsonb,'["Awarded Vietnam National Brand (Vietnam Value)","Manufactured under ISO 9001 & ISO 14001 standards","Gentle on hands, safe for both hand and machine wash"]'::jsonb,'Gói 400g, 800g, 3kg, 4.5kg, 6kg','Packs: 400g, 800g, 3kg, 4.5kg, 6kg','Hòa tan 1 muỗng bột giặt trong nước trước khi ngâm quần áo để đạt hiệu quả làm sạch tối ưu.','Dissolve 1 scoop in water before soaking clothes for optimal stain removal.','./assets/products/vidan-robot-5sao.jpg',1),
('vidan-fresh','domestic','bot-giat','Bột giặt','Detergent Powder','Vì Dân','Bột giặt Vì Dân Fresh 3 in 1 Active','Vi Dan Fresh 3-in-1 Active Detergent Powder','Khử mùi 24h','24h Odor Control','Sạch cực nhanh, khử mùi hôi ẩm mốc suốt 24h, lưu lại hương hoa thơm mát dễ chịu.','Fast-acting clean that eliminates musty odors for 24 hours with a fresh floral scent.','["Hòa tan nhanh không để lại cặn trắng","Dịu nhẹ với da tay và sợi vải","Kiểm nghiệm nghiêm ngặt tại phòng Lab VICO"]'::jsonb,'["Dissolves rapidly with zero white residue","Gentle on skin and delicate fabrics","Strictly tested at VICO’s international-standard Lab"]'::jsonb,'Túi 800g, 3kg, 5.5kg','Bags: 800g, 3kg, 5.5kg','Phù hợp giặt hằng ngày cho quần áo gia đình, đặc biệt hiệu quả trong mùa mưa ẩm.','Ideal for daily family laundry, especially effective during humid rainy seasons.','./assets/products/vidan-fresh.png',2),
('vf-excellent','domestic','bot-giat','Bột giặt','Detergent Powder','VF','Bột giặt VF Excellent Cao Cấp','VF Excellent Premium Detergent Powder','Phân khúc cao cấp','Premium Segment','Dòng bột giặt cao cấp mang lại hiệu quả giặt sạch vượt trội, bảo vệ màu sắc quần áo như mới.','Premium powder formula delivering superior cleaning while keeping garment colors vibrant.','["Công thức ít bám cặn, bảo vệ lồng giặt","Hương thơm tinh tế bền lâu","Đạt chuẩn kiểm định xuất khẩu"]'::jsonb,'["Low-residue formula protects washing drums","Refined, long-lasting fragrance","Meets strict export quality standards"]'::jsonb,'Túi 800g, 3kg, 6kg','Bags: 800g, 3kg, 6kg','Phân loại quần áo trắng và quần áo màu trước khi giặt.','Separate white and colored garments before washing.','./assets/products/vf-excellent.jpg',3),
('vico-automatic','domestic','bot-giat','Bột giặt','Detergent Powder','VICO','Bột giặt Thế Hệ Mới VICO Automatic','VICO Automatic New-Gen Detergent Powder','Chuyên dụng máy giặt','For Washing Machines','Thiết kế riêng cho máy giặt cửa trên & cửa trước với công thức kiểm soát bọt thông minh.','Engineered for top-load and front-load machines with smart foam-control technology.','["Kiểm soát bọt tối ưu, bảo vệ tuổi thọ máy giặt","Sạch sâu vết bẩn cổ áo, tay áo","Thân thiện môi trường"]'::jsonb,'["Optimal foam control protects washing machine lifespan","Deep cleans collar and cuff stains","Environmentally friendly formula"]'::jsonb,'Túi 2kg, 4kg','Bags: 2kg, 4kg','Cho trực tiếp vào khay bột giặt của máy theo định lượng hướng dẫn.','Pour directly into the washing machine detergent dispenser.','./assets/products/vico-automatic.png',4),
('bg-max100','domestic','bot-giat','Bột giặt','Detergent Powder','Max100','Bột giặt Max100 Thế Hệ Mới','Max100 Next-Gen Detergent Powder','Dòng sản phẩm mới','New Launch','Giải pháp giặt sạch tiết kiệm tối ưu cho gia đình hiện đại trong chuỗi sản phẩm Max100 mới ra mắt.','Cost-effective cleaning solution for modern households in the newly launched Max100 range.','["Công nghệ làm sạch tiên tiến","Giá thành hợp lý, hiệu quả cao","Sản xuất tại nhà máy chuẩn ISO"]'::jsonb,'["Advanced stain-lifting technology","Great value with high cleaning efficiency","Produced in ISO-certified facilities"]'::jsonb,'Túi 2kg, 4kg, 6kg','Bags: 2kg, 4kg, 6kg','Dùng cho giặt tay và giặt máy.','Suitable for both hand and machine washing.','./assets/products/bg-max100.jpg',5),
('vico-5s-liquid','domestic','nuoc-giat','Nước giặt xả','Liquid Detergent','VICO 5S','Nước giặt xả đậm đặc VICO 5S','VICO 5S Concentrated 2-in-1 Liquid Detergent','Đậm đặc 2 trong 1','Concentrated 2-in-1','Công thức giặt xả 2 trong 1 đậm đặc, sạch sâu không để lại cặn, giữ màu quần áo bền đẹp.','Concentrated 2-in-1 wash & soften formula that cleans deeply with zero residue and preserves color.','["Không gây đóng cặn máy giặt cửa trước & cửa trên","Độ pH cân bằng bảo vệ sợi vải","Hương nước hoa sang trọng bền mùi cả ngày"]'::jsonb,'["Zero residue for front-load & top-load machines","Balanced pH protects fabric fibers","Luxury perfume fragrance lasts all day"]'::jsonb,'Can 3.6kg, Túi 2kg, Túi 3.2kg','Bottle 3.6kg, Refill Pouches 2kg & 3.2kg','Đổ 1 nắp (60ml) cho 15–20 chiếc quần áo; chấm trực tiếp lên vết bẩn cứng đầu trước khi giặt.','Use 1 cap (60ml) for 15–20 garments; apply directly on tough stains before washing.','./assets/products/vico-5s-liquid.jpg',6),
('vf-baby','domestic','nuoc-giat','Nước giặt xả','Liquid Detergent','VF','Nước giặt xả VF BABY Dịu Nhẹ','VF BABY Gentle Liquid Detergent & Softener','An toàn da nhạy cảm','Sensitive Skin Safe','Công thức chuyên biệt dành cho quần áo trẻ sơ sinh và làn da nhạy cảm.','Specially formulated for newborn clothes and sensitive skin.','["Thành phần dịu nhẹ, không gây kích ứng da bé","Dễ xả sạch bọt, tiết kiệm nước","Hương phấn dịu êm"]'::jsonb,'["Mild ingredients, non-irritating to baby skin","Easy-rinse formula saves water","Soft, soothing baby-powder scent"]'::jsonb,'Chai 2L, Can 3.6L','Bottle 2L, Jerrycan 3.6L','Phù hợp giặt tay và giặt máy cho đồ em bé.','Suitable for hand and machine wash.','./assets/products/vf-baby.jpg',7),
('flora-liquid','domestic','nuoc-giat','Nước giặt xả','Liquid Detergent','Flora','Nước giặt xả Flora Hương Hoa','Flora Floral Scent Liquid Detergent & Softener','Lưu hương dài lâu','Long-Lasting Scent','Kết hợp sức mạnh làm sạch và tinh dầu hương hoa thiên nhiên mềm mại cho từng sợi vải.','Combines deep cleaning power with natural floral essential oils for soft, fragrant fabrics.','["Làm mềm vải tự nhiên, dễ là ủi","An toàn cho da tay","Kiểm định chuẩn ISO 9001"]'::jsonb,'["Naturally softens fabrics for easy ironing","Gentle on hands","ISO 9001 quality certified"]'::jsonb,'Can 3.6kg','Bottle 3.6kg','Dùng cho cả giặt máy và giặt tay.','Suitable for both machine and hand wash.','./assets/products/flora-liquid.jpg',8),
('ultra-matic','domestic','nuoc-giat','Nước giặt xả','Liquid Detergent','Ultra Matic','Nước giặt xả Ultra Matic','Ultra Matic Liquid Detergent & Softener','Chuẩn máy giặt','Machine Optimized','Sức mạnh hòa tan tức thì giúp len lỏi sâu vào từng thớ vải, đánh bay vết bẩn dầu mỡ.','Instant-dissolving liquid penetrates deep into fibers to lift away grease and dirt.','["Công thức ít bọt bảo vệ máy giặt","Giữ màu bền đẹp sau nhiều lần giặt","Sản xuất dây chuyền tự động khép kín"]'::jsonb,'["Low-suds formula protects washing machines","Preserves colors wash after wash","Manufactured on automated closed-loop lines"]'::jsonb,'Can 3.6kg','Bottle 3.6kg','Đổ trực tiếp vào ngăn chứa nước giặt của máy.','Pour directly into the machine’s liquid detergent compartment.','./assets/products/ultra-matic.jpg',9),
('nrc-vico-chanh','domestic','rua-chen','Nước rửa chén','Dishwashing Liquid','VICO','Nước rửa chén VICO Tinh Chất Chanh Thiên Nhiên','VICO Natural Lemon Extract Dishwashing Liquid','Phân hủy sinh học','Biodegradable','Đánh bay dầu mỡ nhanh chóng, khử sạch mùi tanh hải sản, thân thiện với môi trường.','Cuts through grease rapidly, eliminates fishy odors, and features an eco-friendly formula.','["Công thức phân hủy sinh học thân thiện môi trường","Chiết xuất chanh thiên nhiên dịu nhẹ da tay","Sạch bóng không nhờn rít ngay cả trên đồ nhựa"]'::jsonb,'["Biodegradable, eco-friendly surfactants","Natural lemon extract gentle on hands","Squeaky-clean finish even on plasticware"]'::jsonb,'Chai 400g, Chai 750g, Can 3.6kg tiết kiệm','Bottles 400g, 750g, Value 3.6kg','Pha loãng vài giọt vào bát nước hoặc đổ trực tiếp lên miếng rửa chén.','Dilute a few drops in water or apply directly onto a wet sponge.','./assets/products/nrc-vico-chanh.png',10),
('nrc-vf-gung-que','domestic','rua-chen','Nước rửa chén','Dishwashing Liquid','VF','Nước rửa chén VF Siêu Sạch Gừng Quế','VF Super Clean Ginger & Cinnamon Dishwashing Liquid','Khử mùi tự nhiên','Natural Deodorizer','Kết hợp tinh chất gừng và quế tự nhiên giúp khử mùi tanh hiệu quả và bảo vệ da tay.','Blends natural ginger and cinnamon extracts to neutralize odors while caring for your skin.','["Tinh chất thiên nhiên an toàn cho bát đĩa gia đình","Đậm đặc gấp 5 lần, đánh bay dầu mỡ tức thì","Sản xuất trên dây chuyền ISO 14001"]'::jsonb,'["Natural extracts safe for family tableware","5x concentrated power lifts grease instantly","Produced on ISO 14001 green lines"]'::jsonb,'Chai 750g, Can 3.6kg','Bottle 750g, Jerrycan 3.6kg','Rửa sạch chén đĩa và tráng lại bằng nước sạch.','Wash tableware thoroughly and rinse with clean water.','./assets/products/nrc-vf-gung-que.png',11),
('nrc-vico-5sach','domestic','rua-chen','Nước rửa chén','Dishwashing Liquid','VICO 5S','Nước rửa chén VICO 5 Sạch','VICO 5-Clean Dishwashing Liquid','5 tác động sạch sâu','5-Action Clean','Công thức 5 Sạch giúp sạch bóng dầu mỡ, sạch mùi tanh, sạch nhanh bọt, dịu da tay và tiết kiệm.','5-Clean action: grease-free shine, odor removal, fast rinse, hand care, and high economy.','["Không lưu mùi hóa chất sau khi tráng","Phù hợp cho cả gia đình và nhà hàng (Horeca)","Kiểm định an toàn phòng Lab VICO"]'::jsonb,'["Zero chemical after-scent after rinsing","Suitable for households and Horeca kitchens","Safety-verified by VICO Quality Lab"]'::jsonb,'Chai 750g, Can 3.6kg','Bottle 750g, Jerrycan 3.6kg','Pha loãng theo tỷ lệ hướng dẫn trên nhãn chai.','Dilute as directed on the bottle label.','./assets/products/nrc-vico-5sach.jpg',12),
('export-bg-107','export','bot-giat','Sản phẩm Xuất khẩu','Export Product','VICO Export','Bột giặt Xuất khẩu 107','107 Export Detergent Powder','Xuất khẩu Quốc tế','International Export','Sản phẩm bột giặt xuất khẩu đạt chuẩn kiểm định quốc tế tại nhà máy VICO.','Export detergent powder meeting international quality specifications.','[]'::jsonb,'[]'::jsonb,'350g - 5kg','350g - 5kg','','','./assets/oem/bg-107.png',21),
('export-bg-cambodia','export','bot-giat','Thị trường Campuchia','Cambodia Market','VICO Export','Bột giặt Xuất khẩu Campuchia','Cambodia Export Detergent','Thị trường Campuchia','Cambodia Market','Sản phẩm xuất khẩu chuyên biệt đáp ứng thị hiếu thị trường Campuchia.','Export detergent formulated for the Cambodia market.','[]'::jsonb,'[]'::jsonb,'350g - 5kg','350g - 5kg','','','./assets/oem/bg-cambodia.png',22),
('export-fami','export','bot-giat','Xuất khẩu Quốc tế','International Export','Fami','Bột giặt Fami','Fami Detergent Powder','Xuất khẩu Quốc tế','International Export','Sản phẩm bột giặt xuất khẩu sản xuất trên dây chuyền hiện đại của VICO.','Export detergent manufactured on VICO automated production lines.','[]'::jsonb,'[]'::jsonb,'Đa quy cách','Multi-pack','','','./assets/oem/fami.png',23),
('export-fami-plus','export','bot-giat','Xuất khẩu Quốc tế','International Export','Fami Plus','Bột giặt Fami Plus','Fami Plus Detergent','Xuất khẩu Quốc tế','International Export','Phiên bản tăng cường sức mạnh làm sạch xuất khẩu cho đối tác quốc tế.','Enhanced cleaning export variant for international partners.','[]'::jsonb,'[]'::jsonb,'Đa quy cách','Multi-pack','','','./assets/oem/fami-plus.png',24),
('export-mio','export','bot-giat','Xuất khẩu Quốc tế','International Export','Mio','Bột giặt Mio','Mio Detergent Powder','Xuất khẩu Quốc tế','International Export','Dòng bột giặt xuất khẩu đáp ứng tiêu chuẩn chất lượng khắt khe.','Export detergent powder meeting stringent quality standards.','[]'::jsonb,'[]'::jsonb,'Đa quy cách','Multi-pack','','','./assets/oem/mio.png',25),
('export-mio-plus','export','bot-giat','Xuất khẩu Quốc tế','International Export','Mio Plus','Bột giặt Mio Plus','Mio Plus Detergent','Xuất khẩu Quốc tế','International Export','Phiên bản Mio Plus xuất khẩu với khả năng hòa tan nhanh và lưu hương dài lâu.','Mio Plus export line featuring fast dissolution and long-lasting scent.','[]'::jsonb,'[]'::jsonb,'Đa quy cách','Multi-pack','','','./assets/oem/mio-plus.png',26),
('export-white-pink','export','bot-giat','Sản phẩm Xuất khẩu','Export Product','White Pink','Bột giặt White Pink','White Pink Detergent','Xuất khẩu Quốc tế','International Export','Bột giặt hương hoa xuất khẩu sản xuất và đóng gói trực tiếp tại nhà máy VICO.','Floral-scent export detergent manufactured and packed at VICO plants.','[]'::jsonb,'[]'::jsonb,'Đa quy cách','Multi-pack','','','./assets/oem/white-pink.png',27),
('export-white-red','export','bot-giat','Sản phẩm Xuất khẩu','Export Product','White Red','Bột giặt White Red','White Red Detergent','Xuất khẩu Quốc tế','International Export','Bột giặt xuất khẩu dòng White Red chất lượng ổn định chuẩn ISO 9001.','White Red export detergent certified under ISO 9001 quality control.','[]'::jsonb,'[]'::jsonb,'Đa quy cách','Multi-pack','','','./assets/oem/white-red.png',28)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.news_posts (
  slug, category_vi, category_en, title_vi, title_en, summary_vi, summary_en, content_vi, content_en, cover_image_url, status, published_at
) VALUES
(
  'bot-giat-vi-dan-thuong-hieu-quoc-gia',
  'Danh hiệu & Thương hiệu',
  'Awards & Brand',
  'Bột giặt Vì Dân tự hào giữ vững danh hiệu Thương hiệu Quốc gia Việt Nam',
  'Vi Dan Detergent Powder Proudly Retains Vietnam National Brand Title',
  'Khẳng định chất lượng sản xuất hơn 30 năm của Công ty TNHH VICO và niềm tin bền bỉ của triệu gia đình Việt trên 63 tỉnh thành.',
  'Affirming VICO Co., Ltd’s 30+ years of manufacturing excellence and the enduring trust of millions of households across all 63 provinces.',
  'Với hệ thống 05 nhà máy hiện đại đạt chuẩn ISO 9001:2015, ISO 14001:2015 và GMP ASEAN, dòng sản phẩm Bột giặt Vì Dân của VICO tiếp tục được vinh danh Thương hiệu Quốc gia (Vietnam Value). Đây là minh chứng rõ nét cho năng lực nghiên cứu công thức, kiểm soát chất lượng nghiêm ngặt và cam kết mang đến sản phẩm an toàn, hiệu quả cho người tiêu dùng.',
  'Backed by 05 modern plants certified under ISO 9001:2015, ISO 14001:2015, and GMP ASEAN, VICO’s flagship Vi Dan Detergent Powder continues to be honored as a Vietnam National Brand (Vietnam Value), reflecting our rigorous R&D and unwavering commitment to family safety.',
  './assets/slides/vidan-thqg.jpg',
  'published',
  NOW() - INTERVAL '5 days'
),
(
  'vico-ra-mat-chuoi-san-pham-max100',
  'Sản phẩm mới',
  'Product Launch',
  'VICO ra mắt chuỗi sản phẩm Max100 — Đa dạng hóa hệ sinh thái chăm sóc gia đình',
  'VICO Launches Max100 Range — Expanding Its Comprehensive Home Care Ecosystem',
  'Bộ sản phẩm Bột giặt, Nước giặt xả và Nước rửa chén Max100 được phát triển tại phòng Lab R&D VICO nhằm đáp ứng nhu cầu tiêu dùng hiện đại.',
  'The new Max100 detergent powder, liquid laundry, and dishwashing range is engineered at VICO’s R&D Lab for modern households.',
  'Tiếp nối thành công của các thương hiệu Vì Dân, VICO 5S, VF và Flora, VICO chính thức giới thiệu chuỗi sản phẩm Max100 trên dây chuyền tự động hóa khép kín. Sản phẩm kết hợp hiệu quả làm sạch vượt trội với giá trị kinh tế tối ưu, nhanh chóng phủ sóng rộng rãi trên hệ thống phân phối toàn quốc.',
  'Building on the success of Vi Dan, VICO 5S, VF, and Flora, VICO unveils the Max100 line manufactured on automated closed-loop lines, pairing high stain-lifting performance with strong household value across our nationwide network.',
  './assets/slides/vico-5s.jpg',
  'published',
  NOW() - INTERVAL '14 days'
),
(
  'chuan-muc-smeta-va-phuc-loi-nguoi-lao-dong',
  'Phát triển bền vững',
  'Sustainability & EHS',
  'VICO duy trì chuẩn mực SMETA & tổ chức Bữa cơm Công đoàn chăm lo đời sống người lao động',
  'VICO Upholds SMETA Ethical Standards & Union Meal Welfare Program for Employees',
  'Thực thi nhất quán tiêu chuẩn đạo đức kinh doanh SMETA từ năm 2014, xây dựng môi trường làm việc an toàn EHS và phúc lợi nhân văn tại 05 nhà máy.',
  'Consistently upholding SMETA ethical trade standards since 2014 alongside EHS workplace safety and employee welfare across all 05 plants.',
  'Bên cạnh năng lực sản xuất trên 300.000 tấn/năm, VICO đặc biệt chú trọng yếu tố con người và trách nhiệm xã hội. Toàn bộ hệ thống nhà máy tuân thủ đầy đủ chế độ tiền lương, bảo hiểm, an toàn lao động EHS, cam kết không lao động trẻ em và không lao động cưỡng bức, đồng thời thường xuyên tổ chức các chương trình phúc lợi gắn kết nội bộ.',
  'Alongside our 300,000+ tons/year industrial scale, VICO places people and ethical governance at the core. All plants uphold fair wages, social insurance, EHS safety, zero child or forced labor, and regular welfare initiatives for staff.',
  './assets/factory/plant-3.jpg',
  'published',
  NOW() - INTERVAL '25 days'
)
ON CONFLICT (slug) DO NOTHING;
