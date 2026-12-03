/**
 * Starter knowledge base, built ONLY from content already published on the recruitment website
 * (sources in SOURCES.md) and from public law. Rule: company policy (commission, renewal, rewards,
 * ranks, promotion thresholds) is seeded as PENDING_REVIEW placeholders — the AI never uses them until
 * Allen replaces the text with the official rule and approves it.
 */
export interface SeedDoc {
  title: string; category: string; topic_key: string; language: "vi" | "zh" | "en" | "all";
  approval_status: "approved" | "pending_review" | "draft"; source: string; document_content: string;
}

const SITE = "Website tuyển dụng Văn phòng Thuận An (đã công bố, nguồn trong SOURCES.md)";

export const SEED_DOCS: SeedDoc[] = [
  {
    title: "Giới thiệu Cathay Life", category: "company", topic_key: "company.intro", language: "vi", approval_status: "approved", source: SITE,
    document_content: `Cathay Life (Cathay Life Insurance) khai trương ngày 10/9/1962 tại Đài Bắc, Đài Loan. Năm 1964 công ty niêm yết và là công ty bảo hiểm tư nhân duy nhất khi đó công khai báo cáo tài chính. Năm 2001 thành lập Tập đoàn Tài chính Cathay (Cathay Financial Holdings) với sáu công ty con.

Cathay Life được cấp phép tại Việt Nam năm 2007 và ra mắt năm 2008 — là doanh nghiệp bảo hiểm nhân thọ Đài Loan đầu tiên tại Việt Nam. Trụ sở chính ở TP. Hồ Chí Minh; mạng lưới có 6 chi nhánh chính và hơn 120 điểm kinh doanh trên toàn quốc (số liệu năm 2025).

Năm 2026 Cathay Life xếp hạng 28 trong Brand Finance Insurance 100 (100 thương hiệu bảo hiểm giá trị nhất thế giới) và là thương hiệu bảo hiểm nhân thọ số 1 Đài Loan trong bảng xếp hạng. Năm 2021 có 2.354 tư vấn viên Cathay Life (Đài Loan) đạt chuẩn MDRT, đứng thứ 4 thế giới.

Lưu ý: trang tuyển dụng là của Văn phòng Thuận An, không phải website chính thức của Cathay Life Việt Nam.`,
  },
  {
    title: "國泰人壽簡介", category: "company", topic_key: "company.intro", language: "zh", approval_status: "approved", source: SITE,
    document_content: `國泰人壽於 1962 年 9 月 10 日在台北開業，1964 年股票上市，是當時唯一財務公開的民營保險公司。2001 年成立國泰金控，擁有六家子公司。

國泰人壽 2007 年取得越南執照、2008 年開業，是首家進入越南的台灣壽險公司。總公司位於胡志明市，在越南有 6 家主要分公司及 120 個以上營業據點（2025 年資料）。

2026 年國泰人壽在 Brand Finance 全球保險品牌 100 強中排名第 28，穩居台灣壽險業第一。2021 年國泰人壽（台灣）有 2,354 人入選 MDRT，全球第 4。

注意：本招募網站屬於順安辦公室，並非越南國泰人壽官方網站。`,
  },
  {
    title: "Văn phòng Cathay Life Thuận An", category: "office", topic_key: "office.intro", language: "vi", approval_status: "approved", source: SITE,
    document_content: `Văn phòng Thuận An là một văn phòng kinh doanh của Cathay Life Việt Nam tại khu vực Thuận An (Bình Dương cũ, nay thuộc TP. Hồ Chí Minh). Quản lý văn phòng là Allen (Weiting Chu), gia nhập Cathay Life năm 2016 tại Đài Loan trước khi đến Việt Nam.

Đội ngũ văn phòng tham gia các hoạt động cộng đồng như thăm mái ấm trẻ em, gian hàng tư vấn sức khỏe tại bệnh viện và các buổi sinh hoạt đội nhóm.

Văn phòng tuyển cả tư vấn viên toàn thời gian và bán thời gian; không yêu cầu kinh nghiệm bảo hiểm trước — văn phòng đào tạo từ đầu. Liên hệ: nhắn Zalo cho Allen (mã QR trên trang tuyển dụng). Địa chỉ văn phòng sẽ được gửi khi xác nhận lịch hẹn.`,
  },
  {
    title: "順安辦公室介紹", category: "office", topic_key: "office.intro", language: "zh", approval_status: "approved", source: SITE,
    document_content: `順安辦公室是越南國泰人壽在順安地區（原平陽省，現屬胡志明市）的業務辦公室，經理為 Allen（Weiting Chu），2016 年在台灣加入國泰人壽，之後來到越南。

團隊參與社區活動，例如探訪兒童之家、醫院健康諮詢攤位及團隊聚會。

辦公室同時招募正職與兼職顧問，不需要保險經驗，辦公室會從頭培訓。聯絡方式：透過 Zalo 聯絡 Allen（招募網站上有 QR 碼）。確認面談時間後會提供辦公室地址。`,
  },
  {
    title: "Công việc tư vấn viên toàn thời gian", category: "full_time", topic_key: "work.full_time", language: "vi", approval_status: "approved", source: SITE,
    document_content: `Tư vấn viên toàn thời gian tìm hiểu nhu cầu bảo vệ tài chính của khách hàng và gia đình họ, tư vấn giải pháp bảo hiểm nhân thọ phù hợp, và chăm sóc khách hàng lâu dài.

Điểm nổi bật của hướng toàn thời gian: lộ trình thăng tiến đầy đủ theo hai con đường (chuyên gia kinh doanh hoặc quản lý), đào tạo chuyên sâu, và cơ hội xây dựng đội nhóm riêng.

Cấu trúc thu nhập (minh họa, không phải thu nhập được bảo đảm): hoa hồng năm đầu, hoa hồng tái tục khi hợp đồng còn hiệu lực theo quy định, và thu nhập từ phát triển đội nhóm; ngoài ra có thể có thưởng thi đua và phụ cấp có điều kiện theo quy định của công ty từng thời kỳ. Thu nhập thực tế phụ thuộc vào kết quả kinh doanh, hiệu lực hợp đồng, việc đóng phí tái tục, quy định hoa hồng và chính sách công ty.`,
  },
  {
    title: "Công việc bán thời gian", category: "part_time", topic_key: "work.part_time", language: "vi", approval_status: "approved", source: SITE,
    document_content: `Hình thức bán thời gian phù hợp với sinh viên và người đang đi làm muốn có thêm nguồn thu nhập. Bạn chủ động sắp xếp thời gian, tham gia đào tạo, thi chứng chỉ đại lý bảo hiểm, rồi tư vấn cho người quen và khách hàng của mình.

Người bán thời gian có thể chuyển sang toàn thời gian khi sẵn sàng.

Văn phòng cũng có chương trình phát triển đội bán thời gian: người mới có thể giới thiệu cộng tác viên bán thời gian; khi đội nhận thù lao đủ điều kiện, công ty có thể có khoản thưởng tương ứng cho người mới theo chương trình. Thời gian chi trả, điều kiện, cách phân bổ và mức trần đang chờ văn phòng xác nhận bằng văn bản — chưa có con số chính thức.`,
  },
  {
    title: "全職與兼職工作", category: "full_time", topic_key: "work.overview", language: "zh", approval_status: "approved", source: SITE,
    document_content: `正職顧問：完整的晉升路徑（業務專家或管理兩條路）、深入培訓、建立自己的團隊。收入結構（示意，非保證收入）：首年佣金、契約有效時依規定的續期佣金、團隊發展收入，另依公司當期規定可能有競賽獎金及有條件津貼。

兼職：自主安排時間，適合學生及在職者；完成培訓並考取保險代理人證照後即可開始服務客戶；準備好後可以轉為正職。兼職團隊發展計畫的給付期間、資格條件、分配方式及上限仍待辦公室書面確認。`,
  },
  {
    title: "Đào tạo người mới", category: "training", topic_key: "training.overview", language: "vi", approval_status: "approved", source: SITE,
    document_content: `Bạn không cần biết trước về bảo hiểm — văn phòng sẽ đào tạo. Lộ trình đào tạo của Cathay gồm nhiều bậc, từ ngày đầu tiên đến vai trò lãnh đạo, kết hợp kiến thức sản phẩm, kỹ năng tư vấn và kỹ năng phát triển đội nhóm.

MDRT (Million Dollar Round Table) là chuẩn mực quốc tế của nghề tư vấn; Cathay Life tại Đài Loan có nhiều tư vấn viên đạt chuẩn MDRT.

Lịch học cụ thể cho người mới tại Thuận An: Allen sẽ gửi khi bạn đăng ký.`,
  },
  {
    title: "Quy trình thi chứng chỉ đại lý bảo hiểm (để văn phòng xác nhận)", category: "licensing", topic_key: "licensing.process", language: "vi", approval_status: "pending_review",
    source: "Luật Kinh doanh bảo hiểm 08/2022/QH15 Điều 125; Thông tư 69/2022/TT-BTC sửa đổi bởi Thông tư 85/2024/TT-BTC — cần văn phòng/pháp chế kiểm tra lại trước khi duyệt",
    document_content: `Điều kiện cá nhân làm đại lý bảo hiểm (Luật Kinh doanh bảo hiểm 2022, Điều 125): là công dân Việt Nam thường trú tại Việt Nam; có năng lực hành vi dân sự đầy đủ; có chứng chỉ đại lý bảo hiểm phù hợp với loại hình bảo hiểm.

Thi chứng chỉ: doanh nghiệp bảo hiểm (hoặc chi nhánh) tổ chức thi; đăng ký qua hệ thống của Bộ Tài chính. Bài thi gồm 40 câu trong 60 phút; đạt khi trả lời đúng từ 75% trở lên. Kết quả thi trên máy được thông báo trong vòng 3 ngày làm việc. Người không hoạt động đại lý trong 3 năm liên tục phải thi lại.

Văn phòng hướng dẫn đăng ký khóa học và lịch thi cho từng người. Việc xác nhận đủ điều kiện do công ty thực hiện, không do trợ lý AI.`,
  },
  {
    title: "Hoa hồng và cơ cấu thu nhập (CHỜ VĂN BẢN CHÍNH THỨC)", category: "commission", topic_key: "policy.commission", language: "vi", approval_status: "pending_review", source: "Chờ văn phòng cung cấp",
    document_content: `[CHƯA CÓ NỘI DUNG CHÍNH THỨC] Thay đoạn này bằng quy định hoa hồng chính thức của Cathay Life Việt Nam (tỷ lệ theo sản phẩm/năm hợp đồng, điều kiện chi trả). Không duyệt tài liệu này cho đến khi có văn bản của công ty.`,
  },
  {
    title: "Hoa hồng tái tục (CHỜ VĂN BẢN CHÍNH THỨC)", category: "renewal", topic_key: "policy.renewal", language: "vi", approval_status: "pending_review", source: "Chờ văn phòng cung cấp",
    document_content: `[CHƯA CÓ NỘI DUNG CHÍNH THỨC] Thay bằng lịch hoa hồng tái tục chính thức theo từng năm hợp đồng. Nguyên tắc đã công bố trên website: hoa hồng tái tục chỉ phát sinh khi hợp đồng còn hiệu lực và khách hàng tiếp tục đóng phí, không được trả vĩnh viễn, và tùy quy định công ty.`,
  },
  {
    title: "Thưởng phát triển đội bán thời gian (CHỜ VĂN BẢN CHÍNH THỨC)", category: "part_time_rewards", topic_key: "policy.part_time_rewards", language: "vi", approval_status: "pending_review", source: "Chờ văn phòng cung cấp",
    document_content: `[CHƯA CÓ NỘI DUNG CHÍNH THỨC] Cần: thời gian chi trả, điều kiện, cách phân bổ, mức trần, tỷ lệ thưởng tương ứng (ví dụ văn phòng đưa ra: 10 người, 300 triệu : 300 triệu — chỉ là ví dụ minh họa).`,
  },
  {
    title: "Cấp bậc kinh doanh và quản lý (CHỜ VĂN BẢN CHÍNH THỨC)", category: "ranks", topic_key: "policy.ranks", language: "vi", approval_status: "pending_review", source: "Chờ văn phòng cung cấp",
    document_content: `[CHƯA CÓ NỘI DUNG CHÍNH THỨC] Hai con đường: chuyên gia kinh doanh (SS → … → TOP SALES) và quản lý (UM → … → VP). Cần danh sách chức danh chính thức và điều kiện thăng tiến của từng bậc.`,
  },
  {
    title: "Điều kiện thăng tiến quản lý (CHỜ VĂN BẢN CHÍNH THỨC)", category: "promotion", topic_key: "policy.promotion", language: "vi", approval_status: "pending_review", source: "Chờ văn phòng cung cấp",
    document_content: `[CHƯA CÓ NỘI DUNG CHÍNH THỨC] Cần điều kiện thăng tiến (doanh số, số người trong đội, thời gian) và quyền lợi đi kèm từng bậc.`,
  },
  {
    title: "Quy trình phỏng vấn", category: "interview", topic_key: "interview.process", language: "vi", approval_status: "pending_review", source: "Bản nháp — văn phòng xác nhận",
    document_content: `Buổi gặp đầu tiên là một cuộc trò chuyện 30–45 phút với Allen tại văn phòng Thuận An hoặc qua gọi video Zalo: tìm hiểu mục tiêu của bạn, giới thiệu công việc, lộ trình đào tạo và trả lời câu hỏi. Không có bài kiểm tra. Sau buổi gặp, nếu cả hai bên muốn tiếp tục, văn phòng hướng dẫn hồ sơ và đăng ký khóa học/thi chứng chỉ.`,
  },
  {
    title: "Câu hỏi thường gặp", category: "faq", topic_key: "faq.general", language: "vi", approval_status: "approved", source: SITE,
    document_content: `Có cần kinh nghiệm không? Không. Văn phòng đào tạo từ đầu; người trẻ phát triển theo năng lực, người có kinh nghiệm sống biến trải nghiệm thành giá trị cho khách hàng.

Sinh viên có tham gia được không? Có thể bắt đầu theo hình thức bán thời gian nếu đáp ứng điều kiện của pháp luật và công ty (ví dụ đủ năng lực hành vi dân sự).

Thu nhập có được đảm bảo không? Không. Thu nhập phụ thuộc vào kết quả kinh doanh và quy định của công ty; các biểu đồ trên website chỉ minh họa cấu trúc thu nhập.

Vì sao nghề tư vấn bảo hiểm có ý nghĩa? Khoảng 12 trên 100 người Việt có bảo hiểm nhân thọ; mục tiêu quốc gia là 18% vào năm 2030. Bảo hiểm là sự chia sẻ rủi ro giữa nhiều người — người tư vấn giúp các gia đình được bảo vệ khi gặp rủi ro.`,
  },
];
