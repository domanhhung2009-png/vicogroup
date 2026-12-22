// VICO Group Webapp — Full Synchronized Bilingual Engine (VI / EN) + Real Assets + Mini CRM
(function () {
  const DATA = window.VICO_DATA;
  const STORAGE_KEY_LEADS = 'vico_crm_leads_v1';
  const STORAGE_KEY_RATE = 'vico_rate_limit_v1';
  const STORAGE_KEY_LANG = 'vico_lang_v1';
  const ADMIN_PIN = '2026';

  let currentLang = localStorage.getItem(STORAGE_KEY_LANG) === 'en' ? 'en' : 'vi';
  let currentCategory = 'all';
  let currentSearch = '';
  let currentSlideIdx = 0;
  let slideTimer = null;
  let mapInstance = null;
  let tileLayer = null;
  let currentMapStyle = 'm';
  let mapMarkers = [];

  // ----- 1. TRIỆT TIÊU WATERMARK NETLIFY -----
  function purgeWatermarks() {
    ['[data-netlify-badge]', 'iframe[src*="netlify"]', '#netlify-drawer'].forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => el.remove());
    });
  }
  new MutationObserver(purgeWatermarks).observe(document.documentElement, { childList: true, subtree: true });

  // ----- 2. TIỆN ÍCH AN TOÀN -----
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function checkRateLimit() {
    try {
      const now = Date.now();
      const logs = JSON.parse(localStorage.getItem(STORAGE_KEY_RATE) || '[]').filter((t) => now - t < 60000);
      if (logs.length >= 4) return false;
      logs.push(now);
      localStorage.setItem(STORAGE_KEY_RATE, JSON.stringify(logs));
      return true;
    } catch {
      return true;
    }
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    const bg = type === 'error' ? 'bg-red-600' : type === 'info' ? 'bg-slate-800' : 'bg-emerald-600';
    toast.className = `${bg} text-white px-5 py-3.5 rounded-xl shadow-xl text-sm font-medium flex items-center gap-2.5 transition-all duration-300`;
    toast.innerHTML = `<span>${type === 'error' ? '⚠️' : '✅'}</span><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, 3800);
  }

  // ----- 3. TỪ ĐIỂN SONG NGỮ ĐỒNG BỘ 100% (VI / EN) -----
  const I18N = {
    vi: {
      pageTitle: 'VICO Group — Sản Xuất & Gia Công OEM/ODM Chất Tẩy Rửa Hàng Đầu Việt Nam',
      headerSub: 'Công ty TNHH VICO • 300.000 tấn/năm',
      navHome: 'Trang chủ',
      navOem: 'Gia công OEM/ODM',
      navNpp: 'Nhà phân phối',
      navProducts: 'Sản phẩm',
      navFactories: '5 Nhà máy',
      ctaQuote: 'Báo giá OEM',
      heroBadge: 'THÀNH LẬP TỪ 1994 • HƠN 30 NĂM TIÊN PHONG NGÀNH CHẤT TẨY RỬA VIỆT NAM',
      heroTitle: 'Đối Tác Sản Xuất & Gia Công Chất Tẩy Rửa Hàng Đầu Việt Nam',
      heroSub: 'Sở hữu hệ thống 05 nhà máy hiện đại tại Hải Phòng & Bình Dương với tổng công suất trên 300.000 tấn/năm. Đạt chuẩn ISO 9001 & ISO 14001, đồng hành cùng P&G, Kao, Metro, Toyota Tsusho, Wilmar và triệu gia đình Việt.',
      heroCta1: 'Yêu cầu báo giá OEM/ODM',
      heroCta2: 'Đăng ký làm Nhà phân phối',
      stat1: 'Tấn/năm tổng công suất',
      stat2Val: '05 Nhà máy',
      stat2: 'Hải Phòng & Bình Dương',
      stat3Val: '30+ Năm',
      stat3: 'Từ 1994 • ISO 9001 & 14001',
      stat4Val: '10+ Quốc gia',
      stat4: 'Nhật, Úc, Singapore, Đài Loan...',
      route1Tag: 'Mục tiêu 01 • B2B',
      route1Title: 'Đặt Gia Công OEM / ODM',
      route1Desc: 'Sản xuất nhãn hàng riêng, xuất khẩu quốc tế, chủ động nguyên liệu LAS.',
      route2Tag: 'Mục tiêu 02 • B2B',
      route2Title: 'Hợp Tác Nhà Phân Phối',
      route2Desc: 'Nguồn hàng thiết yếu quay vòng nhanh, chiết khấu trực tiếp từ nhà máy.',
      route3Tag: 'Mục tiêu 03 • B2C',
      route3Title: 'Sản Phẩm & Người Tiêu Dùng',
      route3Desc: 'Vì Dân, VICO 5S, VF, Flora, Max100 — kiểm nghiệm Lab quốc tế, an toàn cho gia đình.',
      partnersTag: 'Bảo chứng năng lực sản xuất quốc tế',
      partnersTitle: 'Đối tác chiến lược của các tập đoàn hàng đầu thế giới',
      oemTag: 'MỤC TIÊU 01 • DỊCH VỤ GIA CÔNG OEM / ODM',
      oemTitle: 'Gia Công Trọn Gói OEM / ODM — Từ Công Thức Đến Thành Phẩm Xuất Khẩu',
      oemDesc: 'VICO sở hữu chuỗi sản xuất khép kín hiếm có tại Việt Nam: tự chủ sản xuất nguyên liệu gốc LAS (28.000 tấn/năm), hệ thống phòng Lab R&D hiện đại và chứng nhận ISO 9001, ISO 14001, TISI. Cam kết bảo mật công thức (NDA) 100% cho đối tác.',
      oemProcessTitle: 'Quy trình hợp tác OEM / ODM 5 bước minh bạch',
      step1Lbl: 'Bước 1', step1Txt: 'Tiếp nhận yêu cầu & ký bảo mật NDA',
      step2Lbl: 'Bước 2', step2Txt: 'Phòng Lab R&D phát triển mẫu thử',
      step3Lbl: 'Bước 3', step3Txt: 'Duyệt mẫu, chốt MOQ & Báo giá',
      step4Lbl: 'Bước 4', step4Txt: 'Sản xuất quy mô lớn & Kiểm định ISO',
      step5Lbl: 'Bước 5', step5Txt: 'Đóng gói, hỗ trợ thủ tục & Giao hàng',
      oemFormBadge: 'Phản hồi trong 24h',
      oemFormTitle: 'Yêu Cầu Tư Vấn & Báo Giá OEM/ODM',
      oemFormSub: 'Điền thông tin để nhận hồ sơ năng lực nhà máy (Profile) và báo giá theo sản lượng.',
      fNameLbl: 'Họ và tên người liên hệ *',
      fNamePh: 'VD: Nguyễn Văn A',
      fPhoneLbl: 'Số điện thoại / Zalo *',
      fPhonePh: '09xx xxx xxx',
      fCompLbl: 'Tên công ty / Thương hiệu',
      fCompPh: 'Tên doanh nghiệp',
      oemScopeLbl: 'Dòng sản phẩm muốn gia công *',
      oemOpt1: 'Bột giặt OEM (Nội địa / Xuất khẩu)',
      oemOpt2: 'Nước giặt / Nước xả vải OEM',
      oemOpt3: 'Nước rửa chén / Chăm sóc nhà cửa OEM',
      oemOpt4: 'Hóa mỹ phẩm (Dầu gội, Sữa tắm) OEM',
      oemOpt5: 'Nguyên liệu chất hoạt động bề mặt LAS',
      oemNoteLbl: 'Sản lượng dự kiến / Thị trường tiêu thụ',
      oemNotePh: 'VD: 50 tấn/tháng, xuất khẩu thị trường Nhật Bản hoặc phân phối chuỗi siêu thị...',
      oemSubmitBtn: 'Gửi Yêu Cầu Báo Giá OEM Ngay',
      realPlantsTag: 'Ảnh thực tế hệ thống 05 nhà máy',
      clickToZoom: 'Bấm ảnh để phóng to',
      certTag: 'Chứng chỉ kiểm định & Uy tín quốc tế',
      oemShowcaseTag: 'HÀNG HÓA THỰC TẾ ĐÃ SẢN XUẤT CHO KHÁCH HÀNG',
      oemShowcaseTitle: 'Dự Án Gia Công OEM & Xuất Khẩu Tiêu Biểu',
      oemShowcaseDesc: 'Hình ảnh thực tế các dòng sản phẩm xuất khẩu và nhãn hàng riêng do hệ thống nhà máy VICO trực tiếp sản xuất & đóng gói.',
      nppTag: 'MỤC TIÊU 02 • MỞ RỘNG MẠNG LƯỚI PHÂN PHỐI',
      nppTitle: 'Hợp Tác Phân Phối Cùng VICO — Nguồn Hàng Thiết Yếu, Lợi Nhuận Bền Vững',
      nppDesc: 'Với 02 trung tâm sản xuất lớn tại Hải Phòng (Miền Bắc) và KCN VSIP II-A Bình Dương (Miền Nam), VICO đảm bảo nguồn cung ổn định, tối ưu cước vận chuyển và chính sách chiết khấu trực tiếp từ nhà máy cho Nhà phân phối toàn quốc.',
      nppB1Title: 'Tốc độ quay vòng vốn nhanh',
      nppB1Desc: 'Hàng tiêu dùng thiết yếu mua lặp lại hàng tháng; thương hiệu Vì Dân đã quen thuộc với người tiêu dùng Việt.',
      nppB2Title: 'Giá gốc trực tiếp 2 miền',
      nppB2Desc: 'Cung ứng trực tiếp từ nhà máy Hải Phòng & Bình Dương, rút ngắn thời gian giao hàng và tăng biên lợi nhuận.',
      nppB3Title: 'Bảo vệ vùng thị trường',
      nppB3Desc: 'Chính sách phân vùng minh bạch giúp Nhà phân phối yên tâm đầu tư mở rộng đại lý và tạp hóa khu vực.',
      nppB4Title: 'Hỗ trợ POSM & Khuyến mãi',
      nppB4Desc: 'Cung cấp vật phẩm trưng bày, chương trình thúc đẩy bán hàng định kỳ và đồng hành từ đội ngũ Sale khu vực.',
      nppZoneTitle: 'Khu vực ưu tiên tuyển mới Nhà phân phối',
      nppZone1: 'Miền Bắc (Trung du & Miền núi)',
      nppZone2: 'Miền Trung & Tây Nguyên',
      nppZone3: 'Đông Nam Bộ & Miền Tây',
      nppZone4: 'Kênh Horeca / Chuỗi Siêu thị Mini',
      nppFormBadge: 'Nhận bảng giá sỉ & Chính sách NPP',
      nppFormTitle: 'Đăng Ký Hợp Tác Nhà Phân Phối',
      nppFormSub: 'Để lại thông tin khu vực, Giám sát kinh doanh VICO sẽ liên hệ gửi chính sách chiết khấu.',
      nppNameLbl: 'Họ và tên chủ NPP / Đại lý *',
      nppNamePh: 'VD: Trần Thị B',
      nppCityLbl: 'Tỉnh / Thành phố *',
      nppCityPh: 'VD: Nghệ An, Cần Thơ...',
      nppChannelLbl: 'Kênh phân phối hiện có',
      nppOpt1: 'Nhà phân phối tuyến Tỉnh / Huyện (Kênh GT)',
      nppOpt2: 'Đại lý sỉ / Cửa hàng tạp hóa lớn',
      nppOpt3: 'Chuỗi Siêu thị Mini / Cửa hàng tiện lợi (MT)',
      nppOpt4: 'Kênh Horeca (Khách sạn, Nhà hàng, Giặt là)',
      nppOpt5: 'Kinh doanh Thương mại điện tử (Shopee/TikTok)',
      nppNoteLbl: 'Ghi chú thêm (nếu có)',
      nppNotePh: 'Số lượng điểm bán đang phủ, kho bãi...',
      nppSubmitBtn: 'Nhận Chính Sách & Bảng Giá NPP',
      prodTag: 'MỤC TIÊU 03 • NIỀM TIN NGƯỜI TIÊU DÙNG',
      prodTitle: 'An Toàn Cho Gia Đình — Sạch Sâu Chuẩn Quốc Tế',
      prodDesc: 'Mỗi sản phẩm VICO đều được kiểm nghiệm nghiêm ngặt tại phòng Lab đạt chuẩn ISO 9001 & ISO 14001, ưu tiên chiết xuất thiên nhiên thân thiện môi trường.',
      prodSearchPh: 'Tìm Vì Dân, VICO 5S, VF Baby, Chanh...',
      catAll: 'Tất cả sản phẩm (12)',
      catPowder: 'Bột giặt',
      catLiquid: 'Nước giặt xả',
      catDish: 'Nước rửa chén',
      emptyTitle: 'Không tìm thấy sản phẩm phù hợp',
      emptyDesc: 'Vui lòng thử từ khóa khác hoặc xem lại toàn bộ danh mục sản phẩm chính hãng VICO.',
      emptyReset: 'Xem tất cả sản phẩm',
      familyTag: 'ĐỒNG HÀNH CÙNG TRIỆU GIA ĐÌNH VIỆT',
      familyTitle: 'An Toàn Da Tay — Thân Thiện Môi Trường',
      familyDesc: 'Các dòng nước rửa chén và nước giặt thế hệ mới của VICO ưu tiên tinh chất thiên nhiên (Chanh, Gừng Quế) có khả năng phân hủy sinh học, giúp công việc nội trợ trở nên nhẹ nhàng và an tâm tuyệt đối.',
      awardTag: 'BẢO CHỨNG CHẤT LƯỢNG TỪ NHÀ NƯỚC & NGƯỜI TIÊU DÙNG',
      awardTitle: 'Thương Hiệu Quốc Gia, Huân Chương Lao Động & Hàng Việt Nam Chất Lượng Cao',
      mapTag: 'HẠ TẦNG SẢN XUẤT THỰC TẾ',
      mapTitle: 'Bản Đồ Hệ Thống 05 Nhà Máy VICO Toàn Quốc',
      mapDesc: 'Nhấp vào từng nhà máy để xem vị trí và mở chỉ đường trực tiếp qua Google Maps.',
      mapBtnNorth: 'Cụm 4 Nhà máy Hải Phòng',
      mapBtnSouth: 'Nhà máy VICO South (Bình Dương)',
      mapBtnSat: 'Chế độ Vệ tinh',
      mapBtnRoad: 'Chế độ Đường phố',
      sovereignty: '★ Quần đảo Hoàng Sa và Trường Sa là của Việt Nam',
      footerCompany: 'CÔNG TY TNHH VICO',
      footerAbout: 'Hơn 30 năm tiên phong sản xuất chất tẩy rửa, hóa mỹ phẩm và gia công OEM/ODM đạt chuẩn ISO 9001 & ISO 14001 tại Việt Nam.',
      footerContactTitle: 'Trụ sở & Liên hệ chính thức',
      footerAddr: '📍 Số 275, đường 208, Phường An Hải, TP. Hải Phòng',
      footerHotlineLbl: '📞 Hotline miễn cước:',
      footerLinksTitle: 'Lối tắt nhanh',
      footerL1: '→ Dịch vụ Gia công OEM / ODM',
      footerL2: '→ Đăng ký Hợp tác Nhà phân phối',
      footerL3: '→ Danh mục sản phẩm chính hãng',
      footerCopy: '© 2026 Công ty TNHH VICO. Bảo lưu mọi quyền.',
      footerNote: 'Cổng thông tin chính thức VICO Group',
      floatZalo: '💬 Chat Zalo VICO',
      mobCall: '📞 Gọi ngay',
      mobOem: '🏭 Báo giá OEM',
      mobNpp: '🤝 Làm NPP',
      // Dynamic strings
      zoomBtn: '🔍 Phóng to',
      zoomPackBtn: '🔍 Xem rõ bao bì',
      zoomFullBtn: '🔍 Phóng to toàn màn hình',
      btnDetail: 'Xem chi tiết & Chứng nhận',
      btnWholesale: 'Nhập sỉ',
      modalSafetyTitle: 'Cam kết An toàn & Kiểm định Chất lượng',
      modalVariantTitle: 'Quy cách đóng gói phổ biến',
      modalUsageTitle: 'Hướng dẫn sử dụng hiệu quả',
      modalCallBtn: 'Gọi Hotline 1800 558 829 (Điểm bán chính hãng)',
      modalOemBtn: 'Đặt gia công dòng sản phẩm này',
      regionNorth: 'Miền Bắc • Hải Phòng',
      regionSouth: 'Miền Nam • Bình Dương',
      sinceYear: 'Từ',
      capPrefix: 'Công suất:',
      viewOnMap: 'Xem trên bản đồ →',
      openGmaps: 'Chỉ đường Google Maps ↗',
      gmapsBtn: 'Chỉ Đường Google Maps',
      sendingTxt: 'Đang gửi yêu cầu...',
      errRateLimit: 'Bạn vừa gửi nhiều yêu cầu liên tiếp. Vui lòng chờ 1 phút để tránh spam.',
      errName: 'Vui lòng nhập Họ và tên hợp lệ.',
      errPhone: 'Số điện thoại chưa đúng định dạng (8–15 chữ số).',
      okTitle: '✅ Đã tiếp nhận yêu cầu thành công!',
      okSub: 'Thông tin đã được lưu vào hệ thống CRM VICO. Kết nối ngay qua Zalo để nhận báo giá / chính sách trong 30 giây:',
      okZaloBtn: '💬 Nhắn Zalo VICO ngay (Đã soạn sẵn nội dung)',
      okToast: 'Đã ghi nhận yêu cầu! Đội ngũ VICO sẽ phản hồi sớm.',
    },
    en: {
      pageTitle: 'VICO Group — Vietnam’s Leading Detergent & Home Care OEM/ODM Manufacturer',
      headerSub: 'VICO Co., Ltd • 300,000 tons/year',
      navHome: 'Home',
      navOem: 'OEM / ODM',
      navNpp: 'Distributors',
      navProducts: 'Products',
      navFactories: '5 Factories',
      ctaQuote: 'OEM Quote',
      heroBadge: 'ESTABLISHED 1994 • 30+ YEARS LEADING DETERGENT MANUFACTURER IN VIETNAM',
      heroTitle: 'Vietnam’s Leading Detergent & Home Care OEM/ODM Manufacturer',
      heroSub: 'Operating 05 modern factories in Hai Phong & Binh Duong with 300,000+ tons/year capacity. ISO 9001 & ISO 14001 certified, trusted partner of P&G, Kao, Metro, Toyota Tsusho, Wilmar and millions of households.',
      heroCta1: 'Request OEM/ODM Quote',
      heroCta2: 'Become a Distributor',
      stat1: 'Tons/year total capacity',
      stat2Val: '05 Factories',
      stat2: 'Hai Phong & Binh Duong',
      stat3Val: '30+ Years',
      stat3: 'Since 1994 • ISO 9001 & 14001',
      stat4Val: '10+ Countries',
      stat4: 'Japan, Australia, Singapore, Taiwan...',
      route1Tag: 'Focus 01 • B2B',
      route1Title: 'OEM / ODM Manufacturing',
      route1Desc: 'Private label & export production with in-house LAS surfactant plant.',
      route2Tag: 'Focus 02 • B2B',
      route2Title: 'Distribution Partnership',
      route2Desc: 'Fast-moving essential products with direct factory pricing & regional support.',
      route3Tag: 'Focus 03 • B2C',
      route3Title: 'Consumer Brands & Trust',
      route3Desc: 'Vi Dan, VICO 5S, VF, Flora, Max100 — lab-tested international safety for families.',
      partnersTag: 'International Manufacturing Credentials',
      partnersTitle: 'Trusted Strategic Partner of Global Multinationals',
      oemTag: 'FOCUS 01 • OEM / ODM MANUFACTURING SERVICES',
      oemTitle: 'Turnkey OEM / ODM Manufacturing — From R&D Formula to Global Export',
      oemDesc: 'VICO operates a rare vertically integrated supply chain in Vietnam: in-house LAS surfactant production (28,000 tons/year), modern R&D laboratories, and ISO 9001, ISO 14001 & TISI certifications. 100% NDA formula confidentiality guaranteed.',
      oemProcessTitle: 'Transparent 5-Step OEM / ODM Partnership Process',
      step1Lbl: 'Step 1', step1Txt: 'Requirement intake & NDA signing',
      step2Lbl: 'Step 2', step2Txt: 'R&D Lab formula & sample creation',
      step3Lbl: 'Step 3', step3Txt: 'Sample approval, MOQ & Quotation',
      step4Lbl: 'Step 4', step4Txt: 'Mass production & ISO QC testing',
      step5Lbl: 'Step 5', step5Txt: 'Packaging, export docs & delivery',
      oemFormBadge: 'Response within 24h',
      oemFormTitle: 'Request OEM/ODM Consultation & Quote',
      oemFormSub: 'Submit your inquiry to receive our Factory Profile and volume-based quotation.',
      fNameLbl: 'Full Name / Contact Person *',
      fNamePh: 'e.g. John Nguyen',
      fPhoneLbl: 'Phone / WhatsApp / Zalo *',
      fPhonePh: '+84 9xx xxx xxx',
      fCompLbl: 'Company / Brand Name',
      fCompPh: 'Your company name',
      oemScopeLbl: 'Product Category for OEM/ODM *',
      oemOpt1: 'Detergent Powder OEM (Domestic / Export)',
      oemOpt2: 'Liquid Detergent & Fabric Softener OEM',
      oemOpt3: 'Dishwashing Liquid & Home Care OEM',
      oemOpt4: 'Personal Care (Shampoo, Body Wash) OEM',
      oemOpt5: 'Surfactant Raw Material (LAS / HLAS)',
      oemNoteLbl: 'Estimated Volume / Target Market',
      oemNotePh: 'e.g. 50 tons/month for Japan export or supermarket private label...',
      oemSubmitBtn: 'Request OEM Quotation Now',
      realPlantsTag: 'Actual Photos of Our 05 Factories',
      clickToZoom: 'Click image to zoom',
      certTag: 'Quality Certifications & International Recognition',
      oemShowcaseTag: 'ACTUAL PRODUCTS MANUFACTURED FOR CLIENTS',
      oemShowcaseTitle: 'Featured OEM & Export Manufacturing Projects',
      oemShowcaseDesc: 'Real export and private-label products directly formulated, manufactured, and packaged at VICO factories.',
      nppTag: 'FOCUS 02 • DISTRIBUTION NETWORK EXPANSION',
      nppTitle: 'Partner with VICO — Fast-Moving Essentials, Sustainable Margins',
      nppDesc: 'With 02 major manufacturing hubs in Hai Phong (North) and VSIP II-A Binh Duong (South), VICO ensures stable inventory, optimized logistics, and direct factory pricing for distributors nationwide.',
      nppB1Title: 'Fast Inventory Turnover',
      nppB1Desc: 'Monthly repeat-purchase household essentials backed by Vi Dan’s strong brand recognition across Vietnam.',
      nppB2Title: 'Direct Factory Pricing (North & South)',
      nppB2Desc: 'Direct dispatch from Hai Phong & Binh Duong plants reduces freight costs and maximizes distributor margins.',
      nppB3Title: 'Protected Regional Territory',
      nppB3Desc: 'Clear regional zoning policies empower distributors to confidently expand retail & grocery coverage.',
      nppB4Title: 'POSM & Trade Marketing Support',
      nppB4Desc: 'Display materials, seasonal promotions, and dedicated support from VICO regional sales supervisors.',
      nppZoneTitle: 'Priority Regions Recruiting New Distributors',
      nppZone1: 'Northern Midlands & Mountains',
      nppZone2: 'Central & Central Highlands',
      nppZone3: 'Southeast & Mekong Delta',
      nppZone4: 'Horeca / Mini-Supermarket Chains',
      nppFormBadge: 'Get Wholesale Price List & Policy',
      nppFormTitle: 'Distributor Partnership Registration',
      nppFormSub: 'Leave your region details and our Sales Supervisor will send you the distributor discount policy.',
      nppNameLbl: 'Distributor / Owner Full Name *',
      nppNamePh: 'e.g. Tran Thi B',
      nppCityLbl: 'Province / City *',
      nppCityPh: 'e.g. Ho Chi Minh City, Da Nang...',
      nppChannelLbl: 'Current Distribution Channel',
      nppOpt1: 'Provincial / District Distributor (GT Channel)',
      nppOpt2: 'Wholesale Agent / Large Grocery Store',
      nppOpt3: 'Mini-Supermarket / Convenience Chain (MT)',
      nppOpt4: 'Horeca Channel (Hotels, Restaurants, Laundry)',
      nppOpt5: 'E-Commerce Retail (Shopee / TikTok Shop)',
      nppNoteLbl: 'Additional Notes (Optional)',
      nppNotePh: 'Number of retail outlets covered, warehouse capacity...',
      nppSubmitBtn: 'Get Distributor Policy & Price List',
      prodTag: 'FOCUS 03 • CONSUMER TRUST & SAFETY',
      prodTitle: 'Safe for Every Family — International Cleaning Standards',
      prodDesc: 'Every VICO product is strictly tested at our ISO 9001 & ISO 14001 certified laboratory, prioritizing biodegradable natural extracts.',
      prodSearchPh: 'Search Vi Dan, VICO 5S, VF Baby, Lemon...',
      catAll: 'All Products (12)',
      catPowder: 'Detergent Powder',
      catLiquid: 'Liquid Detergent',
      catDish: 'Dishwashing Liquid',
      emptyTitle: 'No matching products found',
      emptyDesc: 'Please try another keyword or view the full range of authentic VICO products.',
      emptyReset: 'View All Products',
      familyTag: 'TRUSTED BY MILLIONS OF FAMILIES',
      familyTitle: 'Gentle on Hands — Eco-Friendly Formulas',
      familyDesc: 'VICO’s new-generation dishwashing and laundry liquids prioritize biodegradable natural extracts (Lemon, Ginger & Cinnamon) for effortless, worry-free home care.',
      awardTag: 'NATIONAL & CONSUMER QUALITY ENDORSEMENTS',
      awardTitle: 'Vietnam National Brand, Labor Medal & High-Quality Vietnamese Goods',
      mapTag: 'REAL MANUFACTURING INFRASTRUCTURE',
      mapTitle: 'Interactive Map of VICO’s 05 Factories Nationwide',
      mapDesc: 'Click any factory card to locate it on the map or open turn-by-turn directions on Google Maps.',
      mapBtnNorth: '4 Hai Phong Factories (North)',
      mapBtnSouth: 'VICO South Plant (Binh Duong)',
      mapBtnSat: 'Satellite View',
      mapBtnRoad: 'Street View',
      sovereignty: '★ Hoang Sa & Truong Sa Archipelagos Belong to Vietnam',
      footerCompany: 'VICO CO., LTD (VICO GROUP)',
      footerAbout: 'Over 30 years pioneering detergent, personal care, and ISO 9001 & ISO 14001 certified OEM/ODM manufacturing in Vietnam.',
      footerContactTitle: 'Headquarters & Official Contact',
      footerAddr: '📍 No. 275, Road 208, An Hai Ward, Hai Phong City, Vietnam',
      footerHotlineLbl: '📞 Toll-Free Hotline:',
      footerLinksTitle: 'Quick Links',
      footerL1: '→ OEM / ODM Manufacturing Services',
      footerL2: '→ Distributor Partnership Registration',
      footerL3: '→ Authentic Consumer Products',
      footerCopy: '© 2026 VICO Co., Ltd. All rights reserved.',
      footerNote: 'VICO Group Official Webapp',
      floatZalo: '💬 Chat VICO Zalo',
      mobCall: '📞 Call Now',
      mobOem: '🏭 OEM Quote',
      mobNpp: '🤝 Distribute',
      // Dynamic strings
      zoomBtn: '🔍 Zoom',
      zoomPackBtn: '🔍 Zoom Packaging',
      zoomFullBtn: '🔍 Fullscreen Zoom',
      btnDetail: 'Details & Certifications',
      btnWholesale: 'Wholesale',
      modalSafetyTitle: 'Safety & Quality Assurance',
      modalVariantTitle: 'Available Pack Sizes',
      modalUsageTitle: 'Usage Instructions',
      modalCallBtn: 'Call Hotline 1800 558 829 (Where to Buy)',
      modalOemBtn: 'Request OEM for This Product Line',
      regionNorth: 'North • Hai Phong',
      regionSouth: 'South • Binh Duong',
      sinceYear: 'Since',
      capPrefix: 'Capacity:',
      viewOnMap: 'Locate on map →',
      openGmaps: 'Google Maps Directions ↗',
      gmapsBtn: 'Google Maps Directions',
      sendingTxt: 'Submitting inquiry...',
      errRateLimit: 'Too many requests in a short time. Please wait 1 minute.',
      errName: 'Please enter a valid contact name.',
      errPhone: 'Please enter a valid phone number (8–15 digits).',
      okTitle: '✅ Inquiry received successfully!',
      okSub: 'Your details have been recorded in VICO CRM. Connect instantly via Zalo for a 30-second response:',
      okZaloBtn: '💬 Chat VICO on Zalo Now (Pre-filled Message)',
      okToast: 'Inquiry submitted! Our VICO team will respond shortly.',
    },
  };

  function t(key) {
    return (I18N[currentLang] && I18N[currentLang][key]) || I18N.vi[key] || key;
  }

  function applyLanguage(lang) {
    currentLang = lang;
    try { localStorage.setItem(STORAGE_KEY_LANG, lang); } catch {}
    document.documentElement.lang = lang;
    document.title = t('pageTitle');

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (I18N[lang][key]) el.textContent = I18N[lang][key];
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (I18N[lang][key]) el.setAttribute('placeholder', I18N[lang][key]);
    });

    const layerBtn = document.getElementById('btn-map-layer');
    if (layerBtn) layerBtn.textContent = currentMapStyle === 'm' ? t('mapBtnSat') : t('mapBtnRoad');

    const btn = document.getElementById('lang-toggle');
    if (btn) btn.textContent = lang === 'vi' ? 'EN' : 'VI';

    // Re-render toàn bộ thành phần động đồng bộ theo ngôn ngữ mới
    updateHeroSlideCaption();
    renderOemSection();
    renderProducts();
    renderFactoryListAndPopups();
  }

  // ----- 4. HERO BANNER SLIDER -----
  function updateHeroSlideCaption() {
    const slide = DATA.heroSlides[currentSlideIdx];
    const imgEl = document.getElementById('hero-slide-img');
    const capEl = document.getElementById('hero-slide-caption');
    if (!slide) return;
    const caption = currentLang === 'en' ? slide.captionEn : slide.caption;
    if (imgEl) imgEl.alt = caption;
    if (capEl) capEl.textContent = caption;
  }

  function initHeroSlider() {
    const imgEl = document.getElementById('hero-slide-img');
    const dotsEl = document.getElementById('hero-slide-dots');
    if (!imgEl || !dotsEl) return;

    function showSlide(idx) {
      currentSlideIdx = (idx + DATA.heroSlides.length) % DATA.heroSlides.length;
      imgEl.src = DATA.heroSlides[currentSlideIdx].img;
      updateHeroSlideCaption();
      dotsEl.innerHTML = DATA.heroSlides
        .map((_, i) => `<button data-idx="${i}" class="h-2 rounded-full transition-all ${i === currentSlideIdx ? 'w-7 bg-cyan-400' : 'w-2 bg-white/40 hover:bg-white/70'}" aria-label="Slide ${i + 1}"></button>`)
        .join('');
      dotsEl.querySelectorAll('button').forEach((b) => {
        b.addEventListener('click', () => {
          showSlide(Number(b.getAttribute('data-idx')));
          resetTimer();
        });
      });
    }

    function resetTimer() {
      clearInterval(slideTimer);
      slideTimer = setInterval(() => showSlide(currentSlideIdx + 1), 4500);
    }

    document.getElementById('hero-prev')?.addEventListener('click', () => { showSlide(currentSlideIdx - 1); resetTimer(); });
    document.getElementById('hero-next')?.addEventListener('click', () => { showSlide(currentSlideIdx + 1); resetTimer(); });

    showSlide(0);
    resetTimer();
  }

  // ----- 5. LIGHTBOX ZOOM -----
  function openLightbox(src, caption) {
    const lb = document.getElementById('image-lightbox');
    const img = document.getElementById('lightbox-img');
    const cap = document.getElementById('lightbox-caption');
    if (!lb || !img) return;
    img.src = src;
    img.alt = caption || '';
    if (cap) cap.textContent = caption || '';
    lb.classList.remove('hidden');
  }

  function bindZoomButtons(scope) {
    scope.querySelectorAll('.btn-zoom-img').forEach((el) => {
      if (el.dataset.zoomBound) return;
      el.dataset.zoomBound = '1';
      el.addEventListener('click', () => {
        openLightbox(el.getAttribute('data-zoom-img'), el.getAttribute('data-zoom-cap'));
      });
    });
  }

  // ----- 6. RENDER ĐỐI TÁC & OEM -----
  function renderPartners() {
    const el = document.getElementById('partners-logo-bar');
    if (!el) return;
    el.innerHTML = DATA.partners
      .map(
        (p) => `
      <div class="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex items-center justify-center shadow-sm hover:shadow transition" title="${escapeHtml(p.name)}">
        <img src="${p.img}" alt="${escapeHtml(p.name)}" class="h-9 sm:h-10 w-auto max-w-[120px] object-contain" loading="lazy" />
      </div>`
      )
      .join('');
  }

  function renderOemSection() {
    const isEn = currentLang === 'en';
    const catEl = document.getElementById('oem-categories-grid');
    if (catEl) {
      catEl.innerHTML = DATA.oemCategories
        .map(
          (item, idx) => `
        <div class="bg-white border border-sky-200 rounded-2xl p-4 shadow-sm hover:shadow-md transition">
          <div class="flex items-center justify-between gap-2 mb-1.5">
            <span class="text-[11px] font-extrabold uppercase tracking-wider text-[#0e4da4]">0${idx + 1} • OEM/ODM</span>
            <span class="text-[11px] font-bold bg-sky-100 text-[#0e4da4] px-2.5 py-0.5 rounded-full">${escapeHtml(isEn ? item.capEn : item.cap)}</span>
          </div>
          <h4 class="text-base font-extrabold text-[#0c2d57] vn-safe-heading mb-1">${escapeHtml(isEn ? item.titleEn : item.title)}</h4>
          <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(isEn ? item.descEn : item.desc)}</p>
        </div>`
        )
        .join('');
    }

    const showcaseEl = document.getElementById('oem-showcase-grid');
    if (showcaseEl) {
      showcaseEl.innerHTML = DATA.oemShowcase
        .map((item) => {
          const name = isEn ? item.nameEn : item.name;
          const market = isEn ? item.marketEn : item.market;
          return `
        <div class="bg-white rounded-2xl overflow-hidden text-slate-900 shadow-lg hover:-translate-y-1 transition flex flex-col group">
          <div data-zoom-img="${item.img}" data-zoom-cap="${escapeHtml(name)} — ${escapeHtml(market)}" class="btn-zoom-img cursor-zoom-in relative h-72 sm:h-80 w-full bg-white flex items-center justify-center overflow-hidden border-b border-slate-100">
            <img src="${item.img}" alt="${escapeHtml(name)}" class="w-full h-full object-contain group-hover:scale-105 transition duration-300" loading="lazy" />
            <span class="absolute bottom-2.5 right-2.5 bg-slate-900/75 text-white text-[11px] font-bold px-2.5 py-1 rounded-full backdrop-blur">${t('zoomBtn')}</span>
          </div>
          <div class="p-4 text-center">
            <div class="text-sm font-extrabold text-slate-900 leading-snug">${escapeHtml(name)}</div>
            <div class="text-xs font-semibold text-cyan-700 mt-1">${escapeHtml(market)}</div>
          </div>
        </div>`;
        })
        .join('');
      bindZoomButtons(showcaseEl);
    }
  }

  // ----- 7. RENDER SẢN PHẨM B2C & MODAL -----
  function renderProducts() {
    const grid = document.getElementById('products-grid');
    const empty = document.getElementById('products-empty');
    if (!grid || !empty) return;
    const isEn = currentLang === 'en';

    const filtered = DATA.products.filter((p) => {
      const matchCat = currentCategory === 'all' || p.category === currentCategory;
      const q = currentSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.shortDesc.toLowerCase().includes(q) ||
        p.shortDescEn.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });

    if (filtered.length === 0) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }
    empty.classList.add('hidden');

    grid.innerHTML = filtered
      .map((p) => {
        const name = isEn ? p.nameEn : p.name;
        const catLbl = isEn ? p.categoryLabelEn : p.categoryLabel;
        const badge = isEn ? p.badgeEn : p.badge;
        const desc = isEn ? p.shortDescEn : p.shortDesc;
        const safety = isEn ? p.safetyEn : p.safety;
        return `
      <article class="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-xl transition overflow-hidden flex flex-col group">
        <div data-zoom-img="${p.img}" data-zoom-cap="${escapeHtml(name)}" class="btn-zoom-img cursor-zoom-in relative h-80 sm:h-96 w-full bg-white flex items-center justify-center border-b border-slate-100 overflow-hidden">
          <img src="${p.img}" alt="${escapeHtml(name)}" class="w-full h-full object-contain group-hover:scale-[1.04] transition duration-300" loading="lazy" />
          <span class="absolute top-2.5 left-2.5 text-[11px] font-extrabold uppercase bg-[#0b2447]/90 text-white px-2.5 py-1 rounded-full shadow-sm backdrop-blur">${escapeHtml(catLbl)}</span>
          <span class="absolute top-2.5 right-2.5 text-[11px] font-bold bg-emerald-50/95 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full">✓ ${escapeHtml(badge)}</span>
          <span class="absolute bottom-2.5 right-2.5 bg-slate-900/70 text-white text-[11px] font-bold px-2.5 py-1 rounded-full opacity-90 group-hover:opacity-100 transition">${t('zoomPackBtn')}</span>
        </div>
        <div class="p-5 flex-1 flex flex-col justify-between">
          <div>
            <div class="text-[11px] font-extrabold uppercase tracking-wider text-blue-700">${escapeHtml(p.brand)}</div>
            <h3 class="text-lg font-extrabold text-slate-900 vn-safe-heading mt-0.5 mb-2">${escapeHtml(name)}</h3>
            <p class="text-xs sm:text-sm text-slate-600 leading-relaxed mb-3">${escapeHtml(desc)}</p>
            <ul class="space-y-1 mb-4">
              ${safety.slice(0, 2).map((s) => `<li class="text-xs text-slate-700 flex items-start gap-1.5"><span class="text-emerald-600 font-bold">✓</span><span>${escapeHtml(s)}</span></li>`).join('')}
            </ul>
          </div>
          <div class="flex items-center gap-2 pt-3 border-t border-slate-100">
            <button data-product-id="${p.id}" class="btn-product-detail flex-1 bg-slate-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-bold py-2.5 px-3 rounded-xl transition">
              ${t('btnDetail')}
            </button>
            <a href="#npp-section" class="text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 px-3 py-2.5 rounded-xl border border-amber-200 transition">
              ${t('btnWholesale')}
            </a>
          </div>
        </div>
      </article>`;
      })
      .join('');

    bindZoomButtons(grid);
    grid.querySelectorAll('.btn-product-detail').forEach((btn) => {
      btn.addEventListener('click', () => openProductModal(btn.getAttribute('data-product-id')));
    });
  }

  function openProductModal(id) {
    const p = DATA.products.find((x) => x.id === id);
    const modal = document.getElementById('product-modal');
    const body = document.getElementById('product-modal-body');
    if (!p || !modal || !body) return;
    const isEn = currentLang === 'en';
    const name = isEn ? p.nameEn : p.name;
    const badge = isEn ? p.badgeEn : p.badge;
    const desc = isEn ? p.shortDescEn : p.shortDesc;
    const safety = isEn ? p.safetyEn : p.safety;
    const variants = isEn ? p.variantsEn : p.variants;
    const usage = isEn ? p.usageEn : p.usage;

    body.innerHTML = `
      <div class="grid sm:grid-cols-12 gap-6 items-center mb-5 bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200">
        <div data-zoom-img="${p.img}" data-zoom-cap="${escapeHtml(name)}" class="btn-zoom-img cursor-zoom-in sm:col-span-6 h-80 sm:h-96 bg-white rounded-xl flex items-center justify-center border border-slate-100 overflow-hidden relative">
          <img src="${p.img}" alt="${escapeHtml(name)}" class="w-full h-full object-contain" />
          <span class="absolute bottom-2.5 right-2.5 bg-slate-900/75 text-white text-[11px] font-bold px-2.5 py-1 rounded-full">${t('zoomFullBtn')}</span>
        </div>
        <div class="sm:col-span-6">
          <span class="text-xs font-extrabold uppercase bg-blue-100 text-blue-800 px-3 py-1 rounded-full">${escapeHtml(p.brand)} • ${escapeHtml(badge)}</span>
          <h3 class="text-2xl font-black text-[#0b2447] vn-safe-heading mt-3">${escapeHtml(name)}</h3>
          <p class="text-sm text-slate-600 mt-2 leading-relaxed">${escapeHtml(desc)}</p>
        </div>
      </div>
      <div class="space-y-4 text-sm text-slate-700">
        <div>
          <h4 class="font-bold text-slate-900 mb-2">${t('modalSafetyTitle')}</h4>
          <ul class="space-y-1.5">
            ${safety.map((s) => `<li class="flex items-start gap-2"><span class="text-emerald-600 font-bold">✓</span><span>${escapeHtml(s)}</span></li>`).join('')}
          </ul>
        </div>
        <div class="bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div class="font-bold text-slate-900 mb-1">${t('modalVariantTitle')}</div>
          <p>${escapeHtml(variants)}</p>
        </div>
        <div class="bg-blue-50/70 p-4 rounded-xl border border-blue-100">
          <div class="font-bold text-blue-950 mb-1">${t('modalUsageTitle')}</div>
          <p>${escapeHtml(usage)}</p>
        </div>
        <div class="flex flex-wrap gap-3 pt-2">
          <a href="tel:${DATA.contact.hotlineRaw}" class="flex-1 text-center bg-blue-700 hover:bg-blue-800 text-white font-semibold py-3 px-4 rounded-xl transition">
            ${t('modalCallBtn')}
          </a>
          <a href="#oem-section" onclick="document.getElementById('product-modal').classList.add('hidden')" class="flex-1 text-center bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold py-3 px-4 rounded-xl transition">
            ${t('modalOemBtn')}
          </a>
        </div>
      </div>`;
    modal.classList.remove('hidden');
    bindZoomButtons(body);
  }

  // ----- 8. BẢN ĐỒ 5 NHÀ MÁY (ĐỒNG BỘ SONG NGỮ) -----
  function getFactoryPopupHtml(f) {
    const isEn = currentLang === 'en';
    const name = isEn ? f.nameEn : f.name;
    const cap = isEn ? f.capacityEn : f.capacity;
    const addr = isEn ? f.addressEn : f.address;
    return `
      <div style="min-width:230px;font-family:'Be Vietnam Pro',sans-serif;">
        <div style="font-weight:800;color:#0b2447;font-size:14px;margin-bottom:4px;">${escapeHtml(name)}</div>
        <div style="font-size:12px;color:#0891b2;font-weight:700;margin-bottom:4px;">${t('capPrefix')} ${escapeHtml(cap)}</div>
        <div style="font-size:12px;color:#334155;margin-bottom:8px;">${escapeHtml(addr)}</div>
        <a href="https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lng}" target="_blank" rel="noopener"
           style="display:inline-block;background:#0e4da4;color:#fff;padding:6px 12px;border-radius:8px;font-size:12px;font-weight:600;text-decoration:none;">
          ${t('gmapsBtn')}
        </a>
        <div style="margin-top:8px;padding-top:6px;border-top:1px solid #e2e8f0;font-size:11px;color:#92400e;font-weight:600;">
          ${t('sovereignty')}
        </div>
      </div>`;
  }

  function renderFactoryListAndPopups() {
    const listEl = document.getElementById('factories-list');
    if (!listEl) return;
    const isEn = currentLang === 'en';

    listEl.innerHTML = DATA.factories
      .map((f) => {
        const name = isEn ? f.nameEn : f.name;
        const cap = isEn ? f.capacityEn : f.capacity;
        const addr = isEn ? f.addressEn : f.address;
        const regionLbl = f.region === 'north' ? t('regionNorth') : t('regionSouth');
        return `
      <div data-factory-id="${f.id}" class="factory-card cursor-pointer bg-white border border-slate-200 hover:border-blue-500 rounded-2xl p-4 transition shadow-sm">
        <div class="flex items-center justify-between gap-2 mb-1">
          <span class="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full ${f.region === 'north' ? 'bg-blue-50 text-blue-700' : 'bg-emerald-50 text-emerald-700'}">
            ${regionLbl}
          </span>
          <span class="text-xs font-semibold text-slate-500">${t('sinceYear')} ${f.year}</span>
        </div>
        <h4 class="font-bold text-slate-900 vn-safe-heading">${escapeHtml(name)}</h4>
        <div class="text-xs font-semibold text-cyan-700 mt-1">${t('capPrefix')} ${escapeHtml(cap)}</div>
        <p class="text-xs text-slate-600 mt-1">${escapeHtml(addr)}</p>
        <div class="mt-2.5 flex items-center gap-3">
          <span class="text-xs font-semibold text-blue-700">${t('viewOnMap')}</span>
          <a href="https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lng}" target="_blank" rel="noopener" onclick="event.stopPropagation()" class="text-xs font-semibold text-emerald-700 hover:underline">
            ${t('openGmaps')}
          </a>
        </div>
      </div>`;
      })
      .join('');

    listEl.querySelectorAll('.factory-card').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.getAttribute('data-factory-id');
        const found = mapMarkers.find((m) => m.id === id);
        if (found && mapInstance) {
          mapInstance.flyTo([found.factory.lat, found.factory.lng], 14, { duration: 0.9 });
          found.marker.openPopup();
        }
      });
    });

    mapMarkers.forEach((m) => m.marker.setPopupContent(getFactoryPopupHtml(m.factory)));
  }

  function initFactoryMap() {
    const mapEl = document.getElementById('vico-map');
    if (!mapEl) return;

    if (typeof window.L === 'undefined') {
      mapEl.innerHTML = `<div class="h-full flex flex-col items-center justify-center p-8 text-center bg-slate-100 text-slate-700">
        <p class="font-bold text-base mb-2">Interactive map temporarily offline</p>
        <div class="sovereignty-banner">${t('sovereignty')}</div>
      </div>`;
      renderFactoryListAndPopups();
      return;
    }

    mapInstance = L.map('vico-map', { scrollWheelZoom: false }).setView([20.845, 106.715], 11);
    setMapTile('m');

    DATA.factories.forEach((f) => {
      const marker = L.marker([f.lat, f.lng]).addTo(mapInstance);
      marker.bindPopup(getFactoryPopupHtml(f));
      mapMarkers.push({ id: f.id, marker, factory: f });
    });

    renderFactoryListAndPopups();

    document.getElementById('btn-map-north')?.addEventListener('click', () => mapInstance?.flyTo([20.845, 106.715], 11, { duration: 0.9 }));
    document.getElementById('btn-map-south')?.addEventListener('click', () => mapInstance?.flyTo([11.1068, 106.6975], 13, { duration: 0.9 }));
    document.getElementById('btn-map-layer')?.addEventListener('click', (e) => {
      currentMapStyle = currentMapStyle === 'm' ? 'y' : 'm';
      setMapTile(currentMapStyle);
      e.currentTarget.textContent = currentMapStyle === 'm' ? t('mapBtnSat') : t('mapBtnRoad');
    });
  }

  function setMapTile(style) {
    if (!mapInstance) return;
    if (tileLayer) mapInstance.removeLayer(tileLayer);
    tileLayer = L.tileLayer(`https://mt{s}.google.com/vt/lyrs=${style}&x={x}&y={y}&z={z}&hl=vi`, {
      subdomains: ['0', '1', '2', '3'],
      maxZoom: 20,
      attribution: 'Google Maps • Hoang Sa & Truong Sa belong to Vietnam',
    }).addTo(mapInstance);
  }

  // ----- 9. MINI CRM LEADS & ZALO 30s -----
  function getLeads() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY_LEADS) || '[]'); } catch { return []; }
  }

  function saveLead(lead) {
    const leads = getLeads();
    leads.unshift({ ...lead, id: 'LD-' + Date.now().toString().slice(-6), createdAt: new Date().toLocaleString('vi-VN') });
    localStorage.setItem(STORAGE_KEY_LEADS, JSON.stringify(leads));
  }

  function bindLeadForm(formId, type) {
    const form = document.getElementById(formId);
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!checkRateLimit()) {
        showToast(t('errRateLimit'), 'error');
        return;
      }

      const fd = new FormData(form);
      const name = (fd.get('name') || '').toString().trim();
      const phone = (fd.get('phone') || '').toString().trim();
      const company = (fd.get('company') || '').toString().trim();
      const scope = (fd.get('scope') || '').toString().trim();
      const note = (fd.get('note') || '').toString().trim();

      if (name.length < 2) { showToast(t('errName'), 'error'); return; }
      if (!/^[0-9+\-\s]{8,16}$/.test(phone)) { showToast(t('errPhone'), 'error'); return; }

      const submitBtn = form.querySelector('button[type="submit"]');
      const oldText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span class="inline-block animate-spin mr-2">⏳</span> ${t('sendingTxt')}`;

      const details = `${scope}${note ? ' | ' + note : ''}`;
      saveLead({ type, name, phone, company, details });

      try {
        await fetch('/api/submit-lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type, name, phone, company, details }),
        });
      } catch {}

      setTimeout(() => {
        submitBtn.disabled = false;
        submitBtn.innerHTML = oldText;
        form.reset();

        const zaloMsg =
          currentLang === 'en'
            ? `Hello VICO Group, I am ${name} (${company || type}), Phone: ${phone}. Inquiry (${type}): ${details}.`
            : type === 'OEM'
            ? `Chào VICO Group, tôi là ${name} (${company || 'Đối tác OEM'}), SĐT: ${phone}. Tôi muốn nhận tư vấn & báo giá gia công OEM/ODM: ${details}.`
            : `Chào VICO Group, tôi là ${name}, SĐT: ${phone}. Tôi muốn đăng ký hợp tác Nhà phân phối khu vực/kênh: ${details}.`;

        const resultBox = document.getElementById(`${formId}-result`);
        if (resultBox) {
          resultBox.classList.remove('hidden');
          resultBox.innerHTML = `
            <div class="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-4 text-sm space-y-2.5">
              <div class="font-bold">${t('okTitle')}</div>
              <p class="text-xs text-emerald-800">${t('okSub')}</p>
              <a href="https://zalo.me/${DATA.contact.zaloPhone}?text=${encodeURIComponent(zaloMsg)}" target="_blank" rel="noopener"
                 class="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-xs transition">
                ${t('okZaloBtn')}
              </a>
            </div>`;
        }
        showToast(t('okToast'));
      }, 450);
    });
  }

  // ----- 10. ADMIN MINI CRM -----
  function initAdminCrm() {
    const modal = document.getElementById('admin-modal');
    const loginView = document.getElementById('admin-login-view');
    const dashView = document.getElementById('admin-dash-view');
    const pinInput = document.getElementById('admin-pin-input');

    document.querySelectorAll('.btn-open-admin').forEach((btn) => {
      btn.addEventListener('click', () => { modal.classList.remove('hidden'); pinInput.focus(); });
    });

    document.getElementById('btn-admin-login')?.addEventListener('click', () => {
      if (pinInput.value.trim() === ADMIN_PIN) {
        loginView.classList.add('hidden');
        dashView.classList.remove('hidden');
        renderAdminLeads('ALL');
        showToast('Đăng nhập Admin Mini CRM thành công.');
      } else {
        showToast('Mã PIN không chính xác (Mã demo: 2026).', 'error');
      }
    });

    document.getElementById('admin-filter')?.addEventListener('change', (e) => renderAdminLeads(e.target.value));

    document.getElementById('btn-export-csv')?.addEventListener('click', () => {
      const leads = getLeads();
      if (!leads.length) { showToast('Chưa có dữ liệu khách hàng.', 'info'); return; }
      const headers = ['Ma Lead', 'Phan loai', 'Ho ten', 'So dien thoai', 'Cong ty / Khu vuc', 'Chi tiet nhu cau', 'Thoi gian'];
      const rows = leads.map((l) => [l.id, l.type, l.name, l.phone, l.company, l.details, l.createdAt].map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(','));
      const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `VICO-Leads-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Đã tải xuống file Excel (CSV)!');
    });
  }

  function renderAdminLeads(filterType) {
    const tbody = document.getElementById('admin-leads-body');
    const countEl = document.getElementById('admin-leads-count');
    if (!tbody) return;
    const all = getLeads();
    const list = filterType === 'ALL' ? all : all.filter((l) => l.type === filterType);
    if (countEl) countEl.textContent = `${list.length} yêu cầu`;
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-slate-500 text-sm">Chưa có yêu cầu khách hàng nào.</td></tr>`;
      return;
    }
    tbody.innerHTML = list
      .map(
        (l) => `
      <tr class="border-b border-slate-100 hover:bg-slate-50">
        <td class="py-3 px-3"><span class="text-xs font-bold px-2 py-0.5 rounded-full ${l.type === 'OEM' ? 'bg-cyan-100 text-cyan-800' : 'bg-amber-100 text-amber-800'}">${escapeHtml(l.type)}</span><div class="text-[11px] text-slate-400 mt-1">${escapeHtml(l.createdAt)}</div></td>
        <td class="py-3 px-3"><div class="font-bold text-slate-900 text-sm">${escapeHtml(l.name)}</div><div class="text-xs text-slate-500">${escapeHtml(l.company || '—')}</div></td>
        <td class="py-3 px-3 font-semibold text-sm text-blue-700">${escapeHtml(l.phone)}</td>
        <td class="py-3 px-3 text-xs text-slate-600 max-w-xs">${escapeHtml(l.details)}</td>
        <td class="py-3 px-3"><div class="flex gap-1.5"><a href="tel:${escapeHtml(l.phone)}" class="bg-emerald-600 text-white text-xs px-2.5 py-1.5 rounded-lg font-semibold">Gọi</a><a href="https://zalo.me/${escapeHtml(l.phone.replace(/[^0-9]/g, ''))}" target="_blank" rel="noopener" class="bg-blue-600 text-white text-xs px-2.5 py-1.5 rounded-lg font-semibold">Zalo</a></div></td>
      </tr>`
      )
      .join('');
  }

  // ----- 11. KHỞI CHẠY -----
  document.addEventListener('DOMContentLoaded', () => {
    purgeWatermarks();
    renderPartners();
    initHeroSlider();
    initFactoryMap();
    applyLanguage(currentLang);
    bindLeadForm('oem-form', 'OEM');
    bindLeadForm('npp-form', 'NPP');
    initAdminCrm();
    bindZoomButtons(document);

    document.getElementById('lang-toggle')?.addEventListener('click', () => {
      applyLanguage(currentLang === 'vi' ? 'en' : 'vi');
    });

    document.querySelectorAll('.cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.cat-btn').forEach((b) => {
          b.classList.remove('bg-slate-900', 'text-white');
          b.classList.add('bg-white', 'text-slate-700');
        });
        btn.classList.remove('bg-white', 'text-slate-700');
        btn.classList.add('bg-slate-900', 'text-white');
        currentCategory = btn.getAttribute('data-cat');
        renderProducts();
      });
    });

    document.getElementById('product-search')?.addEventListener('input', (e) => {
      currentSearch = e.target.value;
      renderProducts();
    });

    document.getElementById('btn-reset-search')?.addEventListener('click', () => {
      currentCategory = 'all';
      currentSearch = '';
      const input = document.getElementById('product-search');
      if (input) input.value = '';
      document.querySelectorAll('.cat-btn').forEach((b) => {
        const isAll = b.getAttribute('data-cat') === 'all';
        b.classList.toggle('bg-slate-900', isAll);
        b.classList.toggle('text-white', isAll);
        b.classList.toggle('bg-white', !isAll);
        b.classList.toggle('text-slate-700', !isAll);
      });
      renderProducts();
    });
  });
})();
