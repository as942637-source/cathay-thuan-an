/* =========================================================
   I18N — all static copy, Vietnamese (default) + Traditional Chinese.
   Rule of the redesign: one idea per screen, headlines ≤ 2 lines,
   body ≤ 2–3 short sentences. Detail lives in expandable blocks / the sources modal.
   Add a key in BOTH languages. HTML uses data-i18n="key".
   ========================================================= */
window.I18N = {
vi: {
  'nav.home': 'TRANG CHỦ', 'nav.about': 'VỀ CATHAY', 'nav.mission': 'SỨ MỆNH BẢO HIỂM', 'nav.career': 'CƠ HỘI NGHỀ NGHIỆP', 'nav.allen': 'VỀ ALLEN', 'nav.contact': 'LIÊN HỆ',
  'a11y.skip': 'Bỏ qua đến nội dung chính', 'a11y.menu': 'Mở menu', 'a11y.compare': 'Thanh so sánh ảnh 1995 và hôm nay',

  'hero.eyebrow': 'Văn phòng Thuận An · Cathay Life Việt Nam',
  'hero.line': 'Một sự nghiệp thay đổi cuộc đời — của bạn, và của những gia đình bạn bảo vệ.',
  'hero.cta': 'Bắt đầu hành trình', 'hero.scroll': 'Cuộn để khám phá',

  'legacy.title': 'Hơn sáu thập kỷ xây dựng niềm tin.',
  'legacy.lede': 'Từ một văn phòng nhỏ ở Đài Bắc đến một trong những tập đoàn tài chính lớn nhất châu Á.',

  'women.kicker': 'Phụ nữ & sự nghiệp',
  'women.title': 'Nhiều người mẹ đã biến sự quan tâm thành sự nghiệp.',
  'women.lede': 'Sự thấu hiểu gia đình là lợi thế lớn nhất của người tư vấn.',
  'women.note': 'Câu chuyện thương hiệu — không phải tư liệu về việc thành lập công ty.',
  'women.altThen': 'Ảnh tư liệu năm 1995: các nữ tư vấn viên.', 'women.altNow': 'Đội ngũ Văn phòng Thuận An hôm nay.', 'age.photoAlt': 'Ba tư vấn viên trẻ mặc vest, giơ nắm tay đầy quyết tâm.',
  'women.then': '1995', 'women.now': 'HÔM NAY', 'women.drag': 'Kéo để so sánh',

  'paths.title': 'Ba điểm xuất phát. Một hướng đi.',
  'paths.p1': 'Phụ nữ', 'paths.p1d': 'Chủ động thời gian, vừa chăm lo gia đình vừa phát triển sự nghiệp.',
  'paths.p2': 'Người trẻ', 'paths.p2d': 'Phát triển theo năng lực, không phải theo tuổi tác.',
  'paths.p3': 'Người có kinh nghiệm', 'paths.p3d': 'Biến trải nghiệm sống thành giá trị cho khách hàng.',
  'paths.end': 'Cùng một con đường: trưởng thành.',

  'rank.kicker': 'Tầm vóc thế giới',
  'rank.big': 'trong 100 thương hiệu bảo hiểm giá trị nhất thế giới',
  'rank.bigSub': 'Brand Finance Insurance 100 · 2026',
  'scale.title': 'Quy mô tạo nên sự vững vàng.',
  'engines.title': 'Ba động cơ. Một tập đoàn.',

  'map.kicker': 'Cathay Life Việt Nam',
  'map.title': 'Từ một thành phố, đến khắp Việt Nam.',
  'map.final': 'Từ một thành phố đến mạng lưới phục vụ toàn quốc.',
  'map.branches': 'chi nhánh chính', 'map.locations': 'điểm kinh doanh toàn quốc (2025)',
  'map.home': 'Văn phòng Thuận An', 'map.year': 'NĂM',
  'ui.map.islandsHS': 'Quần đảo Hoàng Sa', 'ui.map.islandsTS': 'Quần đảo Trường Sa',

  'story.kicker': 'Vì sao cần bảo hiểm',
  'story.s1t': 'Một gia đình bình thường', 'story.s1d': 'Một mái nhà, ba con người, những ngày bình yên.',
  'story.s2t': 'Một rủi ro bất ngờ', 'story.s2d': 'Người cha đổ bệnh. Hóa đơn bắt đầu chồng chất.',
  'story.s3t': 'Gánh nặng của gia đình', 'story.s3d': 'Người mẹ một mình gồng gánh. Cuốn sách của con dần khép lại.',
  'story.b1': 'Chi phí y tế', 'story.b2': 'Chi tiêu gia đình', 'story.b3': 'Thu nhập gián đoạn', 'story.b4': 'Việc học của con',
  'story.s4t': 'Cùng nhau bảo vệ', 'story.s4d': 'Nhiều gia đình, mỗi nhà góp một phần nhỏ.',
  'story.s5t': 'Sức mạnh của bảo hiểm', 'story.s5d': 'Sự bảo vệ trở về đúng lúc gia đình cần.',
  'story.line1': 'Bảo hiểm là sự chia sẻ rủi ro giữa nhiều người.',
  'story.line2a': 'Hôm nay bạn giúp đỡ người khác.', 'story.line2b': 'Ngày mai, có thể chính bạn sẽ cần được giúp đỡ.',
  'story.cost': 'CHI PHÍ', 'story.unit': 'triệu',
  'story.note': 'Hoạt cảnh minh họa khái niệm. Quyền lợi thực tế tùy theo điều khoản hợp đồng và kết quả xét duyệt bồi thường.',

  'costs.kicker': 'Con số thật',
  'costs.title': 'Một chẩn đoán có thể thay đổi cả ngân sách gia đình.',
  'costs.more': 'Xem bảng chi phí chi tiết', 'costs.src': 'Nguồn',
  'calc.title': 'Thử tính áp lực tài chính', 'calc.tag': 'Mô phỏng minh họa',
  'calc.note': 'Giả định minh họa — không phải báo giá y tế hay tư vấn tài chính.',
  'ui.calc.scenario': 'Phác đồ', 'ui.calc.months': 'Thời gian điều trị', 'ui.calc.income': 'Thu nhập gia đình / tháng',
  'ui.calc.loss': 'Thu nhập bị gián đoạn', 'ui.calc.other': 'Chi phí phát sinh / tháng', 'ui.calc.bhyt': 'Bảo hiểm y tế',
  'ui.calc.medical': 'Chi phí điều trị', 'ui.calc.bhytPaid': 'BHYT chi trả', 'ui.calc.oop': 'Tự chi trả', 'ui.calc.incomeLoss': 'Thu nhập mất đi',
  'ui.calc.otherOut': 'Chi phí phát sinh', 'ui.calc.total': 'Tổng áp lực tài chính', 'ui.calc.unit': 'triệu', 'ui.calc.month': 'tháng',
  'ui.calc.pressure': '≈ {m} tháng thu nhập của cả gia đình',

  'gap.title': 'Cứ 100 người Việt, chỉ khoảng 12 người có bảo hiểm nhân thọ.',
  'gap.sub': 'Mục tiêu quốc gia là 18% vào năm 2030. Khoảng trống ấy cần những người tư vấn tận tâm.',
  'gap.def': 'Tỷ lệ dân số có hợp đồng BHNT — không phải tỷ lệ phí bảo hiểm/GDP.',

  'growth.kicker': 'Học tập không ngừng',
  'growth.title': 'Bạn không cần biết trước. Chúng tôi sẽ đào tạo.',
  'growth.lede': 'Chín bậc đào tạo, từ ngày đầu tiên đến vai trò lãnh đạo.',
  'mdrt.title': 'MDRT — chuẩn mực quốc tế của nghề tư vấn.',
  'mdrt.unit': 'tư vấn viên Cathay Life đạt chuẩn MDRT (2025)',
  'mdrt.note': 'Số liệu Cathay Life tại Đài Loan.',
  'exam.kicker': 'Bạn không đi một mình',
  'exam.title': 'Mỗi tháng, gần 15.000 người cùng bước vào phòng thi.',
  'exam.lede': 'Thi chứng chỉ đại lý bảo hiểm là bước chung của mọi người mới vào nghề — sinh viên, nhân viên văn phòng, các mẹ quay lại đi làm. Năm 2024, hơn 141.000 người đã thi đỗ. Bước tiếp theo có thể là của bạn.',
  'exam.crowd': 'Mỗi chấm ≈ 100 người thi trong một tháng',
  'exam.you': 'Bạn',
  'exam.stepsTitle': 'Con đường đến chứng chỉ',
  'exam.cta': 'Hỏi Allen về lịch học và lịch thi',
  'exam.note': 'Số liệu công khai của Bộ Tài chính. Kết quả thi phụ thuộc vào việc học và ôn tập của mỗi người.',

  'age.en': "YOUR AGE DOESN'T DEFINE YOUR FUTURE.",
  'age.title': 'Tuổi trẻ không giới hạn tương lai của bạn.',
  'age.lede': 'Sinh viên cũng có thể bắt đầu tại Cathay — học nhanh, làm thật, phát triển theo năng lực.',
  'age.photoCap': 'Những gương mặt trẻ của Cathay Life',
  'age.final1': 'Không quan trọng bạn bắt đầu từ đâu.', 'age.final2': 'Quan trọng là bạn muốn đi đến đâu.',
  'age.note': 'Lộ trình minh họa. Thăng tiến thực tế tùy theo quy định của công ty và kết quả cá nhân.',

  'career.kicker': 'Lộ trình nghề nghiệp',
  'career.title': 'Hai con đường. Bạn chọn hướng đi.',
  'career.sales': 'Chuyên gia kinh doanh', 'career.mgmt': 'Quản lý',
  'career.tap': 'Chạm vào từng bậc để xem',
  'career.pending': 'Điều kiện thăng tiến chính thức: Allen sẽ gửi bạn tài liệu của công ty.',
  'career.r1': 'Hoa hồng', 'career.r2': 'Thưởng thi đua', 'career.r3': 'Phụ cấp có điều kiện', 'career.r4': 'Thu nhập quản lý',
  'career.rnote': 'Theo quy định của công ty từng thời kỳ.',

  'income.en': 'BUILD YOUR INCOME. BUILD YOUR FUTURE.',
  'income.title': 'Xây dựng thu nhập hôm nay, tích lũy giá trị cho tương lai.',
  'income.l1': 'Hoa hồng năm đầu', 'income.l2': 'Hoa hồng tái tục', 'income.l3': 'Phát triển đội nhóm',
  'income.axisT': 'THỜI GIAN', 'income.axisY': 'THU NHẬP',
  'income.note': 'Minh họa cấu trúc thu nhập — không phải đường thu nhập được bảo đảm. Thu nhập thực tế phụ thuộc vào kết quả kinh doanh, hiệu lực hợp đồng, việc đóng phí tái tục, quy định hoa hồng và chính sách công ty.',
  'ren.title': 'Mỗi năm, nền tảng dày thêm.',
  'ren.lede': 'Khách hàng của năm nay có thể trở thành nền tái tục của năm sau — khi hợp đồng còn hiệu lực.',
  'ren.year': 'Năm {n}', 'ren.new': 'Hợp đồng mới', 'ren.renew': 'Tái tục (theo quy định)',
  'ren.y1': 'Xây dựng nền khách hàng.', 'ren.y2': 'Một phần khách hàng bước vào giai đoạn tái tục.',
  'ren.y3': 'Tích lũy thêm hợp đồng tái tục.', 'ren.y4': 'Tiếp tục phục vụ và quản lý khách hàng hiện có.',
  'ren.note': 'Nguồn thu nhập có cơ hội đa dạng hơn, nhưng vẫn cần phục vụ khách hàng, giữ chất lượng hợp đồng và phát triển khách hàng mới. Hoa hồng tái tục không được trả vĩnh viễn và tùy quy định.',

  'pt.en': 'PART-TIME TEAM INCOME = NEW ADVISOR DEVELOPMENT REWARD',
  'pt.title': 'Bạn phát triển — và giúp đồng đội cùng phát triển.',
  'pt.lede': 'Người mới có thể giới thiệu cộng tác viên bán thời gian. Khi đội nhận thù lao đủ điều kiện, công ty có thể có khoản thưởng tương ứng cho người mới theo chương trình.',
  'pt.partners': 'Số cộng tác viên', 'pt.pay': 'Tổng thù lao đủ điều kiện của đội',
  'pt.team': 'ĐỘI BÁN THỜI GIAN', 'pt.newbie': 'NGƯỜI MỚI',
  'pt.o1': 'Thù lao của đội', 'pt.o2': 'Thưởng tương ứng cho người mới', 'pt.o3': 'Tổng quy mô phát triển',
  'pt.per': '≈ {v} / người', 'pt.example': 'Ví dụ minh họa',
  'pt.confirm': 'Cần xác nhận theo quy định chính thức', 'pt.period': 'Thời gian chi trả', 'pt.conditions': 'Điều kiện', 'pt.allocation': 'Cách phân bổ', 'pt.cap': 'Mức trần', 'pt.tbc': 'Đang xác nhận',
  'pt.note': 'Không phải thu nhập được bảo đảm. Mặc định là ví dụ của văn phòng: 10 người · 300 triệu · 300 triệu.',

  'flex.title': 'Toàn thời gian hay bán thời gian — đều có chỗ cho bạn.',
  'flex.ft': 'Toàn thời gian', 'flex.ft1': 'Lộ trình thăng tiến đầy đủ', 'flex.ft2': 'Đào tạo chuyên sâu', 'flex.ft3': 'Xây dựng đội nhóm riêng',
  'flex.pt': 'Bán thời gian', 'flex.pt1': 'Chủ động sắp xếp thời gian', 'flex.pt2': 'Phù hợp sinh viên và người đang đi làm', 'flex.pt3': 'Có thể chuyển sang toàn thời gian',

  'allen.title': 'Từ Đài Loan đến Thuận An.',
  'allen.lede': 'Allen đã đi qua chính con đường bạn sắp bắt đầu.',

  'team.kicker': 'Đội ngũ Thuận An', 'team.title': 'Không chỉ là đồng nghiệp.',

  'join.title': 'Chương tiếp theo có thể là của bạn.',
  'join.lede': 'Trò chuyện cùng Allen qua Zalo — không áp lực, chỉ là một cuộc gặp gỡ.',
  'join.btn': 'Nhắn Zalo cho Allen', 'join.pending': 'Liên kết Zalo đang được cập nhật', 'join.qr': 'Danh thiếp Zalo của Allen (Weiting Chu) — mã QR', 'join.scan': 'Mở Zalo → Quét mã QR để kết bạn với Allen.',

  'footer.disclaimer': 'Trang giới thiệu tuyển dụng của Văn phòng Thuận An — không phải website chính thức của Cathay Life Việt Nam. Số liệu tập đoàn lấy từ nguồn công khai; nội dung về thu nhập và thăng tiến chỉ mang tính minh họa.',
  'footer.sources': 'Nguồn dữ liệu', 'footer.official': 'Website chính thức',
  'src.title': 'Nguồn dữ liệu & phương pháp',
  'src.lede': 'Số liệu được đối chiếu với nguồn công khai ngày 02/12/2026. Các nội dung minh họa đều được ghi chú tại chỗ.',
  'src.close': 'Đóng', 'src.accessed': 'Truy cập',
  'ui.source': 'Nguồn', 'ui.example': 'Minh họa'
},

zh: {
  'nav.home': '首頁', 'nav.about': '關於國泰', 'nav.mission': '保險使命', 'nav.career': '職涯機會', 'nav.allen': '關於 ALLEN', 'nav.contact': '聯絡我們',
  'a11y.skip': '跳至主要內容', 'a11y.menu': '開啟選單', 'a11y.compare': '1995 年與今日照片比較滑桿',

  'hero.eyebrow': '順安辦公室 · 越南國泰人壽',
  'hero.line': '一份改變人生的事業——改變你，也守護你服務的每個家庭。',
  'hero.cta': '開始旅程', 'hero.scroll': '向下探索',

  'legacy.title': '六十多年，累積信任。',
  'legacy.lede': '從台北的一間辦公室，到亞洲最大的金融集團之一。',

  'women.kicker': '女性與事業',
  'women.title': '許多母親，把關心變成了事業。',
  'women.lede': '懂得家庭，是顧問最大的優勢。',
  'women.note': '此為品牌敘事，並非公司創立史料。',
  'women.altThen': '1995 年史料照片：女性業務夥伴。', 'women.altNow': '今日的順安辦公室團隊。', 'age.photoAlt': '三位身穿西裝的年輕顧問握拳展現決心。',
  'women.then': '1995', 'women.now': '今日', 'women.drag': '拖曳比較',

  'paths.title': '三種起點，同一個方向。',
  'paths.p1': '女性', 'paths.p1d': '時間自主，兼顧家庭與事業。',
  'paths.p2': '年輕人', 'paths.p2d': '依能力發展，而不是依年齡。',
  'paths.p3': '有經驗者', 'paths.p3d': '把人生歷練化為客戶的價值。',
  'paths.end': '同一條路：成長。',

  'rank.kicker': '世界級品牌',
  'rank.big': '全球最具價值保險品牌 100 強',
  'rank.bigSub': 'Brand Finance Insurance 100 · 2026',
  'scale.title': '規模，帶來穩健。',
  'engines.title': '三大引擎，一個集團。',

  'map.kicker': '越南國泰人壽',
  'map.title': '從一座城市，走遍越南。',
  'map.final': '從一座城市，到遍布全國的服務網絡。',
  'map.branches': '主要分公司', 'map.locations': '全國營業據點（2025）',
  'map.home': '順安辦公室', 'map.year': '年份',
  'ui.map.islandsHS': '黃沙群島', 'ui.map.islandsTS': '長沙群島',

  'story.kicker': '為什麼需要保險',
  'story.s1t': '一個平凡的家庭', 'story.s1d': '一個家，三個人，平靜的日子。',
  'story.s2t': '意外的風險', 'story.s2d': '父親生病了，帳單開始累積。',
  'story.s3t': '家庭的重擔', 'story.s3d': '母親獨自撐著這個家，孩子的書慢慢合上。',
  'story.b1': '醫療費用', 'story.b2': '家庭開銷', 'story.b3': '收入中斷', 'story.b4': '孩子的學業',
  'story.s4t': '共同的保護', 'story.s4d': '許多家庭，各自拿出一小部分。',
  'story.s5t': '保險的力量', 'story.s5d': '保護，在家庭最需要的時候回來。',
  'story.line1': '保險，就是許多人共同分擔風險。',
  'story.line2a': '今天你幫助別人，', 'story.line2b': '明天也可能換成自己需要幫助。',
  'story.cost': '費用', 'story.unit': '百萬',
  'story.note': '概念示意動畫。實際保障依契約條款及理賠審核結果而定。',

  'costs.kicker': '真實的數字',
  'costs.title': '一次診斷，可能改變整個家庭的財務。',
  'costs.more': '查看詳細費用表', 'costs.src': '來源',
  'calc.title': '試算家庭財務壓力', 'calc.tag': '情境模擬',
  'calc.note': '示意假設——並非醫療報價或財務建議。',
  'ui.calc.scenario': '治療情境', 'ui.calc.months': '治療期間', 'ui.calc.income': '家庭月收入',
  'ui.calc.loss': '收入中斷比例', 'ui.calc.other': '每月額外支出', 'ui.calc.bhyt': '醫療保險 BHYT',
  'ui.calc.medical': '醫療費用', 'ui.calc.bhytPaid': 'BHYT 給付', 'ui.calc.oop': '自付金額', 'ui.calc.incomeLoss': '收入損失',
  'ui.calc.otherOut': '額外支出', 'ui.calc.total': '家庭財務壓力總額', 'ui.calc.unit': '百萬越盾', 'ui.calc.month': '個月',
  'ui.calc.pressure': '≈ 全家 {m} 個月的收入',

  'gap.title': '每 100 位越南人，僅約 12 人擁有壽險。',
  'gap.sub': '國家目標是 2030 年達到 18%。這個缺口，需要用心的顧問。',
  'gap.def': '持有壽險契約之人口比例——並非保費／GDP 滲透率。',

  'growth.kicker': '持續學習',
  'growth.title': '不需要先懂，我們會培訓你。',
  'growth.lede': '九個培訓階段，從第一天到領導者。',
  'mdrt.title': 'MDRT——顧問專業的國際標竿。',
  'mdrt.unit': '位國泰人壽顧問入選 MDRT（2025）',
  'mdrt.note': '國泰人壽台灣數據。',
  'exam.kicker': '你不是一個人',
  'exam.title': '每個月，將近 15,000 人一起走進考場。',
  'exam.lede': '考取保險代理人證照，是每一位新人都會走的一步——學生、上班族、重返職場的媽媽都一樣。2024 年就有超過 141,000 人考取證照。下一位，可以是你。',
  'exam.crowd': '每一點 ≈ 每月 100 位考生',
  'exam.you': '你',
  'exam.stepsTitle': '取得證照的路',
  'exam.cta': '向 Allen 詢問上課與考試時間',
  'exam.note': '數據來自越南財政部公開資料。考試結果取決於每個人的學習與準備。',

  'age.en': "YOUR AGE DOESN'T DEFINE YOUR FUTURE.",
  'age.title': '年齡不應該限制你的未來。',
  'age.lede': '大學生也能在國泰起步——快速學習、實際歷練、依能力發展。',
  'age.photoCap': '國泰人壽的年輕面孔',
  'age.final1': '起點不重要，', 'age.final2': '重要的是你想走到哪裡。',
  'age.note': '示意路徑。實際晉升依公司制度及個人表現而定。',

  'career.kicker': '職涯路徑',
  'career.title': '兩條路，由你選擇。',
  'career.sales': '業務專家路線', 'career.mgmt': '管理路線',
  'career.tap': '點選每一階查看',
  'career.pending': '正式晉升條件：Allen 會提供公司正式文件。',
  'career.r1': '佣金', 'career.r2': '競賽獎金', 'career.r3': '條件式津貼', 'career.r4': '管理津貼',
  'career.rnote': '依公司各期規定。',

  'income.en': 'BUILD YOUR INCOME. BUILD YOUR FUTURE.',
  'income.title': '建立今天的收入，累積未來的價值。',
  'income.l1': '初年度佣金', 'income.l2': '續期佣金', 'income.l3': '團隊發展',
  'income.axisT': '時間', 'income.axisY': '收入',
  'income.note': '收入結構概念示意，不是保證收入曲線。實際收入取決於業績、保單持續有效、續期保費繳納、佣金規定及公司制度。',
  'ren.title': '每一年，基礎更厚實。',
  'ren.lede': '今年的客戶，在保單持續有效時，可能成為明年的續期基礎。',
  'ren.year': '第 {n} 年', 'ren.new': '新契約', 'ren.renew': '續期（依制度）',
  'ren.y1': '建立客戶基礎。', 'ren.y2': '部分客戶進入續期階段。',
  'ren.y3': '累積更多續期保單。', 'ren.y4': '持續服務及管理既有客戶。',
  'ren.note': '收入來源有機會逐步多元，但仍需持續服務客戶、維持保單品質並開發新客戶。續期佣金並非永久給付，依制度規定。',

  'pt.en': 'PART-TIME TEAM INCOME = NEW ADVISOR DEVELOPMENT REWARD',
  'pt.title': '自己發展，也幫助夥伴發展。',
  'pt.lede': '新人可以招募兼職夥伴。當兼職夥伴取得符合制度的薪酬，公司可依相關計畫提供新人相應的配套獎勵。',
  'pt.partners': '兼職夥伴人數', 'pt.pay': '兼職團隊符合條件之薪酬總額',
  'pt.team': '兼職團隊', 'pt.newbie': '新人',
  'pt.o1': '兼職團隊薪酬總額', 'pt.o2': '新人配套獎勵', 'pt.o3': '團隊發展總體規模',
  'pt.per': '≈ 每人 {v}', 'pt.example': '示意範例',
  'pt.confirm': '須依正式公司制度確認', 'pt.period': '給付期間', 'pt.conditions': '資格條件', 'pt.allocation': '分配方式', 'pt.cap': '上限', 'pt.tbc': '確認中',
  'pt.note': '並非保證收入。預設為辦公室提供之範例：10 人 · 3 億 · 3 億越盾。',

  'flex.title': '全職或兼職，都有你的位置。',
  'flex.ft': '全職', 'flex.ft1': '完整晉升路線', 'flex.ft2': '深度專業培訓', 'flex.ft3': '建立自己的團隊',
  'flex.pt': '兼職', 'flex.pt1': '時間自主安排', 'flex.pt2': '適合學生與上班族', 'flex.pt3': '可轉為全職',

  'allen.title': '從台灣，到順安。',
  'allen.lede': 'Allen 走過的，正是你即將開始的路。',

  'team.kicker': '順安團隊', 'team.title': '不只是同事。',

  'join.title': '下一個篇章，可能屬於你。',
  'join.lede': '透過 Zalo 和 Allen 聊聊——沒有壓力，只是認識彼此。',
  'join.btn': '用 Zalo 聯絡 Allen', 'join.pending': 'Zalo 連結更新中', 'join.qr': 'Allen（Weiting Chu）的 Zalo 名片 QR 碼', 'join.scan': '打開 Zalo → 掃描 QR 碼，加 Allen 為好友。',

  'footer.disclaimer': '順安辦公室招募介紹網站——並非越南國泰人壽官方網站。集團數據取自公開來源；收入與晉升相關內容僅為示意。',
  'footer.sources': '資料來源', 'footer.official': '官方網站',
  'src.title': '資料來源與方法',
  'src.lede': '數據已於 2026-12-02 與公開來源核對。示意內容皆於原處標註。',
  'src.close': '關閉', 'src.accessed': '查閱',
  'ui.source': '來源', 'ui.example': '示意'
}
};

/* ---------- runtime ---------- */
(function () {
  const KEY = 'cathay-ta-lang';
  const params = new URLSearchParams(location.search);
  let lang = params.get('lang');
  if (lang !== 'vi' && lang !== 'zh') {
    try { lang = localStorage.getItem(KEY); } catch (e) { lang = null; }
  }
  if (lang !== 'vi' && lang !== 'zh') lang = 'vi';
  window.LANG = lang;

  window.t = function (key, vars) {
    let s = (I18N[window.LANG] && I18N[window.LANG][key]);
    if (s == null) s = I18N.vi[key];
    if (s == null) { console.warn('[i18n] missing', key); return key; }
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return s;
  };
  /* pick a {vi, zh} field from data */
  window.L = function (obj) {
    if (obj == null) return '';
    if (typeof obj === 'string' || typeof obj === 'number') return String(obj);
    return obj[window.LANG] != null ? obj[window.LANG] : (obj.vi != null ? obj.vi : '');
  };

  window.applyI18n = function (root) {
    root = root || document;
    root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-alt]').forEach(el => { el.alt = t(el.dataset.i18nAlt); });
    root.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    document.documentElement.lang = window.LANG === 'zh' ? 'zh-Hant' : 'vi';
    document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === window.LANG)));
  };

  window.setLang = function (next) {
    if (next === window.LANG) return;
    window.LANG = next;
    try { localStorage.setItem(KEY, next); } catch (e) { /* private mode */ }
    const url = new URL(location.href);
    url.searchParams.set('lang', next);
    history.replaceState(null, '', url);
    document.dispatchEvent(new CustomEvent('langchange', { detail: next }));
  };
})();
