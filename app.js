// VICO Group Webapp — 5-Section Corporate Architecture + Full Synchronized Bilingual (VI / EN)
(function () {
  const DATA = window.VICO_DATA;
  const STORAGE_KEY_RATE = 'vico_rate_limit_v1';
  const STORAGE_KEY_LANG = 'vico_lang_v1';

  let dynamicNews = Array.isArray(DATA.newsFallback) ? [...DATA.newsFallback] : [];

  let currentLang = localStorage.getItem(STORAGE_KEY_LANG) === 'en' ? 'en' : 'vi';
  let currentMarketTab = 'domestic';
  let currentCategory = 'all';
  let currentSearch = '';
  let currentSlideIdx = 0;
  let slideTimer = null;
  let marketSlideIdx = 0;
  let marketSlideTimer = null;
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
      pageTitle: 'VICO Group — Tập Đoàn Sản Xuất Chất Tẩy Rửa & Hóa Mỹ Phẩm Hàng Đầu Việt Nam',
      headerSub: 'Công ty TNHH VICO • 300.000+ tấn/năm',
      navAbout: 'Giới thiệu',
      navCapacity: 'Năng lực sản xuất',
      navMarket: 'Mảng thị trường',
      navQuality: 'Chất lượng & Nhà máy',
      navAwards: 'Danh hiệu',
      ctaConnect: 'Kết nối hợp tác',
      heroBadge: '★ VỊ THẾ DẪN ĐẦU TỪ 1994 • CHUẨN MỰC SẢN XUẤT ĐẲNG CẤP QUỐC TẾ',
      heroTitle: 'Vị Thế Dẫn Đầu Ngành Sản Xuất Chất Tẩy Rửa Việt Nam',
      heroSub: 'Hơn 3 thập kỷ kiến tạo chuẩn mực công nghiệp với hệ thống 05 nhà máy quy mô trên 300.000 tấn/năm. VICO tự hào là nhà sản xuất chiến lược đứng sau những tiêu chuẩn khắt khe nhất của các tập đoàn hàng đầu từ Hoa Kỳ, Nhật Bản, Đức, Singapore và Thái Lan như P&G, Kao, Metro, Wilmar, Toyota Tsusho — khẳng định vị thế dẫn đầu số 1 tại Việt Nam.',
      heroHistoryLink: 'Xem thêm Hệ sinh thái Thương hiệu & Tầm nhìn 2030 ▼',
      heroHistoryCloseLink: 'Thu gọn hồ sơ chi tiết ▲',
      heroPlantHeader: '★ HÌNH ẢNH THỰC TẾ HỆ THỐNG 05 NHÀ MÁY VICO',
      heroCta1: 'Hồ sơ Năng lực',
      heroCta2: 'Kết nối Hợp tác',
      stat1: 'Tấn/năm công suất',
      stat2Val: '05 Nhà máy',
      stat2: 'Hải Phòng & Bình Dương',
      stat3Val: '30+ Năm',
      stat3: 'Từ 1994 • ISO & GMP',
      stat4Val: '10+ Quốc gia',
      stat4: 'Mỹ, Nhật, Úc, Đức...',
      partnersTag: '★ BẢO CHỨNG VỊ THẾ SỐ 1 TẠI VIỆT NAM',
      partnersTitle: 'Đối tác sản xuất tin cậy của các tập đoàn đa quốc gia Hoa Kỳ, Nhật Bản, Đức, Singapore & Thái Lan',
      filmBadge: '★ PHIM TÀI LIỆU DOANH NGHIỆP • TỪ 1994',
      filmTitle: 'Thước Phim Lịch Sử Hình Thành & Phát Triển Công Ty TNHH VICO',
      filmDesc: 'Nhìn lại chặng đường hơn 30 năm kiến tạo chuẩn mực ngành chất tẩy rửa & hóa mỹ phẩm Việt Nam — từ những bước đi tiên phong năm 1994 đến hệ sinh thái 05 nhà máy hiện đại vươn tầm thế giới.',
      filmPt1: 'Dấu ấn lịch sử từ tiền thân Sao Biển (1994) đến Tập đoàn VICO hàng đầu Việt Nam.',
      filmPt2: 'Toàn cảnh quy mô dây chuyền tự động hóa và văn hóa doanh nghiệp bền vững.',
      filmPt3: 'Khẳng định năng lực hợp tác chiến lược cùng các tập đoàn đa quốc gia hàng đầu.',
      filmPlayBtn: '▶ Phát video ngay',
      filmYtBtn: 'Xem trên YouTube ↗',
      filmBarTitle: '★ VICO GROUP • PHIM GIỚI THIỆU LỊCH SỬ DOANH NGHIỆP',
      filmPlayHint: 'Bấm để xem phim giới thiệu VICO Group',
      qmsImgTag: 'Tiêu chuẩn ISO • GMP ASEAN • SMETA • Đối tác Quốc tế',
      strengthsTag: '01 • GIỚI THIỆU CÔNG TY VICO',
      strengthsTitle: '5 Ưu Điểm Cốt Lõi Tạo Nên Vị Thế Dẫn Đầu Của VICO',
      strengthsSub: 'Nền tảng vững chắc được hun đúc suốt hơn 3 thập kỷ giúp VICO trở thành điểm tựa tin cậy của người tiêu dùng Việt và các tập đoàn lớn trên thế giới.',
      histAccordionTag: '★ HỒ SƠ TẬP ĐOÀN • TÌM HIỂU SÂU HƠN',
      histAccordionTitle: 'Lịch Sử Hơn 30 Năm Hình Thành, Hệ Sinh Thái Thương Hiệu & Tầm Nhìn 2030',
      histAccordionSub: 'Từ khởi đầu năm 1994 đến vị thế tập đoàn dẫn đầu tăng trưởng 2 con số hằng năm, phủ kín 63 tỉnh thành và vươn ra thị trường thế giới.',
      histOpenBtn: 'Mở rộng xem chi tiết ▼',
      histCloseBtn: 'Thu gọn ▲',
      histStoryTag: 'GIỚI THIỆU & HÀNH TRÌNH PHÁT TRIỂN',
      histStoryTitle: 'Hơn 3 Thập Kỷ Bản Lĩnh Tiên Phong — Từ Sao Biển (1994) Đến Tập Đoàn VICO Hàng Đầu Việt Nam',
      histP1: 'Công ty TNHH VICO được thành lập từ năm 1994 với tiền thân là Sao Biển và chính thức đổi tên thành Công ty TNHH VICO từ năm 1997. Là doanh nghiệp chuyên sản xuất, kinh doanh chất tẩy rửa, hóa mỹ phẩm và xuất nhập khẩu hóa chất chuyên ngành, trải qua hơn 30 năm phát triển bền bỉ và không ngừng đổi mới công nghệ, VICO đã vươn lên trở thành doanh nghiệp hàng đầu Việt Nam đi chinh phục thị trường thế giới.',
      histP2: 'Không chỉ khẳng định uy tín vượt trội qua việc đáp ứng tiêu chuẩn sản xuất khắt khe của các tập đoàn đa quốc gia hàng đầu, VICO còn duy trì tốc độ tăng trưởng ổn định ở mức 2 con số hằng năm, phủ kín sản phẩm tại 63 tỉnh thành trên cả nước và sở hữu hệ sinh thái nhãn hiệu đa dạng phục vụ trọn vẹn nhu cầu chăm sóc gia đình – cá nhân.',
      histKpi1Val: 'Tăng trưởng 2 con số',
      histKpi1Desc: 'Duy trì đà tăng trưởng bền vững liên tục hằng năm suốt hơn 30 năm phát triển.',
      histKpi2Val: '63 Tỉnh Thành',
      histKpi2Desc: 'Sản phẩm VICO phủ kín toàn bộ 63 tỉnh thành trên khắp cả nước.',
      histKpi3Val: '1994 → 2026',
      histKpi3Desc: 'Hơn 3 thập kỷ đổi mới công nghệ, tự chủ nguyên liệu và vươn tầm quốc tế.',
      histTimelineTitle: 'Hành Trình Các Cột Mốc Phát Triển (1994 – 2022)',
      histBrandsTag: 'CHỦ SỞ HỮU HỆ SINH THÁI THƯƠNG HIỆU ĐA DẠNG',
      histBrandsTitle: 'Danh Mục Các Nhãn Hiệu Nổi Tiếng Thuộc Sở Hữu Của VICO',
      histVisionTitle: 'Tầm Nhìn, Sứ Mệnh & Khát Vọng Chiến Lược Đến Năm 2030',
      capTag: '02 • NĂNG LỰC SẢN XUẤT',
      capTitle: 'Hệ Thống 05 Nhà Máy Hiện Đại — Tổng Công Suất Trên 300.000 Tấn/Năm',
      capDesc: 'Sở hữu đồng bộ dây chuyền công nghệ tiên tiến tại 02 vùng kinh tế trọng điểm Hải Phòng & Bình Dương, chủ động từ sản xuất nguyên liệu gốc LAS đến thành phẩm hoàn chỉnh.',
      capInfoTag: 'Tổng quan công suất toàn hệ thống',
      chemPlantTag: 'Ảnh thực tế Nhà máy Hóa chất VICO — Hải Phòng',
      chemPlantCaption: 'Lô CN2-01, KCN Nam Đình Vũ, TP. Hải Phòng • Chủ động sản xuất chất hoạt động bề mặt LAS công suất 28.000 tấn/năm.',
      realPlantsTag: 'Ảnh thực tế hệ thống 05 nhà máy',
      clickToZoom: 'Bấm ảnh để phóng to',
      hubNorthTag: 'Cụm Công nghiệp Phía Bắc',
      hubNorthTitle: '04 Nhà máy tại TP. Hải Phòng',
      hubNorthDesc: 'Kết nối trực tiếp Cảng biển quốc tế Hải Phòng & KCN Nam Đình Vũ — tối ưu xuất khẩu và cung ứng khu vực phía Bắc.',
      hubSouthTag: 'Trung tâm Công nghiệp Phía Nam',
      hubSouthTitle: 'Nhà máy VICO South (VSIP II-A)',
      hubSouthDesc: 'Quy mô 30.000 m² tại Bình Dương với tổng công suất 99.000 tấn/năm, phục vụ thị trường phía Nam và xuất khẩu.',
      mapTag: 'BẢN ĐỒ HẠ TẦNG SẢN XUẤT',
      mapTitle: 'Bản Đồ Tương Tác Hệ Thống 05 Nhà Máy VICO Toàn Quốc',
      mapDesc: 'Nhấp vào từng nhà máy để xem vị trí và mở chỉ đường trực tiếp qua Google Maps.',
      mapBtnNorth: 'Cụm 4 Nhà máy Hải Phòng',
      mapBtnSouth: 'Nhà máy VICO South (Bình Dương)',
      mapBtnSat: 'Chế độ Vệ tinh',
      mapBtnRoad: 'Chế độ Đường phố',
      sovereignty: '★ Quần đảo Hoàng Sa và Trường Sa là của Việt Nam',
      marketTag: '03 • MẢNG THỊ TRƯỜNG',
      marketTitle: 'Phủ Sóng Thị Trường Nội Địa & Vươn Tầm Xuất Khẩu Quốc Tế',
      marketDesc: 'Hai trụ cột thương mại song hành: hệ sinh thái nhãn hiệu uy tín phục vụ triệu gia đình Việt và năng lực xuất khẩu chuẩn quốc tế tới hơn 10 quốc gia.',
      tabDomestic: '🇻🇳 Thị trường Nội địa',
      tabExport: '🌏 Quốc tế & Xuất khẩu',
      catAll: 'Tất cả sản phẩm (15)',
      catPowder: 'Bột giặt',
      catLiquid: 'Nước giặt xả',
      catDish: 'Nước rửa chén',
      catHome: 'Chăm sóc nhà cửa',
      prodSearchPh: 'Tìm Vì Dân, VICO 5S, VF Baby, Chanh...',
      emptyTitle: 'Không tìm thấy sản phẩm phù hợp',
      emptyDesc: 'Vui lòng thử từ khóa khác hoặc xem lại toàn bộ danh mục sản phẩm chính hãng VICO.',
      emptyReset: 'Xem tất cả sản phẩm',
      familyTag: 'ĐỒNG HÀNH CÙNG TRIỆU GIA ĐÌNH VIỆT',
      familyTitle: 'An Toàn Da Tay — Thân Thiện Môi Trường',
      familyDesc: 'Các dòng nước rửa chén và nước giặt thế hệ mới của VICO ưu tiên tinh chất thiên nhiên (Chanh, Gừng Quế) có khả năng phân hủy sinh học, được kiểm nghiệm khắt khe tại phòng Lab quốc tế, giúp công việc nội trợ nhẹ nhàng và an tâm tuyệt đối.',
      exportTag: 'XUẤT KHẨU TOÀN CẦU • HƠN 10 QUỐC GIA & VÙNG LÃNH THỔ',
      exportTitle: 'Chinh Phục Các Thị Trường Khó Tính Với Tiêu Chuẩn Xuất Khẩu Quốc Tế',
      exportDesc: 'Sản phẩm do hệ thống nhà máy VICO sản xuất đã hiện diện vững chắc tại nhiều thị trường đòi hỏi tiêu chuẩn kỹ thuật và kiểm định nghiêm ngặt như Nhật Bản, Úc, Singapore, Đài Loan cùng mạng lưới đối tác tại Châu Á, Trung Đông và Châu Phi.',
      exportShowcaseTitle: 'Thư Viện Sản Phẩm Xuất Khẩu Thực Tế Tại Nhà Máy VICO',
      exportShowcaseDesc: 'Hình ảnh hàng hóa thực tế đã được VICO trực tiếp sản xuất, kiểm định và xuất khẩu cho các thị trường quốc tế. Bấm vào từng sản phẩm để phóng to xem rõ bao bì.',
      qualTag: '04 • TIÊU CHUẨN NHÀ MÁY & QUẢN LÝ CHẤT LƯỢNG',
      qualTitle: 'Tiêu Chuẩn Nhà Máy & Hệ Thống Quản Lý Chất Lượng VICO',
      qualDesc: 'Hệ thống 05 nhà máy VICO vận hành theo chuẩn mực sản xuất, vệ sinh nhà xưởng, an toàn lao động (EHS) và đạo đức kinh doanh SMETA — vượt qua các chương trình đánh giá khắt khe nhất của P&G, Toyota Tsusho và MM Mega Market.',
      tabFactoryStd: '🏭 Tiêu chuẩn Nhà máy Quốc tế',
      tabQaSmeta: '🛡️ Quản lý Chất lượng & SMETA',
      fstd1Tag: '01 • HẠ TẦNG & TỰ ĐỘNG HÓA',
      fstd1Title: 'Dây Chuyền Sản Xuất Hiện Đại, Tự Động Hóa Khép Kín',
      fstd1Desc: 'Đầu tư đồng bộ hạ tầng công nghiệp quy mô lớn với dây chuyền trộn, chiết rót và đóng gói tự động khép kín, hạn chế tối đa tiếp xúc thủ công và đảm bảo độ đồng nhất tuyệt đối.',
      fstd2Tag: '02 • FOREIGN MATTER CONTROL',
      fstd2Title: 'Tiêu Chuẩn Vệ Sinh Nhà Xưởng, Kiểm Soát Bụi Bẩn & Dị Vật',
      fstd2Desc: 'Áp dụng quy chuẩn 5S và quy trình kiểm soát bụi mịn, tạp chất, dị vật (Foreign Matter Control) xuyên suốt từ khu vực tiếp nhận nguyên liệu đến thành phẩm đóng gói.',
      fstd3Tag: '03 • ACCESS & SANITATION PROTOCOL',
      fstd3Title: 'Quy Trình Vệ Sinh, An Toàn & Kiểm Soát Ra Vào Nghiêm Ngặt',
      fstd3Desc: 'Phân luồng sạch – bẩn rõ ràng tại khu vực sản xuất; toàn bộ nhân sự và khách tham quan tuân thủ nghiêm ngặt quy định bảo hộ, khử khuẩn và kiểm soát ra vào theo chuẩn GMP ASEAN.',
      fstd4Tag: '04 • WORKPLACE STANDARDS & EHS',
      fstd4Title: 'Môi Trường Làm Việc Chuẩn Mực & An Toàn Lao Động (EHS)',
      fstd4Desc: 'Đảm bảo không gian làm việc thông thoáng, an toàn PCCC, bảo hộ lao động chuẩn EHS cùng chính sách chăm lo phúc lợi, bữa ăn ca và đời sống tinh thần cho toàn thể cán bộ công nhân viên.',
      fstdImg1Tag: 'Dây chuyền Tự động • Phòng Lab • Kho bãi Chuẩn Quốc tế',
      fstdImg2Tag: 'Môi trường Làm việc & Chăm lo Phúc lợi Người lao động',
      iso1Title: 'Hệ thống Quản lý Chất lượng',
      iso1Desc: 'Duy trì liên tục từ 2002 (2000 → 2008 → 2015), chuẩn hóa và đảm bảo độ ổn định từng lô hàng.',
      iso2Title: 'Hệ thống Quản lý Môi trường',
      iso2Desc: 'Đạt chuẩn từ 2019 — sản xuất xanh, tuân thủ nghiêm ngặt quy định môi trường và phát triển bền vững.',
      iso3Title: 'Thực hành Sản xuất Tốt (Từ 2021)',
      iso3Desc: 'Đạt chuẩn GMP ASEAN từ năm 2021 cùng đánh giá TISI (Thái Lan) cho sản phẩm xuất khẩu.',
      iso4Title: 'Đạo đức Kinh doanh & Xã hội',
      iso4Desc: 'Chuẩn đánh giá trách nhiệm xã hội quốc tế — minh bạch phúc lợi, an toàn và đạo đức doanh nghiệp.',
      smetaTitle: 'Cam Kết Trách Nhiệm Xã Hội & Đạo Đức Kinh Doanh Chuẩn Quốc Tế',
      smetaP1: 'Tuân thủ đầy đủ mọi quy định pháp luật về tiền lương, bảo hiểm, thời gian làm việc và quyền lợi chính đáng của người lao động.',
      smetaP2: 'Cam kết tuyệt đối không sử dụng lao động trẻ em và không sử dụng lao động cưỡng bức dưới mọi hình thức.',
      auditTitle: 'Vượt qua chương trình đánh giá (Audit) thực tế của đối tác quốc tế:',
      qcProcessTitle: 'Quy trình kiểm soát chất lượng khép kín 5 bước (Từ nguyên liệu LAS đến thành phẩm)',
      qc1Lbl: 'Bước 1', qc1Txt: 'Kiểm soát nguyên liệu đầu vào (LAS)',
      qc2Lbl: 'Bước 2', qc2Txt: 'Nghiên cứu & chuẩn hóa công thức R&D',
      qc3Lbl: 'Bước 3', qc3Txt: 'Sản xuất trên dây chuyền tự động',
      qc4Lbl: 'Bước 4', qc4Txt: 'Kiểm định QA/QC tại phòng Lab',
      qc5Lbl: 'Bước 5', qc5Txt: 'Truy xuất lô hàng & Xuất xưởng',
      certTag: 'Chứng chỉ kiểm định & Đánh giá quốc tế',
      awardSectionTag: '05 • CÁC DANH HIỆU ĐẠT ĐƯỢC',
      awardTitle: 'Thương Hiệu Quốc Gia, Huân Chương Lao Động & Hàng Việt Nam Chất Lượng Cao',
      aw1Title: 'Thương Hiệu Quốc Gia',
      aw1Desc: 'Chứng nhận Vietnam Value uy tín cho dòng sản phẩm Bột giặt Vì Dân.',
      aw2Title: 'Huân Chương Lao Động',
      aw2Desc: 'Phần thưởng cao quý của Nhà nước ghi nhận đóng góp phát triển kinh tế – xã hội.',
      aw3Title: 'Giải Thưởng Sao Vàng Đất Việt',
      aw3Desc: 'Tôn vinh thương hiệu Việt tiêu biểu có năng lực cạnh tranh hội nhập quốc tế.',
      aw4Title: 'Hàng Việt Nam Chất Lượng Cao',
      aw4Desc: 'Liên tục được người tiêu dùng trên toàn quốc tín nhiệm bình chọn nhiều năm liền.',
      newsTag: 'TIN TỨC & SỰ KIỆN VICO',
      newsTitle: 'Hoạt Động Nổi Bật & Dấu Ấn Phát Triển Của Tập Đoàn VICO',
      newsReadMore: 'Đọc chi tiết →',
      connTag: 'KẾT NỐI HỢP TÁC CHIẾN LƯỢC',
      coopBadge: '★ MÔ HÌNH HỢP TÁC SẢN XUẤT CHIẾN LƯỢC',
      coopTitle: 'Hai Hình Thức Hợp Tác',
      coopSub: 'Chọn OEM hoặc ODM tùy theo nguồn lực và kế hoạch phát triển sản phẩm của Quý đối tác.',
      oemSub: 'Đối tác đã có công thức',
      odmSub: 'VICO phát triển sản phẩm cho đối tác',
      coopRow1Lbl: 'Đối tác cung cấp',
      coopRow2Lbl: 'VICO thực hiện',
      coopRow3Lbl: 'Phù hợp với',
      oemRow1Val: 'Công thức, tiêu chuẩn kỹ thuật và thiết kế bao bì',
      oemRow2Val: 'Sản xuất, kiểm định và đóng gói theo đúng yêu cầu',
      oemRow3Val: 'Thương hiệu đã có sản phẩm trên thị trường',
      odmRow1Val: 'Ý tưởng, phân khúc và mức giá mục tiêu',
      odmRow2Val: 'Đề xuất công thức R&D, làm mẫu thử, sản xuất hoàn chỉnh',
      odmRow3Val: 'Nhà phân phối, chuỗi siêu thị, thương hiệu mới',
      customTitle: 'Những Gì Đối Tác Có Thể Tùy Chỉnh',
      customSub: 'Mỗi đơn hàng được phát triển chuyên biệt theo phân khúc, thị trường và kênh bán của Quý đối tác.',
      cust1Title: 'Công thức',
      cust1Desc: 'Độ tạo bọt, khả năng tẩy rửa, chuyên biệt cho giặt tay hoặc giặt máy.',
      cust2Title: 'Mùi hương',
      cust2Desc: 'Chọn bộ hương có sẵn hoặc phối chế riêng theo mẫu yêu cầu của đối tác.',
      cust3Title: 'Bao bì',
      cust3Desc: 'Kiểu túi, chất liệu và thiết kế in ấn đồng bộ theo nhãn hiệu riêng.',
      cust4Title: 'Quy cách',
      cust4Desc: 'Khối lượng túi/chai và cách đóng thùng tối ưu cho từng kênh phân phối.',
      connTitle: 'Đồng Hành Phát Triển Bền Vững Cùng Tập Đoàn VICO',
      connDesc: 'VICO chào đón các tổ chức, thương hiệu, đối tác thương mại quốc tế và hệ thống phân phối có chung tầm nhìn chất lượng cùng trao đổi kế hoạch hợp tác dài hạn.',
      connAddrLbl: 'Trụ sở chính Công ty TNHH VICO',
      connAddrVal: 'Số 275, đường 208, Phường An Hải, TP. Hải Phòng',
      connHotlineLbl: 'Tổng đài tiếp nhận',
      connFormBadge: 'Ban Đối Ngoại & Kinh Doanh VICO',
      connFormTitle: 'Gửi Thông Tin Kết Nối Hợp Tác',
      connFormSub: 'Đội ngũ phụ trách mảng tương ứng tại VICO sẽ chủ động liên hệ trao đổi chi tiết trong vòng 24 giờ làm việc.',
      fNameLbl: 'Họ và tên đại diện *',
      fNamePh: 'VD: Nguyễn Văn A',
      fPhoneLbl: 'Số điện thoại liên hệ *',
      fPhonePh: '09xx xxx xxx',
      fCompLbl: 'Doanh nghiệp / Tổ chức / Khu vực',
      fCompPh: 'Tên công ty hoặc tỉnh/thành phố...',
      connScopeLbl: 'Mục đích kết nối hợp tác *',
      connOpt1: 'Hợp tác Sản xuất theo yêu cầu kỹ thuật',
      connOpt2: 'Hợp tác Phân phối khu vực',
      connOpt3: 'Hợp tác Xuất khẩu & Thương mại Quốc tế',
      connNoteLbl: 'Nội dung trao đổi dự kiến',
      connNotePh: 'Mô tả sơ bộ nhu cầu sản phẩm, thị trường mục tiêu hoặc quy mô hợp tác...',
      connSubmitBtn: 'Gửi Thông Tin Kết Nối Hợp Tác',
      footerCompany: 'CÔNG TY TNHH VICO',
      footerAbout: 'Tập đoàn sản xuất chất tẩy rửa & hóa mỹ phẩm hàng đầu Việt Nam từ 1994, vận hành 05 nhà máy đạt chuẩn ISO 9001 & ISO 14001.',
      footerContactTitle: 'Trụ sở & Liên hệ chính thức',
      footerAddr: '📍 Số 275, đường 208, Phường An Hải, TP. Hải Phòng',
      footerHotlineLbl: '📞 Hotline miễn cước:',
      footerLinksTitle: 'Danh mục chính',
      footerL1: '→ Giới thiệu Công ty VICO',
      footerL2: '→ Năng lực Sản xuất & 05 Nhà máy',
      footerL3: '→ Mảng Thị trường Nội địa & Xuất khẩu',
      footerL4: '→ Hệ thống Quản lý Chất lượng',
      footerL5: '→ Các Danh hiệu Đạt được',
      footerCopy: '© 2026 Công ty TNHH VICO. Bảo lưu mọi quyền.',
      footerNote: 'Cổng thông tin chính thức VICO Group',
      mobCall: '📞 Gọi Hotline',
      mobCap: '🏭 Năng lực SX',
      mobConnect: '🤝 Kết nối Hợp tác',
      // Dynamic strings
      zoomBtn: '🔍 Phóng to',
      zoomPackBtn: '🔍 Xem rõ bao bì',
      zoomFullBtn: '🔍 Phóng to toàn màn hình',
      btnDetail: 'Xem chi tiết & Chứng nhận',
      btnConnectShort: 'Kết nối',
      modalSafetyTitle: 'Cam kết An toàn & Kiểm định Chất lượng',
      modalVariantTitle: 'Quy cách đóng gói phổ biến',
      modalUsageTitle: 'Hướng dẫn sử dụng hiệu quả',
      modalCallBtn: 'Gọi Hotline 1800 558 829 (Điểm bán chính hãng)',
      modalConnectBtn: 'Kết nối hợp tác dòng sản phẩm này',
      regionNorth: 'Miền Bắc • Hải Phòng',
      regionSouth: 'Miền Nam • Bình Dương',
      sinceYear: 'Từ',
      capPrefix: 'Công suất:',
      viewOnMap: 'Xem trên bản đồ →',
      openGmaps: 'Chỉ đường Google Maps ↗',
      gmapsBtn: 'Chỉ Đường Google Maps',
      sendingTxt: 'Đang gửi thông tin...',
      errRateLimit: 'Bạn vừa gửi nhiều yêu cầu liên tiếp. Vui lòng chờ 1 phút để tránh spam.',
      errName: 'Vui lòng nhập Họ và tên hợp lệ.',
      errPhone: 'Số điện thoại chưa đúng định dạng (8–15 chữ số).',
      okTitle: '✅ Đã tiếp nhận thông tin kết nối thành công!',
      okSub: 'Thông tin của Quý đối tác đã được chuyển tới Ban Đối Ngoại & Kinh Doanh VICO. Chúng tôi sẽ phản hồi trong vòng 24 giờ làm việc.',
      okToast: 'Đã tiếp nhận thông tin kết nối hợp tác thành công!',
    },
    en: {
      pageTitle: 'VICO Group — Vietnam’s Leading Detergent & Home Care Manufacturing Group',
      headerSub: 'VICO Co., Ltd • 300,000+ tons/year',
      navAbout: 'About Us',
      navCapacity: 'Production Capacity',
      navMarket: 'Markets',
      navQuality: 'Quality & Standards',
      navAwards: 'Honors & Awards',
      ctaConnect: 'Partner With Us',
      heroBadge: '★ MARKET LEADER SINCE 1994 • WORLD-CLASS MANUFACTURING BENCHMARK',
      heroTitle: 'Vietnam’s Foremost Leader in Detergent & Home Care Manufacturing',
      heroSub: 'Over three decades setting industrial benchmarks with 05 modern plants exceeding 300,000 tons/year. VICO stands proudly as the trusted manufacturing powerhouse behind the world’s strictest corporate standards from the United States, Japan, Germany, Singapore, and Thailand — including P&G, Kao, Metro, Wilmar, and Toyota Tsusho.',
      heroHistoryLink: 'Explore Brand Ecosystem & Vision 2030 ▼',
      heroHistoryCloseLink: 'Collapse Detailed Profile ▲',
      heroPlantHeader: '★ ACTUAL FACILITIES OF VICO’S 05 MANUFACTURING PLANTS',
      heroCta1: 'Capability Profile',
      heroCta2: 'Partner With Us',
      stat1: 'Tons/year capacity',
      stat2Val: '05 Factories',
      stat2: 'Hai Phong & Binh Duong',
      stat3Val: '30+ Years',
      stat3: 'Since 1994 • ISO & GMP',
      stat4Val: '10+ Countries',
      stat4: 'USA, Japan, Australia, EU...',
      partnersTag: '★ NO. 1 MANUFACTURING CREDENTIALS IN VIETNAM',
      partnersTitle: 'Trusted Strategic Manufacturer for Global Corporations from the USA, Japan, Germany, Singapore & Thailand',
      filmBadge: '★ CORPORATE HERITAGE FILM • SINCE 1994',
      filmTitle: 'The History & Growth Journey of VICO Co., Ltd',
      filmDesc: 'Explore over three decades of pioneering excellence in Vietnam’s detergent & home care industry — from our foundation in 1994 to an integrated ecosystem of 05 modern plants serving global markets.',
      filmPt1: 'Milestones from our Sao Bien origins (1994) to Vietnam’s leading VICO Group.',
      filmPt2: 'Inside our automated production lines and sustainable corporate culture.',
      filmPt3: 'Proven strategic manufacturing capabilities trusted by global multinationals.',
      filmPlayBtn: '▶ Play Video Now',
      filmYtBtn: 'Watch on YouTube ↗',
      filmBarTitle: '★ VICO GROUP • CORPORATE HISTORY FILM',
      filmPlayHint: 'Click to play VICO Group corporate film',
      qmsImgTag: 'ISO • GMP ASEAN • SMETA • Global Partner Standards',
      strengthsTag: '01 • ABOUT VICO GROUP',
      strengthsTitle: '5 Core Pillars Behind VICO’s Industry Leadership',
      strengthsSub: 'Three decades of industrial excellence establishing VICO as a trusted partner for Vietnamese families and global enterprises.',
      histAccordionTag: '★ CORPORATE PROFILE • EXPLORE MORE',
      histAccordionTitle: '30+ Years of Heritage, Owned Brand Portfolio & Vision 2030',
      histAccordionSub: 'From our founding in 1994 to sustained double-digit annual growth, nationwide coverage across all 63 provinces, and global expansion.',
      histOpenBtn: 'Expand Full Profile ▼',
      histCloseBtn: 'Collapse ▲',
      histStoryTag: 'CORPORATE HERITAGE & GROWTH JOURNEY',
      histStoryTitle: 'Over Three Decades of Pioneering Leadership — From Sao Bien (1994) to Vietnam’s Leading VICO Group',
      histP1: 'Founded in 1994 under the name Sao Bien and officially renamed VICO Co., Ltd in 1997, VICO specializes in manufacturing and trading detergents, cosmetics, home care products, and industrial specialty chemicals. Through more than 30 years of continuous innovation, VICO has risen to become Vietnam’s foremost enterprise conquering international markets.',
      histP2: 'Beyond earning the trust of global multinationals with strict manufacturing compliance, VICO consistently achieves double-digit annual growth, distributes across all 63 provinces and cities of Vietnam, and owns a rich portfolio of household and personal care brands.',
      histKpi1Val: 'Double-Digit Growth',
      histKpi1Desc: 'Consistent double-digit annual growth sustained across more than three decades.',
      histKpi2Val: 'All 63 Provinces',
      histKpi2Desc: 'Nationwide retail and distribution footprint covering every province in Vietnam.',
      histKpi3Val: '1994 → 2026',
      histKpi3Desc: '30+ years of technological modernization, upstream integration, and global reach.',
      histTimelineTitle: 'Key Corporate Milestones (1994 – 2022)',
      histBrandsTag: 'DIVERSE OWNED BRAND ECOSYSTEM',
      histBrandsTitle: 'Portfolio of Renowned Consumer Brands Owned by VICO',
      histVisionTitle: 'Vision, Mission & Strategic Goals Toward 2030',
      capTag: '02 • PRODUCTION CAPACITY',
      capTitle: '05 Modern Manufacturing Plants — Over 300,000 Tons/Year Total Capacity',
      capDesc: 'Synchronized advanced production lines across two strategic hubs in Hai Phong & Binh Duong, vertically integrated from LAS surfactant raw material to finished goods.',
      capInfoTag: 'Total System Capacity Overview',
      chemPlantTag: 'Actual Facility — VICO Chemical Plant, Hai Phong',
      chemPlantCaption: 'Lot CN2-01, Nam Dinh Vu IP, Hai Phong City • In-house LAS surfactant manufacturing at 28,000 tons/year.',
      realPlantsTag: 'Actual Photos of Our 05 Factories',
      clickToZoom: 'Click image to zoom',
      hubNorthTag: 'Northern Industrial Cluster',
      hubNorthTitle: '04 Factories in Hai Phong City',
      hubNorthDesc: 'Direct access to Hai Phong International Seaport & Nam Dinh Vu IP — optimizing global exports and Northern supply.',
      hubSouthTag: 'Southern Industrial Hub',
      hubSouthTitle: 'VICO South Plant (VSIP II-A)',
      hubSouthDesc: '30,000 m² facility in Binh Duong with 99,000 tons/year capacity serving Southern Vietnam and international export routes.',
      mapTag: 'MANUFACTURING INFRASTRUCTURE MAP',
      mapTitle: 'Interactive Map of VICO’s 05 Factories Nationwide',
      mapDesc: 'Click any factory card to locate it on the map or open Google Maps directions.',
      mapBtnNorth: '4 Hai Phong Factories (North)',
      mapBtnSouth: 'VICO South Plant (Binh Duong)',
      mapBtnSat: 'Satellite View',
      mapBtnRoad: 'Street View',
      sovereignty: '★ Hoang Sa & Truong Sa Archipelagos Belong to Vietnam',
      marketTag: '03 • MARKETS',
      marketTitle: 'Domestic Market Leadership & Global Export Footprint',
      marketDesc: 'Two commercial pillars working in tandem: trusted household brands across Vietnam and export-grade manufacturing reaching over 10 countries.',
      tabDomestic: '🇻🇳 Domestic Market',
      tabExport: '🌏 International & Export',
      catAll: 'All Products (15)',
      catPowder: 'Detergent Powder',
      catLiquid: 'Liquid Detergent',
      catDish: 'Dishwashing Liquid',
      catHome: 'Home Care',
      prodSearchPh: 'Search Vi Dan, VICO 5S, VF Baby, Lemon...',
      emptyTitle: 'No matching products found',
      emptyDesc: 'Please try another keyword or view the full range of authentic VICO products.',
      emptyReset: 'View All Products',
      familyTag: 'TRUSTED BY MILLIONS OF FAMILIES',
      familyTitle: 'Gentle on Hands — Eco-Friendly Formulas',
      familyDesc: 'VICO’s new-generation dishwashing and laundry liquids prioritize biodegradable natural extracts (Lemon, Ginger & Cinnamon), strictly verified by our international-standard laboratory.',
      exportTag: 'GLOBAL EXPORT • 10+ COUNTRIES & TERRITORIES',
      exportTitle: 'Meeting Strict International Standards Across Demanding Markets',
      exportDesc: 'Products manufactured at VICO facilities have established a strong presence in strict-compliance markets including Japan, Australia, Singapore, Taiwan, as well as Asia, the Middle East, and Africa.',
      exportShowcaseTitle: 'Featured Export Products Manufactured at VICO Plants',
      exportShowcaseDesc: 'Actual products formulated, tested, and exported from VICO facilities for international markets. Click any item to zoom packaging details.',
      qualTag: '04 • FACTORY STANDARDS & QUALITY MANAGEMENT',
      qualTitle: 'VICO Factory Standards & Quality Management System',
      qualDesc: 'All 05 VICO plants operate under international manufacturing hygiene, occupational safety (EHS), and SMETA ethical standards — consistently passing stringent audits by P&G, Toyota Tsusho, and MM Mega Market.',
      tabFactoryStd: '🏭 International Factory Standards',
      tabQaSmeta: '🛡️ Quality Management & SMETA',
      fstd1Tag: '01 • AUTOMATED INFRASTRUCTURE',
      fstd1Title: 'Modern Closed-Loop Automated Production Lines',
      fstd1Desc: 'Large-scale industrial infrastructure equipped with automated mixing, filling, and packaging lines to minimize manual handling and ensure batch-to-batch uniformity.',
      fstd2Tag: '02 • FOREIGN MATTER CONTROL',
      fstd2Title: 'Plant Hygiene, Dust & Foreign Matter Control',
      fstd2Desc: 'Strict 5S housekeeping and Foreign Matter Control protocols implemented end-to-end from raw material intake to finished product packaging.',
      fstd3Tag: '03 • ACCESS & SANITATION PROTOCOL',
      fstd3Title: 'Rigorous Sanitation, Safety & Access Control',
      fstd3Desc: 'Clear zoning between clean and utility areas; all staff and visitors adhere strictly to protective gear, sanitization, and entry protocols aligned with GMP ASEAN.',
      fstd4Tag: '04 • WORKPLACE STANDARDS & EHS',
      fstd4Title: 'Exemplary Workplace Environment & EHS Safety',
      fstd4Desc: 'Well-ventilated workspaces, fire safety, EHS occupational protection, and comprehensive employee welfare programs including union meal initiatives.',
      fstdImg1Tag: 'Automated Lines • QA Lab • Multinational-Grade Warehousing',
      fstdImg2Tag: 'Workplace Standards & Employee Welfare at VICO',
      iso1Title: 'Quality Management System',
      iso1Desc: 'Continuously certified since 2002 (2000 → 2008 → 2015), standardizing processes for consistent batch quality.',
      iso2Title: 'Environmental Management System',
      iso2Desc: 'Certified since 2019 — green production complying with environmental regulations and sustainability goals.',
      iso3Title: 'Good Manufacturing Practice (Since 2021)',
      iso3Desc: 'GMP ASEAN certified since 2021 alongside TISI (Thailand) certification for international export lines.',
      iso4Title: 'Ethical Trade & Social Compliance',
      iso4Desc: 'Internationally recognized social audit framework verifying fair labor, safety, and business ethics.',
      smetaTitle: 'International Social Responsibility & Ethical Trade Commitment',
      smetaP1: 'Full compliance with labor regulations covering fair wages, social insurance, working hours, and employee rights.',
      smetaP2: 'Strict zero-tolerance commitment against child labor and forced labor in any form across all operations.',
      auditTitle: 'Verified by real-world global partner compliance audits:',
      qcProcessTitle: 'Closed-Loop 5-Step Quality Control Process (From LAS Raw Material to Dispatch)',
      qc1Lbl: 'Step 1', qc1Txt: 'Raw material inspection (in-house LAS)',
      qc2Lbl: 'Step 2', qc2Txt: 'R&D formulation & specification lock',
      qc3Lbl: 'Step 3', qc3Txt: 'Automated closed-loop manufacturing',
      qc4Lbl: 'Step 4', qc4Txt: 'In-house QA/QC laboratory verification',
      qc5Lbl: 'Step 5', qc5Txt: 'Batch traceability & final dispatch',
      certTag: 'Quality Certifications & International Recognition',
      awardSectionTag: '05 • HONORS & AWARDS',
      awardTitle: 'Vietnam National Brand, Labor Medal & High-Quality Vietnamese Goods',
      aw1Title: 'Vietnam National Brand',
      aw1Desc: 'Prestigious Vietnam Value recognition awarded to Vi Dan Detergent Powder.',
      aw2Title: 'State Labor Medal',
      aw2Desc: 'National honor recognizing VICO’s outstanding socio-economic contributions.',
      aw3Title: 'Vietnam Gold Star Award',
      aw3Desc: 'Honoring top Vietnamese brands with strong international competitiveness.',
      aw4Title: 'High-Quality Vietnamese Goods',
      aw4Desc: 'Consistently voted by consumers nationwide for decades of trusted quality.',
      newsTag: 'VICO NEWS & EVENTS',
      newsTitle: 'Corporate Highlights & Milestones at VICO Group',
      newsReadMore: 'Read Full Article →',
      connTag: 'STRATEGIC PARTNERSHIP',
      coopBadge: '★ STRATEGIC MANUFACTURING MODELS',
      coopTitle: 'Two Partnership Models',
      coopSub: 'Choose OEM or ODM depending on your existing assets and product development roadmap.',
      oemSub: 'You already have the formula',
      odmSub: 'VICO develops the product for you',
      coopRow1Lbl: 'Partner provides',
      coopRow2Lbl: 'VICO executes',
      coopRow3Lbl: 'Best suited for',
      oemRow1Val: 'Formula, technical specifications, and packaging design',
      oemRow2Val: 'Manufacturing, lab testing, and packaging to exact standards',
      oemRow3Val: 'Established brands with existing market products',
      odmRow1Val: 'Concept, target segment, and target price point',
      odmRow2Val: 'R&D formula proposal, prototyping, and full-scale production',
      odmRow3Val: 'Distributors, supermarket chains, and emerging brands',
      customTitle: 'What You Can Customize',
      customSub: 'Every order is tailored to your exact market segment, regional standards, and sales channel.',
      cust1Title: 'Formula',
      cust1Desc: 'Foam level, cleaning power, and specialized blends for hand or machine wash.',
      cust2Title: 'Fragrance',
      cust2Desc: 'Select from proven scent libraries or custom-blend to your sample.',
      cust3Title: 'Packaging',
      cust3Desc: 'Pouch/bottle styles, film materials, and bespoke brand printing.',
      cust4Title: 'Pack Specifications',
      cust4Desc: 'Net weight formats and master carton packing optimized per channel.',
      connTitle: 'Building Long-Term Sustainable Growth With VICO Group',
      connDesc: 'VICO welcomes corporations, brand owners, international trade partners, and regional distribution networks sharing our commitment to quality to initiate strategic discussions.',
      connAddrLbl: 'VICO Co., Ltd Headquarters',
      connAddrVal: 'No. 275, Road 208, An Hai Ward, Hai Phong City, Vietnam',
      connHotlineLbl: 'Official Hotline',
      connFormBadge: 'VICO Corporate Relations & Business Division',
      connFormTitle: 'Initiate a Strategic Partnership Inquiry',
      connFormSub: 'Our dedicated division at VICO will review and respond within 24 business hours.',
      fNameLbl: 'Representative Full Name *',
      fNamePh: 'e.g. John Nguyen',
      fPhoneLbl: 'Contact Phone Number *',
      fPhonePh: '+84 9xx xxx xxx',
      fCompLbl: 'Company / Organization / Region',
      fCompPh: 'Company name or province/country...',
      connScopeLbl: 'Partnership Scope *',
      connOpt1: 'Technical Specification Manufacturing Partnership',
      connOpt2: 'Regional Distribution Partnership',
      connOpt3: 'Export & International Trade Partnership',
      connNoteLbl: 'Proposed Discussion Overview',
      connNotePh: 'Briefly share your product category, target market, or collaboration scale...',
      connSubmitBtn: 'Submit Partnership Inquiry',
      footerCompany: 'VICO CO., LTD (VICO GROUP)',
      footerAbout: 'Vietnam’s leading detergent & home care manufacturing group since 1994, operating 05 ISO 9001 & ISO 14001 certified factories.',
      footerContactTitle: 'Headquarters & Official Contact',
      footerAddr: '📍 No. 275, Road 208, An Hai Ward, Hai Phong City, Vietnam',
      footerHotlineLbl: '📞 Toll-Free Hotline:',
      footerLinksTitle: 'Main Sections',
      footerL1: '→ About VICO Group',
      footerL2: '→ Production Capacity & 05 Factories',
      footerL3: '→ Domestic & Export Markets',
      footerL4: '→ Quality Management System',
      footerL5: '→ Honors & Awards',
      footerCopy: '© 2026 VICO Co., Ltd. All rights reserved.',
      footerNote: 'VICO Group Official Portal',
      mobCall: '📞 Hotline',
      mobCap: '🏭 Capacity',
      mobConnect: '🤝 Partner',
      // Dynamic strings
      zoomBtn: '🔍 Zoom',
      zoomPackBtn: '🔍 Zoom Packaging',
      zoomFullBtn: '🔍 Fullscreen Zoom',
      btnDetail: 'Details & Certifications',
      btnConnectShort: 'Connect',
      modalSafetyTitle: 'Safety & Quality Assurance',
      modalVariantTitle: 'Available Pack Sizes',
      modalUsageTitle: 'Usage Instructions',
      modalCallBtn: 'Call Hotline 1800 558 829 (Where to Buy)',
      modalConnectBtn: 'Inquire About This Product Line',
      regionNorth: 'North • Hai Phong',
      regionSouth: 'South • Binh Duong',
      sinceYear: 'Since',
      capPrefix: 'Capacity:',
      viewOnMap: 'Locate on map →',
      openGmaps: 'Google Maps Directions ↗',
      gmapsBtn: 'Google Maps Directions',
      sendingTxt: 'Submitting inquiry...',
      errRateLimit: 'Too many requests in a short time. Please wait 1 minute.',
      errName: 'Please enter a valid representative name.',
      errPhone: 'Please enter a valid phone number (8–15 digits).',
      okTitle: '✅ Partnership inquiry received successfully!',
      okSub: 'Your inquiry has been routed to VICO Corporate Relations & Business Division. Our team will respond within 24 business hours.',
      okToast: 'Partnership inquiry submitted successfully!',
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

    updateHeroSlideCaption();
    updateMarketSlideCaption();
    renderPartners();
    renderCoreStrengths();
    renderBrandEcosystem();
    updateHistoryToggleLabel();
    renderCapacityCategories();
    renderExportSection();
    renderProducts();
    renderNewsSection();
    renderFactoryListAndPopups();
  }

  // ----- 4. HERO FACTORY SLIDER & MARKET PRODUCT SLIDER -----
  function updateHeroSlideCaption() {
    const slides = DATA.heroFactorySlides;
    const slide = slides[currentSlideIdx];
    const imgEl = document.getElementById('hero-slide-img');
    const capEl = document.getElementById('hero-slide-caption');
    if (!slide) return;
    const caption = currentLang === 'en' ? slide.captionEn : slide.caption;
    if (imgEl) imgEl.alt = caption;
    if (capEl) capEl.textContent = caption;
  }

  function initHeroSlider() {
    const slides = DATA.heroFactorySlides;
    const imgEl = document.getElementById('hero-slide-img');
    const dotsEl = document.getElementById('hero-slide-dots');
    if (!imgEl || !dotsEl) return;

    function showSlide(idx) {
      currentSlideIdx = (idx + slides.length) % slides.length;
      imgEl.src = slides[currentSlideIdx].img;
      updateHeroSlideCaption();
      dotsEl.innerHTML = slides
        .map((_, i) => `<button data-idx="${i}" class="h-2 rounded-full transition-all ${i === currentSlideIdx ? 'w-7 bg-amber-400' : 'w-2 bg-white/40 hover:bg-white/75'}" aria-label="Factory Slide ${i + 1}"></button>`)
        .join('');
      dotsEl.querySelectorAll('button').forEach((b) => {
        b.addEventListener('click', () => { showSlide(Number(b.getAttribute('data-idx'))); resetTimer(); });
      });
    }

    function resetTimer() {
      clearInterval(slideTimer);
      slideTimer = setInterval(() => showSlide(currentSlideIdx + 1), 5000);
    }

    imgEl.addEventListener('click', () => {
      const s = slides[currentSlideIdx];
      openLightbox(s.img, currentLang === 'en' ? s.captionEn : s.caption);
    });
    document.getElementById('hero-prev')?.addEventListener('click', () => { showSlide(currentSlideIdx - 1); resetTimer(); });
    document.getElementById('hero-next')?.addEventListener('click', () => { showSlide(currentSlideIdx + 1); resetTimer(); });

    showSlide(0);
    resetTimer();
  }

  function updateMarketSlideCaption() {
    const slide = DATA.heroSlides[marketSlideIdx];
    const imgEl = document.getElementById('market-slide-img');
    const capEl = document.getElementById('market-slide-caption');
    if (!slide) return;
    const caption = currentLang === 'en' ? slide.captionEn : slide.caption;
    if (imgEl) imgEl.alt = caption;
    if (capEl) capEl.textContent = caption;
  }

  function initMarketSlider() {
    const slides = DATA.heroSlides;
    const imgEl = document.getElementById('market-slide-img');
    const dotsEl = document.getElementById('market-slide-dots');
    if (!imgEl || !dotsEl) return;

    function showSlide(idx) {
      marketSlideIdx = (idx + slides.length) % slides.length;
      imgEl.src = slides[marketSlideIdx].img;
      updateMarketSlideCaption();
      dotsEl.innerHTML = slides
        .map((_, i) => `<button data-idx="${i}" class="h-2 rounded-full transition-all ${i === marketSlideIdx ? 'w-7 bg-cyan-400' : 'w-2 bg-white/40 hover:bg-white/75'}" aria-label="Product Slide ${i + 1}"></button>`)
        .join('');
      dotsEl.querySelectorAll('button').forEach((b) => {
        b.addEventListener('click', () => { showSlide(Number(b.getAttribute('data-idx'))); resetTimer(); });
      });
    }

    function resetTimer() {
      clearInterval(marketSlideTimer);
      marketSlideTimer = setInterval(() => showSlide(marketSlideIdx + 1), 4500);
    }

    document.getElementById('market-prev')?.addEventListener('click', () => { showSlide(marketSlideIdx - 1); resetTimer(); });
    document.getElementById('market-next')?.addEventListener('click', () => { showSlide(marketSlideIdx + 1); resetTimer(); });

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

  // ----- 6. RENDER ĐỐI TÁC, 5 ƯU ĐIỂM, CÔNG SUẤT & XUẤT KHẨU -----
  function renderPartners() {
    const el = document.getElementById('partners-logo-bar');
    if (!el) return;
    const isEn = currentLang === 'en';
    el.innerHTML = DATA.partners
      .map(
        (p) => `
      <div class="bg-gradient-to-b from-white to-amber-50/30 border-2 border-amber-200/80 rounded-2xl p-5 sm:p-6 flex flex-col items-center justify-between shadow-md hover:shadow-xl hover:border-amber-400 hover:-translate-y-1 transition" title="${escapeHtml(p.name)}">
        <div class="h-20 sm:h-24 w-full flex items-center justify-center mb-3">
          <img src="${p.img}" alt="${escapeHtml(p.name)}" class="max-h-full max-w-full object-contain scale-105" loading="lazy" />
        </div>
        <div class="text-center">
          <div class="text-xs sm:text-sm font-extrabold text-[#0b2447] leading-snug">${escapeHtml(p.name)}</div>
          <span class="inline-block mt-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-800 bg-amber-100/80 border border-amber-200 px-3 py-0.5 rounded-full">${escapeHtml(isEn ? p.countryEn : p.country)}</span>
        </div>
      </div>`
      )
      .join('');
  }

  function renderCoreStrengths() {
    const el = document.getElementById('core-strengths-grid');
    if (!el) return;
    const isEn = currentLang === 'en';
    el.innerHTML = DATA.coreStrengths
      .map(
        (s) => `
      <div class="bg-white border border-sky-100 rounded-2xl p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition flex flex-col">
        <div class="flex items-center justify-between mb-3">
          <span class="w-11 h-11 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-2xl">${s.icon}</span>
          <span class="text-xs font-black text-sky-400">${s.num}</span>
        </div>
        <h3 class="text-base font-extrabold text-[#0c2d57] vn-safe-heading mb-2">${escapeHtml(isEn ? s.titleEn : s.title)}</h3>
        <p class="text-xs text-slate-600 leading-relaxed flex-1">${escapeHtml(isEn ? s.descEn : s.desc)}</p>
      </div>`
      )
      .join('');
  }

  function renderBrandEcosystem() {
    const el = document.getElementById('brand-ecosystem-grid');
    if (!el) return;
    const isEn = currentLang === 'en';
    el.innerHTML = DATA.brandEcosystem
      .map(
        (b) => `
      <div class="bg-[#f8fbff] border border-sky-200 rounded-2xl p-4 shadow-sm hover:shadow-md transition flex flex-col">
        <div class="flex items-center gap-2 mb-2">
          <span class="text-xl">${b.icon}</span>
          <h5 class="text-sm font-black text-[#0b2447] vn-safe-heading">${escapeHtml(isEn ? b.groupEn : b.group)}</h5>
        </div>
        <p class="text-xs text-slate-600 leading-relaxed flex-1">${escapeHtml(isEn ? b.brandsEn : b.brands)}</p>
      </div>`
      )
      .join('');
  }

  let isHistoryOpen = false;
  function updateHistoryToggleLabel() {
    const heroBtn = document.getElementById('btn-hero-history');
    if (heroBtn) heroBtn.textContent = isHistoryOpen ? t('heroHistoryCloseLink') : t('heroHistoryLink');
  }

  function initHistoryAccordion() {
    const panel = document.getElementById('history-panel');
    const heroBtn = document.getElementById('btn-hero-history');
    const closeTop = document.getElementById('btn-close-history');
    const closeBottom = document.getElementById('btn-close-history-bottom');
    if (!heroBtn || !panel) return;

    function setHistoryState(open) {
      isHistoryOpen = open;
      panel.classList.toggle('hidden', !isHistoryOpen);
      heroBtn.setAttribute('aria-expanded', String(isHistoryOpen));
      updateHistoryToggleLabel();
      if (isHistoryOpen) bindZoomButtons(panel);
    }

    heroBtn.addEventListener('click', () => setHistoryState(!isHistoryOpen));
    closeTop?.addEventListener('click', () => setHistoryState(false));
    closeBottom?.addEventListener('click', () => setHistoryState(false));
  }

  function renderCapacityCategories() {
    const catEl = document.getElementById('oem-categories-grid');
    if (!catEl) return;
    const isEn = currentLang === 'en';
    catEl.innerHTML = DATA.oemCategories
      .map(
        (item, idx) => `
      <div class="bg-white border border-sky-200 rounded-2xl p-4 shadow-sm hover:shadow-md transition">
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <span class="text-[11px] font-extrabold uppercase tracking-wider text-[#0e4da4]">0${idx + 1}</span>
          <span class="text-[11px] font-bold bg-sky-100 text-[#0e4da4] px-2.5 py-0.5 rounded-full">${escapeHtml(isEn ? item.capEn : item.cap)}</span>
        </div>
        <h4 class="text-base font-extrabold text-[#0c2d57] vn-safe-heading mb-1">${escapeHtml(isEn ? item.titleEn : item.title)}</h4>
        <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(isEn ? item.descEn : item.desc)}</p>
      </div>`
      )
      .join('');
  }

  function renderExportSection() {
    const isEn = currentLang === 'en';
    const chipsEl = document.getElementById('export-markets-chips');
    if (chipsEl) {
      chipsEl.innerHTML = DATA.exportMarkets
        .map((m) => `<span class="bg-white border border-sky-200 text-[#0c2d57] text-xs font-bold px-3.5 py-1.5 rounded-full shadow-sm">🌐 ${escapeHtml(isEn ? m.en : m.vi)}</span>`)
        .join('');
    }

    const showcaseEl = document.getElementById('oem-showcase-grid');
    if (showcaseEl) {
      showcaseEl.innerHTML = DATA.oemShowcase
        .map((item) => {
          const name = isEn ? item.nameEn : item.name;
          const market = isEn ? item.marketEn : item.market;
          return `
        <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden text-slate-900 shadow-sm hover:shadow-xl hover:-translate-y-1 transition flex flex-col group">
          <div data-zoom-img="${item.img}" data-zoom-cap="${escapeHtml(name)} — ${escapeHtml(market)}" class="btn-zoom-img cursor-zoom-in relative h-72 sm:h-80 w-full bg-white flex items-center justify-center overflow-hidden border-b border-slate-100">
            <img src="${item.img}" alt="${escapeHtml(name)}" class="w-full h-full object-contain group-hover:scale-105 transition duration-300" loading="lazy" />
            <span class="absolute bottom-2.5 right-2.5 bg-slate-900/75 text-white text-[11px] font-bold px-2.5 py-1 rounded-full backdrop-blur">${t('zoomBtn')}</span>
          </div>
          <div class="p-4 text-center">
            <div class="text-sm font-extrabold text-slate-900 leading-snug">${escapeHtml(name)}</div>
            <div class="text-xs font-semibold text-[#0e4da4] mt-1">${escapeHtml(market)}</div>
          </div>
        </div>`;
        })
        .join('');
      bindZoomButtons(showcaseEl);
    }
  }

  // ----- 7. TAB MẢNG THỊ TRƯỜNG & TAB MỤC 4 CHẤT LƯỢNG -----
  function initQualityTabs() {
    const btns = document.querySelectorAll('.qual-tab-btn');
    const p1 = document.getElementById('panel-factory-std');
    const p2 = document.getElementById('panel-qa-smeta');
    if (!btns.length || !p1 || !p2) return;

    function setQualTab(tab) {
      btns.forEach((b) => {
        const active = b.getAttribute('data-qual-tab') === tab;
        b.classList.toggle('bg-[#0b2447]', active);
        b.classList.toggle('text-white', active);
        b.classList.toggle('shadow', active);
        b.classList.toggle('text-slate-700', !active);
      });
      p1.classList.toggle('hidden', tab !== 'factory-std');
      p2.classList.toggle('hidden', tab !== 'qa-smeta');
    }

    btns.forEach((b) => b.addEventListener('click', () => setQualTab(b.getAttribute('data-qual-tab'))));
    setQualTab('factory-std');
  }

  function initMarketTabs() {
    const btns = document.querySelectorAll('.market-tab-btn');
    const domPanel = document.getElementById('panel-domestic');
    const expPanel = document.getElementById('panel-export');

    function setTab(tab) {
      currentMarketTab = tab;
      btns.forEach((b) => {
        const active = b.getAttribute('data-market-tab') === tab;
        b.classList.toggle('bg-[#0e4da4]', active);
        b.classList.toggle('text-white', active);
        b.classList.toggle('shadow', active);
        b.classList.toggle('text-slate-700', !active);
      });
      domPanel?.classList.toggle('hidden', tab !== 'domestic');
      expPanel?.classList.toggle('hidden', tab !== 'export');
    }

    btns.forEach((b) => b.addEventListener('click', () => setTab(b.getAttribute('data-market-tab'))));
    setTab('domestic');
  }

  // ----- 8. RENDER SẢN PHẨM NỘI ĐỊA & MODAL -----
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
          <span class="absolute top-2.5 left-2.5 text-[11px] font-extrabold uppercase bg-[#0c2d57]/90 text-white px-2.5 py-1 rounded-full shadow-sm backdrop-blur">${escapeHtml(catLbl)}</span>
          <span class="absolute top-2.5 right-2.5 text-[11px] font-bold bg-emerald-50/95 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full">✓ ${escapeHtml(badge)}</span>
          <span class="absolute bottom-2.5 right-2.5 bg-slate-900/70 text-white text-[11px] font-bold px-2.5 py-1 rounded-full opacity-90 group-hover:opacity-100 transition">${t('zoomPackBtn')}</span>
        </div>
        <div class="p-5 flex-1 flex flex-col justify-between">
          <div>
            <div class="text-[11px] font-extrabold uppercase tracking-wider text-[#0e4da4]">${escapeHtml(p.brand)}</div>
            <h3 class="text-lg font-extrabold text-slate-900 vn-safe-heading mt-0.5 mb-2">${escapeHtml(name)}</h3>
            <p class="text-xs sm:text-sm text-slate-600 leading-relaxed mb-3">${escapeHtml(desc)}</p>
            <ul class="space-y-1 mb-4">
              ${safety.slice(0, 2).map((s) => `<li class="text-xs text-slate-700 flex items-start gap-1.5"><span class="text-emerald-600 font-bold">✓</span><span>${escapeHtml(s)}</span></li>`).join('')}
            </ul>
          </div>
          <div class="flex items-center gap-2 pt-3 border-t border-slate-100">
            <button data-product-id="${p.id}" class="btn-product-detail flex-1 bg-[#0c2d57] hover:bg-[#0e4da4] text-white text-xs sm:text-sm font-bold py-2.5 px-3 rounded-xl transition">
              ${t('btnDetail')}
            </button>
            <a href="#connect-section" class="text-xs font-bold text-[#0e4da4] bg-sky-50 hover:bg-sky-100 px-3 py-2.5 rounded-xl border border-sky-200 transition">
              ${t('btnConnectShort')}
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
          <h3 class="text-2xl font-black text-[#0c2d57] vn-safe-heading mt-3">${escapeHtml(name)}</h3>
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
          <a href="tel:${DATA.contact.hotlineRaw}" class="flex-1 text-center bg-[#0e4da4] hover:bg-blue-800 text-white font-semibold py-3 px-4 rounded-xl transition">
            ${t('modalCallBtn')}
          </a>
          <a href="#connect-section" onclick="document.getElementById('product-modal').classList.add('hidden')" class="flex-1 text-center bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold py-3 px-4 rounded-xl transition">
            ${t('modalConnectBtn')}
          </a>
        </div>
      </div>`;
    modal.classList.remove('hidden');
    bindZoomButtons(body);
  }

  // ----- 9. BẢN ĐỒ 05 NHÀ MÁY -----
  function getFactoryPopupHtml(f) {
    const isEn = currentLang === 'en';
    const name = isEn ? f.nameEn : f.name;
    const cap = isEn ? f.capacityEn : f.capacity;
    const addr = isEn ? f.addressEn : f.address;
    const imgHtml = f.img
      ? `<img src="${escapeHtml(f.img)}" alt="${escapeHtml(name)}" style="width:100%;height:118px;object-fit:cover;border-radius:10px;margin-bottom:8px;border:1px solid #e2e8f0;" />`
      : '';
    return `
      <div style="min-width:230px;max-width:260px;font-family:'Be Vietnam Pro',sans-serif;">
        ${imgHtml}
        <div style="font-weight:800;color:#0c2d57;font-size:14px;margin-bottom:4px;">${escapeHtml(name)}</div>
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
      <div data-factory-id="${f.id}" class="factory-card cursor-pointer bg-white border border-sky-100 hover:border-[#0e4da4] rounded-2xl p-4 transition shadow-sm">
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
          <span class="text-xs font-semibold text-[#0e4da4]">${t('viewOnMap')}</span>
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

  // ----- 10. TIN TỨC & SỰ KIỆN VICO + TẢI DỮ LIỆU ĐỘNG CÓ FALLBACK (Lớp 13) -----
  function renderNewsSection() {
    const grid = document.getElementById('news-grid');
    if (!grid) return;
    const isEn = currentLang === 'en';
    if (!dynamicNews.length) {
      grid.innerHTML = `<div class="col-span-full text-center text-sm text-slate-500 py-8">Đang cập nhật tin tức...</div>`;
      return;
    }

    grid.innerHTML = dynamicNews
      .map((n) => {
        const cat = isEn ? (n.category_en || n.category_vi) : n.category_vi;
        const title = isEn ? (n.title_en || n.title_vi) : n.title_vi;
        const summary = isEn ? (n.summary_en || n.summary_vi) : n.summary_vi;
        const dateStr = n.published_at ? new Date(n.published_at).toLocaleDateString(isEn ? 'en-GB' : 'vi-VN') : '';
        return `
      <article class="bg-white rounded-3xl border border-sky-100 shadow-sm hover:shadow-xl transition overflow-hidden flex flex-col group">
        <div class="h-52 w-full bg-slate-100 overflow-hidden relative">
          <img src="${escapeHtml(n.cover_image_url || './assets/factory/capacity-2.jpg')}" alt="${escapeHtml(title)}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" loading="lazy" />
          <span class="absolute top-3 left-3 text-[11px] font-extrabold uppercase bg-[#0b2447]/90 text-amber-300 px-3 py-1 rounded-full">${escapeHtml(cat)}</span>
        </div>
        <div class="p-6 flex-1 flex flex-col justify-between">
          <div>
            <div class="text-xs font-semibold text-slate-400 mb-1.5">${escapeHtml(dateStr)}</div>
            <h3 class="text-lg font-black text-[#0b2447] vn-safe-heading mb-2 leading-snug">${escapeHtml(title)}</h3>
            <p class="text-xs sm:text-sm text-slate-600 leading-relaxed mb-4">${escapeHtml(summary)}</p>
          </div>
          <button data-news-id="${escapeHtml(n.id)}" class="btn-read-news text-left text-xs sm:text-sm font-extrabold text-[#0e4da4] hover:text-amber-700 transition">
            ${t('newsReadMore')}
          </button>
        </div>
      </article>`;
      })
      .join('');

    grid.querySelectorAll('.btn-read-news').forEach((btn) => {
      btn.addEventListener('click', () => openNewsModal(btn.getAttribute('data-news-id')));
    });
  }

  function openNewsModal(id) {
    const item = dynamicNews.find((x) => String(x.id) === String(id));
    const modal = document.getElementById('news-modal');
    const body = document.getElementById('news-modal-body');
    if (!item || !modal || !body) return;
    const isEn = currentLang === 'en';
    const cat = isEn ? (item.category_en || item.category_vi) : item.category_vi;
    const title = isEn ? (item.title_en || item.title_vi) : item.title_vi;
    const content = isEn ? (item.content_en || item.content_vi) : item.content_vi;
    const dateStr = item.published_at ? new Date(item.published_at).toLocaleDateString(isEn ? 'en-GB' : 'vi-VN') : '';
    const paragraphs = String(content || '')
      .split(/\n+/)
      .filter(Boolean)
      .map((p) => `<p class="text-sm sm:text-base text-slate-700 leading-relaxed">${escapeHtml(p)}</p>`)
      .join('');

    body.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-center gap-3 text-xs">
          <span class="font-extrabold uppercase bg-amber-100 text-amber-900 px-3 py-1 rounded-full">${escapeHtml(cat)}</span>
          <span class="font-semibold text-slate-500">${escapeHtml(dateStr)}</span>
        </div>
        <h3 class="text-2xl sm:text-3xl font-black text-[#0b2447] vn-safe-heading">${escapeHtml(title)}</h3>
        <div class="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
          <img src="${escapeHtml(item.cover_image_url || './assets/factory/capacity-2.jpg')}" alt="${escapeHtml(title)}" class="w-full max-h-96 object-cover" />
        </div>
        <div class="space-y-3 pt-2">${paragraphs}</div>
      </div>`;
    modal.classList.remove('hidden');
  }

  async function loadDynamicPublicData() {
    try {
      const res = await fetch('/api/public-data');
      if (!res.ok) return;
      const payload = await res.json();
      if (!payload || !payload.configured) return;

      if (Array.isArray(payload.products) && payload.products.length) {
        const domestic = payload.products
          .filter((p) => p.market_type === 'domestic')
          .map((p) => ({
            id: p.id || p.slug,
            category: p.category || 'bot-giat',
            categoryLabel: p.category_label_vi || 'Sản phẩm',
            categoryLabelEn: p.category_label_en || 'Product',
            name: p.name_vi,
            nameEn: p.name_en || p.name_vi,
            brand: p.brand || 'VICO',
            badge: p.badge_vi || '',
            badgeEn: p.badge_en || '',
            img: p.image_url,
            shortDesc: p.short_desc_vi || '',
            shortDescEn: p.short_desc_en || p.short_desc_vi || '',
            safety: Array.isArray(p.safety_vi) ? p.safety_vi : [],
            safetyEn: Array.isArray(p.safety_en) ? p.safety_en : [],
            variants: p.variants_vi || '',
            variantsEn: p.variants_en || '',
            usage: p.usage_vi || '',
            usageEn: p.usage_en || '',
          }));

        const exported = payload.products
          .filter((p) => p.market_type === 'export')
          .map((p) => ({
            name: p.name_vi,
            nameEn: p.name_en || p.name_vi,
            market: p.badge_vi || p.category_label_vi || 'Xuất khẩu Quốc tế',
            marketEn: p.badge_en || p.category_label_en || 'International Export',
            img: p.image_url,
          }));

        if (domestic.length) DATA.products = domestic;
        if (exported.length) DATA.oemShowcase = exported;
        renderProducts();
        renderExportSection();
      }

      if (Array.isArray(payload.news) && payload.news.length) {
        dynamicNews = payload.news;
        renderNewsSection();
      }
    } catch {
      // Fallback an toàn về data.js (Chuẩn Web Lớp 13)
    }
  }

  // ----- 11. FORM KẾT NỐI HỢP TÁC (GỬI SERVER API BẢO MẬT, KHÔNG LƯU LOCALSTORAGE) -----
  function bindPartnerForm() {
    const form = document.getElementById('partner-form');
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
      if (!/^[0-9+\-\s()]{8,20}$/.test(phone)) { showToast(t('errPhone'), 'error'); return; }

      const submitBtn = form.querySelector('button[type="submit"]');
      const oldText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span class="inline-block animate-spin mr-2">⏳</span> ${t('sendingTxt')}`;

      try {
        const res = await fetch('/api/submit-lead', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, phone, company, scope, note }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Không thể gửi yêu cầu lúc này.');

        form.reset();
        const resultBox = document.getElementById('partner-form-result');
        if (resultBox) {
          resultBox.classList.remove('hidden');
          resultBox.innerHTML = `
            <div class="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-4 text-sm space-y-1.5">
              <div class="font-bold">${t('okTitle')}</div>
              <p class="text-xs text-emerald-800">${t('okSub')}</p>
            </div>`;
        }
        showToast(t('okToast'));
      } catch (err) {
        showToast(err.message || 'Hệ thống đang bận, vui lòng gọi Hotline 1800 558 829.', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = oldText;
      }
    });
  }

  // ----- 12. LỐI VÀO BÍ MẬT CỔNG QUẢN TRỊ (BẤM LOGO 5 LẦN TRONG 3 GIÂY) -----
  function initHistoryVideo() {
    const box = document.getElementById('vico-yt-player-box');
    const playBtn = document.getElementById('btn-play-history-film');
    if (!box) return;
    let loaded = false;
    function mountIframe() {
      if (loaded) return;
      loaded = true;
      const vid = box.getAttribute('data-video-id') || 'gFFlBQfY-UI';
      box.classList.remove('cursor-pointer');
      box.innerHTML = `<iframe
        src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(vid)}?autoplay=1&rel=0&modestbranding=1"
        title="VICO Group Corporate History"
        class="w-full h-full border-0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerpolicy="strict-origin-when-cross-origin"
        allowfullscreen
      ></iframe>`;
    }
    box.addEventListener('click', mountIframe);
    if (playBtn) {
      playBtn.addEventListener('click', () => {
        mountIframe();
        box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
  }

  function initSecretPortalTrigger() {
    let tapCount = 0;
    let tapTimer = null;
    document.querySelectorAll('.vico-secret-logo').forEach((el) => {
      el.addEventListener('click', (e) => {
        tapCount += 1;
        clearTimeout(tapTimer);
        if (tapCount >= 2) e.preventDefault();
        if (tapCount >= 5) {
          tapCount = 0;
          window.location.href = '/vico-portal';
          return;
        }
        tapTimer = setTimeout(() => { tapCount = 0; }, 3000);
      });
    });
  }

  // ----- 13. KHỞI CHẠY -----
  document.addEventListener('DOMContentLoaded', () => {
    purgeWatermarks();
    initSecretPortalTrigger();
    initHistoryVideo();
    renderPartners();
    initHeroSlider();
    initMarketSlider();
    initMarketTabs();
    initQualityTabs();
    initHistoryAccordion();
    initFactoryMap();
    applyLanguage(currentLang);
    bindPartnerForm();
    bindZoomButtons(document);
    loadDynamicPublicData();

    document.getElementById('lang-toggle')?.addEventListener('click', () => {
      applyLanguage(currentLang === 'vi' ? 'en' : 'vi');
    });

    document.querySelectorAll('.cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.cat-btn').forEach((b) => {
          b.classList.remove('bg-[#0c2d57]', 'text-white');
          b.classList.add('bg-white', 'text-slate-700');
        });
        btn.classList.remove('bg-white', 'text-slate-700');
        btn.classList.add('bg-[#0c2d57]', 'text-white');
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
        b.classList.toggle('bg-[#0c2d57]', isAll);
        b.classList.toggle('text-white', isAll);
        b.classList.toggle('bg-white', !isAll);
        b.classList.toggle('text-slate-700', !isAll);
      });
      renderProducts();
    });
  });
})();
