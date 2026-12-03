/* =========================================================
   CONTENT DATA — bilingual {vi, zh}.
   Internal fields: status (FACT | ESTIMATE | EXAMPLE | PENDING), year, sourceId.
   These labels are NOT shown to candidates any more; they drive the
   "Nguồn dữ liệu / 資料來源" modal and SOURCES.md. PENDING items are simply
   not rendered until confirmed. Never replace a PENDING value with a guess.
   ========================================================= */
window.DATA = {

/* ---------------- 01 LEGACY TIMELINE (short copy, one idea each) ---------------- */
timeline: [
  { year: '1962', status: 'FACT', sourceId: 'cathay-linyuan',
    title: { vi: 'Khởi đầu tại Đài Bắc', zh: '於台北創立' },
    text: { vi: 'Cathay Life khai trương ngày 10/9/1962 tại phố Nam Dương, Đài Bắc.', zh: '1962 年 9 月 10 日於台北南陽街開業。' } },
  { year: '1964', status: 'FACT', sourceId: 'cathay-linyuan',
    title: { vi: 'Niêm yết, công khai tài chính', zh: '股票上市，財務公開' },
    text: { vi: 'Công ty bảo hiểm tư nhân duy nhất khi đó công khai báo cáo tài chính.', zh: '當時唯一財務公開的民營保險公司。' } },
  { year: '1979', status: 'FACT', sourceId: 'cathay-linyuan',
    title: { vi: 'Nhóm doanh nghiệp Lâm Viên', zh: '霖園集團成形' },
    text: { vi: 'Phát triển quanh trục Cathay Life, mở rộng sang xây dựng và y tế.', zh: '以國泰人壽為核心，跨足營建與醫療。' } },
  { year: '1993', status: 'FACT', sourceId: 'cathay-linyuan',
    title: { vi: 'Thêm tín thác và phi nhân thọ', zh: '跨足信託與產險' },
    text: { vi: 'Đệ Nhất Tín Thác gia nhập; Đông Thái (phi nhân thọ) ra đời.', zh: '第一信託加入，東泰產險成立。' } },
  { year: '2001', status: 'FACT', sourceId: 'cathay-fhc-intro',
    title: { vi: 'Tập đoàn Tài chính Cathay', zh: '國泰金控成立' },
    text: { vi: 'Từ một công ty bảo hiểm thành tập đoàn tài chính với sáu công ty con.', zh: '從一家壽險公司，成為擁有六家子公司的金控集團。' } },
  { year: '2003', status: 'FACT', sourceId: 'cub-history',
    title: { vi: 'Cathay United Bank', zh: '國泰世華銀行誕生' },
    text: { vi: 'Ngân hàng Cathay hợp nhất với United World Chinese Commercial Bank.', zh: '國泰銀行與世華銀行合併。' } },
  { year: '2008', status: 'FACT', sourceId: 'cathay-vn-about',
    title: { vi: 'Đến Việt Nam', zh: '進入越南' },
    text: { vi: 'Cấp phép 2007, ra mắt 2008 — doanh nghiệp BHNT Đài Loan đầu tiên tại Việt Nam.', zh: '2007 年取得執照，2008 年開業——首家進入越南的台灣壽險公司。' } },
  { year: '2021', status: 'FACT', sourceId: 'ctee-mdrt-2021',
    title: { vi: 'Hạng 4 thế giới về MDRT', zh: 'MDRT 人數全球第 4' },
    text: { vi: '2.354 tư vấn viên Cathay Life đạt chuẩn MDRT.', zh: '國泰人壽 2,354 人入選 MDRT。' } },
  { year: '2026', status: 'FACT', sourceId: 'bf-insurance-100',
    title: { vi: 'Hạng 28 thương hiệu bảo hiểm toàn cầu', zh: '全球保險品牌第 28 名' },
    text: { vi: 'Và tại Thuận An, một chương mới bắt đầu.', zh: '而在順安，新的篇章正要開始。' } }
],

/* ---------------- 01 RANKINGS ---------------- */
rankings: [
  { value: 28, prefix: '#', year: '2026', status: 'FACT', sourceId: 'ctee-2026-bf100',
    label: { vi: 'Brand Finance Insurance 100', zh: 'Brand Finance 全球保險品牌 100 強' },
    detail: { vi: 'Thương hiệu BHNT số 1 Đài Loan trong bảng xếp hạng.', zh: '穩居台灣壽險業第一。' } },
  { value: { vi: '6,3', zh: '63' }, prefix: 'US$', suffix: { vi: ' tỷ', zh: ' 億' }, year: '2026', status: 'FACT', sourceId: 'bf-pr-2026',
    label: { vi: 'Giá trị thương hiệu, +25%', zh: '品牌價值，年增 25%' } },
  { value: 12, suffix: { vi: ' năm', zh: ' 年' }, year: '2026', status: 'FACT', sourceId: 'ctee-2026-bf100',
    label: { vi: 'Liên tiếp trong Insurance 100', zh: '連續入榜 Insurance 100' } },
  { value: 10, prefix: '#', year: '2025', status: 'FACT', sourceId: 'ctee-2025-bf',
    label: { vi: 'Top 10 thương hiệu bảo hiểm mạnh nhất', zh: '全球十大最強保險品牌' } },
  { value: 407, prefix: '#', year: '2026', status: 'FACT', sourceId: 'ctee-2026-g500',
    label: { vi: 'Brand Finance Global 500', zh: 'Brand Finance 全球品牌 500 強' } },
  { value: 376, prefix: '#', year: '2022', status: 'FACT', sourceId: 'fortune',
    label: { vi: 'Fortune Global 500 (Cathay FHC)', zh: '《財星》全球 500 大（國泰金控）' } }
],

/* ---------------- 01 SCALE (4 hero numbers) ---------------- */
stats: [
  { value: { vi: '14,34', zh: '14.34' }, prefix: { vi: 'NT$', zh: '新台幣' }, suffix: { vi: ' nghìn tỷ', zh: ' 兆' }, year: '2025', status: 'FACT', sourceId: 'cathay-fhc-fin',
    label: { vi: 'Tổng tài sản tập đoàn', zh: '國泰金控總資產' } },
  { value: { vi: '8 triệu+', zh: '800 萬+' }, year: '2026', status: 'FACT', sourceId: 'cathay-life-abouts',
    label: { vi: 'Khách hàng Cathay Life', zh: '國泰人壽客戶' } },
  { value: 51797, year: '2025', status: 'FACT', sourceId: 'cathay-fhc-profile',
    label: { vi: 'Nhân viên tập đoàn', zh: '集團員工' } },
  { value: 11, suffix: { vi: ' thị trường', zh: ' 個市場' }, year: '2026', status: 'FACT', sourceId: 'cathay-fhc-intro',
    label: { vi: 'Hiện diện tại châu Á', zh: '亞洲布局' } }
],

/* ---------------- 01 ENGINES ---------------- */
engines: [
  { key: 'INSURANCE', title: { vi: 'Bảo hiểm', zh: '保險' }, text: { vi: 'Cathay Life · Cathay Century', zh: '國泰人壽 · 國泰產險' } },
  { key: 'BANKING', title: { vi: 'Ngân hàng', zh: '銀行' }, text: { vi: 'Cathay United Bank — có chi nhánh tại TP.HCM', zh: '國泰世華銀行——設有胡志明市分行' } },
  { key: 'ASSET MANAGEMENT', title: { vi: 'Quản lý tài sản', zh: '資產管理' }, text: { vi: 'Cathay Securities · Cathay SITE · Cathay Venture', zh: '國泰證券 · 國泰投信 · 國泰創投' } }
],

/* ---------------- 02 VIETNAM ----------------
   Six branch cities (cathaylife.com.vn/cathay/about). "120+" business locations is a
   DIFFERENT level (124 offices in 2025, same source). Minor dots = provinces listed on
   the official contact page, shown only as faint network points (no labels, no years).  */
vnScale: { branches: 6, locations: '120+', locationsYear: 2025, locationsExact: 124, provinces: 20, status: 'FACT', sourceId: 'cathay-vn-about' },
offices: [
  { id: 'hcm', lon: 106.70, lat: 10.77, year: 2007, hq: true, side: 'left', name: { vi: 'TP. Hồ Chí Minh', zh: '胡志明市' },
    note: { vi: 'Trụ sở chính · từ 2007', zh: '總公司 · 2007 年起' } },
  { id: 'hanoi', lon: 105.85, lat: 21.03, year: 2008, side: 'left', name: { vi: 'Hà Nội', zh: '河內' }, note: { vi: 'Chi nhánh · từ 2008', zh: '分公司 · 2008 年起' } },
  { id: 'cantho', lon: 105.77, lat: 10.03, year: 2009, side: 'left', name: { vi: 'Cần Thơ', zh: '芹苴' }, note: { vi: 'Chi nhánh · từ 2009', zh: '分公司 · 2009 年起' } },
  { id: 'danang', lon: 108.22, lat: 16.05, year: 2009, side: 'right', name: { vi: 'Đà Nẵng', zh: '峴港' }, note: { vi: 'Chi nhánh · từ 2009', zh: '分公司 · 2009 年起' } },
  { id: 'haiphong', lon: 106.68, lat: 20.86, year: 2010, side: 'right', name: { vi: 'Hải Phòng', zh: '海防' }, note: { vi: 'Chi nhánh · từ 2010', zh: '分公司 · 2010 年起' } },
  { id: 'dongnai', lon: 106.84, lat: 10.95, year: 2010, side: 'right', name: { vi: 'Đồng Nai', zh: '同奈' }, note: { vi: 'Chi nhánh · từ 2010', zh: '分公司 · 2010 年起' } }
],
homeOffice: { id: 'thuan-an', lon: 106.70, lat: 10.93, name: { vi: 'Thuận An', zh: '順安' } },
networkDots: [
  [107.59, 16.46], [105.84, 21.59], [105.43, 10.38], [105.97, 10.25], [105.15, 9.18], [105.21, 21.82], [107.08, 20.95],
  [106.07, 21.18], [109.19, 12.24], [105.78, 19.81], [105.63, 10.46], [106.10, 11.31], [106.05, 20.65], [106.34, 20.45]
],

/* ---------------- 03 COSTS (headline facts + detail table) ---------------- */
costHeadlines: [
  { value: '800–900', unit: { vi: 'triệu / năm', zh: '百萬越盾／年' }, label: { vi: 'Một năm thuốc điều trị đích ung thư vú', zh: '乳癌標靶藥物一年' }, sourceId: 'vnexpress-cancer' },
  { value: '43', unit: { vi: 'triệu / lọ', zh: '百萬越盾／瓶' }, label: { vi: 'Thuốc miễn dịch — 3 lọ mỗi lần truyền', zh: '免疫藥物——每次輸注 3 瓶' }, sourceId: 'tuoitre-bhyt' },
  { value: '91,8%', valueZh: '91.8%', unit: { vi: 'bệnh nhân', zh: '病人' }, label: { vi: 'gặp gánh nặng tài chính (nghiên cứu 634 ca ung thư vú)', zh: '面臨財務負擔（634 位乳癌病人研究）' }, sourceId: 'vnexpress-cancer' }
],
costs: [
  { item: { vi: 'Miễn dịch + điều trị đích (ung thư thận)', zh: '免疫＋標靶治療（腎癌）' }, range: { vi: '≈ 100 triệu / chu kỳ', zh: '約 1 億越盾／週期' }, status: 'FACT', sourceId: 'vnexpress-cancer' },
  { item: { vi: 'Trastuzumab (ung thư vú)', zh: 'Trastuzumab（乳癌標靶）' }, range: { vi: '800 – 900 triệu / năm', zh: '8–9 億越盾／年' }, status: 'FACT', sourceId: 'vnexpress-cancer' },
  { item: { vi: 'Pembrolizumab (miễn dịch)', zh: 'Pembrolizumab（免疫）' }, range: { vi: '> 60 triệu / lọ', zh: '每瓶逾 6,000 萬越盾' }, status: 'FACT', sourceId: 'vnexpress-cancer' },
  { item: { vi: 'Thuốc miễn dịch (một ca được đưa tin)', zh: '免疫藥物（報導案例）' }, range: { vi: '≈ 43 triệu / lọ × 3 lọ', zh: '約 4,300 萬越盾 × 3 瓶' }, status: 'FACT', sourceId: 'tuoitre-bhyt' },
  { item: { vi: 'Phác đồ đa u tủy', zh: '多發性骨髓瘤療程' }, range: { vi: 'gần 50 triệu / đợt, tự chi trả', zh: '每療程近 5,000 萬越盾，自費' }, status: 'FACT', sourceId: 'hatinh-bhyt' },
  { item: { vi: 'Chi phí vượt khả năng chi trả (TB)', zh: '超出負擔能力之費用（平均）' }, range: { vi: '≈ 153 triệu (cao nhất 1,36 tỷ)', zh: '約 1.53 億（最高 13.6 億越盾）' }, status: 'FACT', sourceId: 'vnexpress-cancer' }
],

/* ---------------- 03 CALCULATOR (EXAMPLE assumptions, million VND / month) ---------------- */
scenarios: [
  { id: 'early', name: { vi: 'Giai đoạn sớm — phẫu thuật + hóa trị', zh: '早期——手術＋化療' },
    oneTime: [{ amount: 15, eligible: .8 }, { amount: 60, eligible: .8 }, { amount: 15, eligible: .6 }],
    monthly: [{ amount: 15, eligible: .8, maxMonths: 6 }] },
  { id: 'targeted', name: { vi: 'Điều trị đích (≈ 70 triệu/tháng)', zh: '標靶治療（約每月 7,000 萬）' },
    oneTime: [{ amount: 20, eligible: .8 }], monthly: [{ amount: 70, eligible: .5 }, { amount: 3, eligible: .8 }] },
  { id: 'immuno', name: { vi: 'Miễn dịch (≈ 185 triệu/tháng)', zh: '免疫治療（約每月 1.85 億）' },
    oneTime: [{ amount: 20, eligible: .8 }], monthly: [{ amount: 185, eligible: 0 }, { amount: 3, eligible: .8 }] },
  { id: 'combo', name: { vi: 'Miễn dịch + đích (≈ 145 triệu/tháng)', zh: '免疫＋標靶（約每月 1.45 億）' },
    oneTime: [{ amount: 20, eligible: .8 }], monthly: [{ amount: 145, eligible: 0 }, { amount: 3, eligible: .8 }] }
],
bhytOptions: [
  { id: 'none', rate: 0, name: { vi: 'Không có BHYT', zh: '無 BHYT' } },
  { id: 'r80', rate: .8, name: { vi: 'BHYT 80%', zh: 'BHYT 80%' } },
  { id: 'r95', rate: .95, name: { vi: 'BHYT 95%', zh: 'BHYT 95%' } },
  { id: 'r100', rate: 1, name: { vi: 'BHYT 100%', zh: 'BHYT 100%' } }
],
calcDefaults: { income: 15 },

/* ---------------- 03 PROTECTION GAP (population owning life insurance, VN) ---------------- */
gap: { now: 11.7, nowLabel: { vi: 'Hiện nay (2025)', zh: '目前（2025）' }, target: 18, targetLabel: { vi: 'Mục tiêu 2030', zh: '2030 目標' }, status: 'FACT', sourceId: 'baophapluat-117' },

/* ---------------- 04 EDUCATION ---------------- */
education: [
  { vi: 'Đào tạo tân binh', zh: '新人培訓' }, { vi: 'Kiến thức sản phẩm', zh: '商品知識' }, { vi: 'Phân tích nhu cầu', zh: '需求分析' },
  { vi: 'Thiết kế giải pháp', zh: '建議書設計' }, { vi: 'Chăm sóc khách hàng', zh: '客戶服務' }, { vi: 'Kiến thức bồi thường', zh: '理賠知識' },
  { vi: 'Tuyển dụng & đội nhóm', zh: '招募與團隊' }, { vi: 'Đào tạo quản lý', zh: '主管培訓' }, { vi: 'Lãnh đạo', zh: '領導管理' }
],
mdrt: [
  { year: '2020', value: 2031, status: 'FACT', sourceId: 'ctee-mdrt-2021' },
  { year: '2021', value: 2354, status: 'FACT', sourceId: 'ctee-mdrt-2021' },
  { year: '2025', value: 2687, status: 'FACT', sourceId: 'udn-2025' }
],
/* ---------------- LICENCE EXAM — "everyone takes it" (social proof) ----------------
   Public figures from the Ministry of Finance (Cục Quản lý, giám sát bảo hiểm).
   The Cathay Vietnam monthly figure comes from an internal slide → PENDING until the
   office confirms the month and that it may be published. */
examMarket: {
  month: { value: 14891, label: { vi: 'lượt thí sinh thi chứng chỉ đại lý bảo hiểm trong một tháng', zh: '人次在一個月內參加保險代理人證照考試' }, period: { vi: 'Tháng 5/2025 · toàn Việt Nam', zh: '2025 年 5 月 · 越南全國' }, status: 'FACT', sourceId: 'mof-bulletin-2025-05' },
  stats: [
    { value: 15362, label: { vi: 'lượt thí sinh · tháng 4/2025', zh: '人次 · 2025 年 4 月' }, status: 'FACT', sourceId: 'mof-bulletin-2025-05' },
    { value: 11080, label: { vi: 'lượt thi chứng chỉ bảo hiểm nhân thọ cơ bản · tháng 5/2025', zh: '人次考壽險基本證照 · 2025 年 5 月' }, status: 'FACT', sourceId: 'mof-bulletin-2025-05' },
    { value: 141077, label: { vi: 'người thi đỗ trong năm 2024 (trên 243.471 lượt thi)', zh: '人於 2024 年考取證照（共 243,471 人次應考）' }, status: 'FACT', sourceId: 'tnck-2024-exams' }
  ],
  cathay: { value: 240, label: { vi: 'người Cathay Life Việt Nam thi đỗ mỗi tháng', zh: '位越南國泰人壽夥伴每月考取證照' }, status: 'PENDING', sourceId: 'office' },
  steps: [
    { vi: 'Tham gia khóa đào tạo bắt buộc', zh: '完成規定的培訓課程' },
    { vi: 'Công ty đăng ký kỳ thi cho bạn', zh: '由公司為你報名考試' },
    { vi: 'Thi trắc nghiệm — đạt từ 75% số câu', zh: '選擇題考試，答對 75% 以上即通過' },
    { vi: 'Chứng chỉ cấp trong 3 ngày làm việc', zh: '3 個工作天內核發證照' }
  ],
  stepsSourceId: 'tt69-85-exam'
},

certs: [
  { label: 'MDRT', value: 4, prefix: '#', sub: { vi: 'thế giới · 2021', zh: '全球 · 2021' }, sourceId: 'ctee-mdrt-2021' },
  { label: 'CFP®', value: 422, sub: { vi: 'người · 2025', zh: '人 · 2025' }, sourceId: 'udn-2025' },
  { label: 'AFP', value: 109, sub: { vi: 'người · 2025', zh: '人 · 2025' }, sourceId: 'udn-2025' }
],

/* ---------------- 05 AGE STORY (concept; promotion depends on rules & results) ---------------- */
ageStages: [
  { key: 'student', en: 'UNIVERSITY STUDENT', title: { vi: 'Sinh viên', zh: '大學生' }, text: { vi: 'Bắt đầu với sự tò mò và ham học.', zh: '帶著好奇與學習熱情出發。' } },
  { key: 'advisor', en: 'NEW ADVISOR', title: { vi: 'Tư vấn viên mới', zh: '新進顧問' }, text: { vi: 'Được đào tạo bài bản từ ngày đầu.', zh: '從第一天起接受完整培訓。' } },
  { key: 'pro', en: 'PROFESSIONAL DEVELOPMENT', title: { vi: 'Phát triển chuyên môn', zh: '專業成長' }, text: { vi: 'Phục vụ khách hàng, tích lũy kinh nghiệm.', zh: '服務客戶，累積實戰經驗。' } },
  { key: 'leader', en: 'TEAM LEADER', title: { vi: 'Trưởng nhóm', zh: '團隊主管' }, text: { vi: 'Dẫn dắt và cùng đồng đội phát triển.', zh: '帶領夥伴，一起成長。' } },
  { key: 'manager', en: 'OFFICE MANAGER', title: { vi: 'Quản lý văn phòng', zh: '辦公室經理' }, text: { vi: 'Xây dựng một tổ chức của riêng mình.', zh: '建立屬於自己的組織。' } }
],

/* ---------------- 06 LADDERS (thresholds PENDING → not shown) ---------------- */
ladder: ['SS', 'ASS', 'ESS', 'AESS', 'SESS', 'CSS', 'TSS', 'TOP SALES'].map((code, i) => ({
  code, status: 'PENDING', requirement: null, reward: null,
  name: i < 2 ? { vi: 'Khởi đầu', zh: '起步' } : i < 5 ? { vi: 'Chuyên nghiệp', zh: '專業' } : i < 7 ? { vi: 'Chuyên gia', zh: '資深專家' } : { vi: 'Đỉnh cao', zh: '頂尖業務' },
  position: i < 2 ? { vi: 'Học nghề, xây dựng những khách hàng đầu tiên.', zh: '學習工作，建立第一批客戶。' }
    : i < 5 ? { vi: 'Tư vấn độc lập, tệp khách hàng ổn định.', zh: '能獨立顧問，客戶群穩定。' }
    : i < 7 ? { vi: 'Chuyên gia được tin cậy, dìu dắt người mới.', zh: '深受信賴，傳承經驗。' }
    : { vi: 'Cấp bậc cao nhất của lộ trình chuyên gia.', zh: '業務專家路線的最高職級。' }
})),
mgmt: [
  { code: 'SR', name: { vi: 'Tư vấn viên', zh: '業務員' }, position: { vi: 'Điểm khởi đầu của mọi lộ trình.', zh: '所有路線的起點。' } },
  { code: 'UM', name: { vi: 'Trưởng nhóm', zh: '單位主管' }, position: { vi: 'Dẫn dắt một nhóm tư vấn viên.', zh: '帶領一個業務小組。' } },
  { code: 'SD', name: { vi: 'Quản lý văn phòng', zh: '辦公室經理' }, position: { vi: 'Vận hành và phát triển một văn phòng.', zh: '經營並發展一個辦公室。' } },
  { code: 'AD', name: { vi: 'Giám đốc khu vực', zh: '區域總監' }, position: { vi: 'Quản lý nhiều văn phòng.', zh: '管理多個辦公室。' } },
  { code: 'VP', name: { vi: 'Phó Tổng Giám đốc', zh: '副總經理' }, position: { vi: 'Lãnh đạo cấp cao kênh kinh doanh.', zh: '業務通路高階領導。' } }
],

/* ---------------- 07 INCOME (concept only — no amounts) ---------------- */
incomePhases: [
  { key: 'p1', title: { vi: 'Học & khởi đầu', zh: '學習與起步' }, text: { vi: 'Học nghề, gặp khách hàng, có những khoản thu nhập đầu tiên.', zh: '學習、拜訪客戶，建立第一筆收入。' } },
  { key: 'p2', title: { vi: 'Tích lũy khách hàng', zh: '累積客戶' }, text: { vi: 'Khách hàng tăng dần, kinh nghiệm vững hơn.', zh: '客戶逐漸累積，經驗更加扎實。' } },
  { key: 'p3', title: { vi: 'Hoa hồng tái tục', zh: '續期佣金' }, text: { vi: 'Hợp đồng còn hiệu lực có thể mang lại hoa hồng tái tục theo quy định.', zh: '有效保單可依制度產生續期佣金。' } },
  { key: 'p4', title: { vi: 'Phát triển đội nhóm', zh: '團隊發展' }, text: { vi: 'Xây dựng đội nhóm, mở thêm cơ hội kinh doanh.', zh: '建立團隊，開創更多業務機會。' } }
],
/* stacked renewal model, illustrative index units: each year's new business (1.0)
   continues as a smaller renewal layer in later years if the policies stay in force. */
renewalModel: { years: 4, newPerYear: [1, 1, 1, 1], renewalShare: [0, .55, .5, .45] },

/* ---------------- 09 ALLEN (strict chronological order) ---------------- */
journey: [
  { date: '2016', title: { vi: 'Gia nhập Cathay Life', zh: '加入國泰人壽' },
    text: { vi: 'Những ngày đầu làm tư vấn bảo hiểm tại Đài Loan.', zh: '在台灣開始保險顧問生涯。' },
    images: [ { src: 'assets/images/allen-2016-joined.jpg', portrait: true, alt: { vi: 'Hai người trẻ ngồi trên sofa, mỉm cười cầm hồ sơ, phía sau là kệ cúp.', zh: '兩位年輕人坐在沙發上微笑手持文件，後方為獎盃櫃。' }, cap: { vi: 'Những ngày đầu tại Cathay Life', zh: '剛進國泰人壽的日子' } } ] },
  { date: '2019', title: { vi: 'Thăng tiến lên quản lý', zh: '晉升基層主管' },
    text: { vi: 'Được bổ nhiệm quản lý, chính thức bước vào hệ thống quản lý.', zh: '獲任命為主管，正式納入主管體系。' },
    images: [
      { src: 'assets/images/allen-2019-promotion.jpg', alt: { vi: 'Allen đứng cạnh một nữ quản lý đang phát biểu tại lễ bổ nhiệm.', zh: 'Allen 站在致詞的女性主管身旁，於佈達典禮。' }, cap: { vi: 'Lễ bổ nhiệm quản lý mới', zh: '新任主管佈達典禮' } },
      { src: 'assets/images/allen-2019-luzhou-team.jpg', alt: { vi: 'Đội ngũ Văn phòng Lô Châu giơ ngón tay cái, Allen cầm bảng tên văn phòng.', zh: '蘆洲通訊處團隊比讚合照，Allen 手持通訊處名牌。' }, cap: { vi: 'Cùng đội ngũ Lô Châu, Đài Loan', zh: '與蘆洲通訊處團隊，台灣' } } ] },
  { date: '2020', title: { vi: 'Chia sẻ khắp Đài Loan', zh: '巡迴台灣各辦公室分享' },
    text: { vi: 'Với vai trò quản lý, chia sẻ kinh nghiệm tại nhiều văn phòng.', zh: '以主管身分，在台灣各辦公室分享經驗。' },
    images: [ { src: 'assets/images/allen-2020-sharing.jpg', alt: { vi: 'Allen cầm micro trình bày trước khán phòng.', zh: 'Allen 手持麥克風於講座中分享。' }, cap: { vi: 'Hội thảo chia sẻ, Đài Loan', zh: '經驗分享講座，台灣' } } ] },
  { date: '2023.11', title: { vi: 'Đến Việt Nam', zh: '前往越南發展' },
    text: { vi: 'Mang kinh nghiệm sang Việt Nam, xây dựng đội ngũ và kết nối cộng đồng.', zh: '將經驗帶到越南，建立團隊、連結社區。' },
    images: [ { src: 'assets/images/community-mid-autumn.jpg', alt: { vi: 'Allen dẫn chương trình Đêm hội Trăng Rằm cho thiếu nhi.', zh: 'Allen 主持兒童中秋晚會。' }, cap: { vi: 'Đêm hội Trăng Rằm cho thiếu nhi', zh: '兒童中秋晚會' } } ] },
  { date: '2026.07', title: { vi: 'Quản lý Văn phòng Thuận An', zh: '接任順安辦公室經理' },
    text: { vi: 'Cùng đội ngũ mở ra chương mới — và chờ bạn tham gia.', zh: '與團隊開啟新篇章——也等待你的加入。' },
    images: [ { src: 'assets/images/thuan-an-team.jpg', alt: { vi: 'Đội ngũ Văn phòng Thuận An chụp ảnh tập thể.', zh: '順安辦公室團隊合照。' }, cap: { vi: 'Đội ngũ Thuận An', zh: '順安團隊' } } ] }
],

/* ---------------- 10 TEAM STORIES ---------------- */
stories: [
  { key: 'LAN TỎA YÊU THƯƠNG', title: { vi: 'Lan tỏa yêu thương', zh: '傳遞愛與關懷' },
    text: { vi: 'Thăm và tặng quà các em tại Mái ấm Tình thương Phúc Lâm, Đồng Nai.', zh: '探訪同奈省福林愛心之家，為孩子們送上禮物。' },
    image: { src: 'assets/images/charity-orphanage.jpg', alt: { vi: 'Thành viên đội ngũ chụp ảnh cùng các em nhỏ tại Mái ấm Phúc Lâm.', zh: '團隊成員與孩子們在福林愛心之家合照。' } } },
  { key: 'GẮN KẾT ĐỒNG ĐỘI', title: { vi: 'Gắn kết đồng đội', zh: '凝聚團隊情誼' },
    text: { vi: 'Sau giờ làm, đồng nghiệp và gia đình quây quần bên tiệc BBQ.', zh: '工作之後，同事與家人一起烤肉相聚。' },
    image: { src: 'assets/images/team-bbq.jpg', alt: { vi: 'Đội ngũ và gia đình dự tiệc BBQ ngoài trời buổi tối.', zh: '團隊與家人於夜間戶外烤肉。' } } },
  { key: 'LAN TỎA GIÁ TRỊ BẢO VỆ', title: { vi: 'Mang bảo vệ đến gần hơn', zh: '把保障帶到身邊' },
    text: { vi: 'Bàn tư vấn tại bệnh viện giúp mọi người hiểu đúng về bảo hiểm.', zh: '在醫院設立諮詢台，幫助民眾正確認識保險。' },
    image: { src: 'assets/images/hospital-booth.jpg', portrait: true, alt: { vi: 'Tư vấn viên tại bàn hỗ trợ tư vấn trong bệnh viện.', zh: '業務夥伴於醫院諮詢服務台。' } } }
],

/* ---------------- SOURCES (accessed 2026-12-02 unless noted) ---------------- */
sources: [
  { id: 'mof-bulletin-2025-05', title: { vi: 'Bộ Tài chính (Viện Phát triển bảo hiểm) — Bản tin thị trường bảo hiểm số 05 (158), 30/5/2025: số kỳ thi và lượt thí sinh thi chứng chỉ đại lý tháng 4 và 5/2025', zh: '越南財政部（保險發展研究院）——保險市場簡報第 05（158）期，2025-05-30：2025 年 4、5 月代理人證照考試場次與人次' }, short: { vi: 'Bộ Tài chính', zh: '越南財政部' }, url: 'https://www.mof.gov.vn/api/mediafile/media-article/69246c01-a32b-4283-a197-1708225a26e8/d520be60-6925-4805-a6b2-09bf4b56fe7d.pdf', accessed: '2026-12-03' },
  { id: 'tnck-2024-exams', title: { vi: 'Tin nhanh Chứng khoán — "Bảo hiểm nhân thọ vẫn lo chuyện đại lý" (số liệu thi năm 2024 của Cục Quản lý, giám sát bảo hiểm)', zh: 'Tin nhanh Chứng khoán——〈壽險仍憂業務員問題〉（引越南保險監理局 2024 年考試數據）' }, short: 'Tin nhanh Chứng khoán', url: 'https://www.tinnhanhchungkhoan.vn/bao-hiem-nhan-tho-van-lo-chuyen-dai-ly-post363490.html', accessed: '2026-12-03' },
  { id: 'tt69-85-exam', title: { vi: 'Thông tư 69/2022/TT-BTC, sửa đổi bởi Thông tư 85/2024/TT-BTC — thi và cấp chứng chỉ đại lý bảo hiểm', zh: '第 69/2022/TT-BTC 號通知（經第 85/2024/TT-BTC 號修正）——保險代理人證照考試與核發' }, short: { vi: 'Thông tư 69/2022, 85/2024', zh: '第 69/2022、85/2024 號通知' }, url: 'https://luatvietnam.vn/bao-hiem/quy-dinh-ve-to-chuc-thi-chung-chi-dai-ly-bao-hiem-563-100562-article.html', accessed: '2026-12-03' },
  { id: 'office', title: { vi: 'Thông tin do Văn phòng Thuận An cung cấp', zh: '順安辦公室提供之資料' }, short: { vi: 'Văn phòng Thuận An', zh: '順安辦公室' }, url: '', accessed: '2026-12-02' },
  { id: 'cathay-linyuan', title: { vi: 'Cathay Life — 霖園集團 (lịch sử thành lập)', zh: '國泰人壽——霖園集團' }, short: 'Cathay Life', url: 'https://www.cathaylife.com.tw/cathaylife/abouts/lin-yuan', accessed: '2026-12-02' },
  { id: 'cathay-life-abouts', title: { vi: 'Cathay Life — Giới thiệu (số khách hàng)', zh: '國泰人壽——關於我們' }, short: 'Cathay Life', url: 'https://www.cathaylife.com.tw/cathaylife/abouts', accessed: '2026-12-02' },
  { id: 'cathay-fhc-intro', title: { vi: 'Cathay Financial Holdings — Giới thiệu', zh: '國泰金控——公司簡介' }, short: 'Cathay FHC', url: 'https://www.cathayholdings.com/holdings/about/intro', accessed: '2026-12-02' },
  { id: 'cathay-fhc-subs', title: { vi: 'Cathay Financial Holdings — Sơ đồ công ty con', zh: '國泰金控——子公司' }, short: 'Cathay FHC', url: 'https://www.cathayholdings.com/holdings/about/subsidiaries', accessed: '2026-12-02' },
  { id: 'cathay-fhc-profile', title: { vi: 'Cathay FHC — Hồ sơ IR (nhân sự 12/2025)', zh: '國泰金控——投資人關係簡介' }, short: 'Cathay FHC IR', url: 'https://www.cathayholdings.com/holdings/ir/about_us/profile', accessed: '2026-12-02' },
  { id: 'cathay-fhc-fin', title: { vi: 'Cathay FHC — Tóm tắt tài chính FY2025', zh: '國泰金控——財務摘要' }, short: 'Cathay FHC IR', url: 'https://www.cathayholdings.com/holdings/ir/financial_information/financial_summary', accessed: '2026-12-02' },
  { id: 'cub-history', title: { vi: 'Cathay United Bank — Giới thiệu', zh: '國泰世華銀行——簡介' }, short: 'Cathay United Bank', url: 'https://www.cathaybk.com.tw/cathaybk/english/', accessed: '2026-12-02' },
  { id: 'cathay-vn-about', title: { vi: 'Cathay Life Việt Nam — Lịch sử hình thành', zh: '越南國泰人壽——沿革' }, short: 'cathaylife.com.vn', url: 'https://www.cathaylife.com.vn/cathay/about', accessed: '2026-12-02' },
  { id: 'cathay-vn-contact', title: { vi: 'Cathay Life Việt Nam — Liên hệ / mạng lưới', zh: '越南國泰人壽——聯絡據點' }, short: 'cathaylife.com.vn', url: 'https://www.cathaylife.com.vn/cathay/contact', accessed: '2026-12-02' },
  { id: 'ctee-2026-bf100', title: { vi: 'Commercial Times 05/06/2026 — Brand Finance Insurance 100 2026', zh: '工商時報 2026-06-05——Brand Finance 保險品牌 100 強' }, short: { vi: 'Commercial Times', zh: '工商時報' }, url: 'https://www.ctee.com.tw/news/20260605701625-430301', accessed: '2026-12-02' },
  { id: 'bf-pr-2026', title: { vi: 'Brand Finance — Insurance 100 2026 (thông cáo)', zh: 'Brand Finance——Insurance 100 2026 新聞稿' }, short: 'Brand Finance', url: 'https://brandfinance.com/press-releases/china-locks-in-no-2-global-position-as-insurance-100-2026-values-its-brands-at-125-8-billion', accessed: '2026-12-02' },
  { id: 'ctee-2025-bf', title: { vi: 'Commercial Times 29/04/2025 — Top 10 Strongest Insurance Brands 2025', zh: '工商時報 2025-04-29——全球十大最強保險品牌' }, short: { vi: 'Commercial Times', zh: '工商時報' }, url: 'https://www.ctee.com.tw/news/20250429701063-430305', accessed: '2026-12-02' },
  { id: 'ctee-2026-g500', title: { vi: 'Commercial Times 22/01/2026 — Brand Finance Global 500 2026', zh: '工商時報 2026-01-22——Brand Finance 全球品牌 500 強' }, short: { vi: 'Commercial Times', zh: '工商時報' }, url: 'https://www.ctee.com.tw/news/20260122700345-439901', accessed: '2026-12-02' },
  { id: 'fortune', title: { vi: 'Fortune — Cathay Financial Holding (Global 500)', zh: 'Fortune——國泰金控（Global 500）' }, short: 'Fortune', url: 'https://fortune.com/company/cathay-life-insurance/', accessed: '2026-12-02' },
  { id: 'udn-site-aum', title: { vi: 'Kinh tế nhật báo — AUM Cathay SITE 09/2026', zh: '經濟日報——國泰投信規模' }, short: { vi: 'UDN', zh: '經濟日報' }, url: 'https://money.udn.com/money/story/5613/9846297', accessed: '2026-12-02' },
  { id: 'udn-subbrokerage', title: { vi: 'Kinh tế nhật báo — Cathay Securities 複委託 2025', zh: '經濟日報——國泰證券複委託' }, short: { vi: 'UDN', zh: '經濟日報' }, url: 'https://money.udn.com/money/story/5607/9282045', accessed: '2026-12-02' },
  { id: 'ctee-atd', title: { vi: 'Commercial Times 21/05/2026 — ATD BEST Award', zh: '工商時報 2026-05-21——ATD BEST Award' }, short: { vi: 'Commercial Times', zh: '工商時報' }, url: 'https://www.ctee.com.tw/news/20260521700362-439901', accessed: '2026-12-02' },
  { id: 'ctee-mdrt-2021', title: { vi: 'Commercial Times 10/09/2021 — MDRT 2020/2021', zh: '工商時報 2021-09-10——MDRT' }, short: { vi: 'Commercial Times', zh: '工商時報' }, url: 'https://www.ctee.com.tw/news/20210910701059-439901', accessed: '2026-12-02' },
  { id: 'mdrt-2019', title: { vi: 'Cathay FHC — Tin MDRT 2019 (975 người đăng ký)', zh: '國泰金控——2019 MDRT 新聞（申請 975 人）' }, short: 'Cathay FHC', url: 'https://www.cathayholdings.com/holdings/information-centre/intro/latest-news/detail?news=x9PW7h2IE02bA3CqDgSZ0g', accessed: '2026-12-02' },
  { id: 'udn-2025', title: { vi: 'UDN 06/01/2026 — MDRT 2025, CFP®, AFP', zh: '聯合新聞網 2026-01-06——MDRT、CFP®、AFP' }, short: 'UDN', url: 'https://udn.com/news/story/7239/9248722', accessed: '2026-12-02' },
  { id: 'press-2015', title: { vi: 'Báo chí 2014–2015 về đầu tư RCBC và Bank Mayapada (thứ cấp)', zh: '2014–2015 年有關 RCBC 及 Mayapada 投資之報導（二手）' }, short: { vi: 'Báo chí 2014–2015', zh: '2014–2015 報導' }, url: '', accessed: '2026-12-02', note: { vi: 'Cần đối chiếu báo cáo thường niên mới nhất của Cathay FHC.', zh: '需以國泰金控最新年報核對。' } },
  { id: 'vnexpress-cancer', title: { vi: 'VnExpress 12/09/2026 — Khánh kiệt vì ung thư', zh: 'VnExpress 2026-09-12——因癌症而傾家蕩產' }, short: 'VnExpress', url: 'https://vnexpress.net/khanh-kiet-vi-ung-thu-5118563.html', accessed: '2026-12-02' },
  { id: 'tuoitre-bhyt', title: { vi: 'Tuổi Trẻ 15/05/2026 — Mở rộng phạm vi BHYT', zh: 'Tuổi Trẻ 2026-05-15——擴大 BHYT 給付範圍' }, short: 'Tuổi Trẻ', url: 'https://tuoitre.vn/mo-rong-pham-vi-bao-hiem-y-te-them-nhieu-thuoc-dich-vu-duoc-quy-chi-tra-20260514223748431.htm', accessed: '2026-12-02' },
  { id: 'hatinh-bhyt', title: { vi: 'Cổng TTĐT Hà Tĩnh 05/06/2026 — BHYT với thuốc ung thư chi phí cao', zh: '河靜省入口網 2026-06-05——高價癌症藥物與 BHYT' }, short: 'hatinh.gov.vn', url: 'https://hatinh.gov.vn/vi/page/du-lich/bai-viet/bo-y-te-thong-tin-ve-bhyt-voi-thuoc-ung-thu-chi-phi-cao', accessed: '2026-12-02' },
  { id: 'vcci-bhyt', title: { vi: 'VCCI 22/10/2025 — Các mức hưởng BHYT theo Luật 51/2024/QH15', zh: 'VCCI 2025-10-22——51/2024/QH15 號法 BHYT 給付等級' }, short: 'VCCI', url: 'https://vcci.com.vn/en/news/cac-muc-huong-bhyt-theo-quy-dinh-moi', accessed: '2026-12-02' },
  { id: 'gso-income', title: { vi: 'Đại biểu Nhân dân 13/07/2026 — Thu nhập bình quân 6 triệu đồng/người/tháng (KSMS 2025)', zh: 'Đại biểu Nhân dân 2026-07-13——人均月收入 600 萬越盾（2025 生活水準調查）' }, short: { vi: 'TCTK / ĐBND', zh: '越南統計局' }, url: 'https://daibieunhandan.vn/thu-nhap-binh-quan-cua-nguoi-viet-dat-6-trieu-dong-thang-10423417.html', accessed: '2026-12-02' },
  { id: 'baophapluat-117', title: { vi: 'Báo Pháp luật 25/08/2025 — 11,7% dân số có BHNT; SGGP 07/08/2025 — ~11% cuối 2024; QĐ 07/QĐ-TTg', zh: 'Báo Pháp luật 2025-08-25——11.7% 人口持有壽險；SGGP；07/QĐ-TTg 號決定' }, short: { vi: 'Báo Pháp luật / SGGP', zh: 'Báo Pháp luật / SGGP' }, url: 'https://baophapluat.vn/chi-11-7-dan-so-co-bao-hiem-nhan-tho-minh-bach-phap-ly-de-xoa-khoang-trong-an-sinh.html', accessed: '2026-12-02' },
  { id: 'swissre-sigma', title: { vi: 'Swiss Re Institute — sigma 2/2026 World insurance (dữ liệu từng nước cần trích xuất)', zh: 'Swiss Re Institute——sigma 2/2026（各國數據待取得）' }, short: 'Swiss Re sigma', url: 'https://www.swissre.com/institute/research/sigma-research/sigma-2026-07-world-insurance.html', accessed: '2026-12-02' },
  { id: 'geo', title: { vi: 'Bản đồ: geoBoundaries VNM ADM0 (CC BY 4.0)', zh: '地圖：geoBoundaries VNM ADM0（CC BY 4.0）' }, short: 'geoBoundaries', url: 'https://www.geoboundaries.org/', accessed: '2026-12-02' }
]
};
