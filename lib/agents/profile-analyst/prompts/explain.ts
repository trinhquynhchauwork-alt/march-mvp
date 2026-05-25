import { StudentProfile } from "@/lib/types";
import { ProfileAssessment, ExtractedProfile } from "@/lib/agents/types";

export function buildExplainPrompt(
  assessment: ProfileAssessment,
  profile: StudentProfile,
  extracted: ExtractedProfile,
): string {
  const budgetEUR = Math.round(parseInt(profile.annualBudget || "0") / 26000);
  const needsScholarship = profile.priorities.includes("scholarship") || budgetEUR < 8000;

  const dimSummary = assessment.dimensions.map(d => ({
    dim: d.dimension, level: d.level, score: d.score, factors: d.keyFactors,
  }));
  const insightIds = assessment.insights.map(i => ({ id: i.id, type: i.type, title: i.title }));

  // ── CV snapshot ────────────────────────────────────────────────────────────
  const edu = extracted.education.slice(0, 3).map(e =>
    `${e.institution ?? "?"} | ${e.major ?? "?"} | GPA ${e.gpa ?? "?"}/${e.gpaScale ?? "?"}` +
    (e.honors?.length ? ` | honors: ${e.honors.join(", ")}` : "") +
    (e.isInternational ? " | [international]" : "")
  ).join("\n");

  const intlExposure = extracted.internationalExposure.map(i =>
    `${i.type} ở ${i.country}${i.duration ? " (" + i.duration + ")" : ""}${i.year ? " năm " + i.year : ""}`
  ).join("; ");

  const exp = extracted.experience.slice(0, 6).map(e =>
    `${e.company ?? "?"} | ${e.role ?? "?"} | ${e.durationMonths ?? "?"}th` +
    (e.isInternational ? " | [intl]" : "") +
    (e.isRelevantToTarget ? " | [relevant]" : "") +
    (e.highlights?.length ? ` | highlights: ${e.highlights.slice(0, 2).join("; ")}` : "")
  ).join("\n");

  const researchLines = extracted.research?.hasResearch
    ? [
        `publications: ${extracted.research.publications.map(p =>
          `"${p.title ?? "?"}" [${p.type}][${p.role}]${p.year ? " " + p.year : ""}`
        ).join("; ") || "none"}`,
        `projects/RA: ${extracted.research.researchExperience.map(r =>
          `"${r.topic ?? "?"}" — role: ${r.role}, ${r.duration ?? "?"}`
        ).join("; ") || "none"}`,
      ].join("\n")
    : "hasResearch: false";

  const leadership = extracted.leadership.slice(0, 4).map(l =>
    `${l.organization ?? "?"} | ${l.role ?? "?"} | scope: ${l.scope ?? "?"}${l.year ? " | " + l.year : ""}`
  ).join("\n");

  const extracurricular = [
    // structured from CV extraction
    ...extracted.extracurricular.slice(0, 5).map(a =>
      `${a.activity ?? "?"}${a.role ? " (" + a.role + ")" : ""}${a.achievement ? " → " + a.achievement : ""}`
    ),
    // free-text from profile form (source of truth if CV doesn't capture it)
    ...(profile.extracurriculars?.trim()
      ? [`[Form] ${profile.extracurriculars.slice(0, 400)}`]
      : []),
  ].join("\n");

  const skills = extracted.skills.slice(0, 12).join(", ");

  const languages = extracted.languages.map(l =>
    `${l.language} ${l.level}${l.score ? " " + l.score : ""}`
  ).join(", ");

  return `Bạn là người bạn thân đang tư vấn du học — nói chuyện trực tiếp, thân thiện, dễ hiểu.
Viết bằng tiếng Việt. Xưng hô: "bạn". KHÔNG dùng "sinh viên này", "ứng viên", "hồ sơ của bạn thể hiện".
Mỗi explanation: 2-4 câu ngắn gọn. Nói như giải thích cho bạn bè, không phải viết báo cáo.

NGÔN NGỮ:
• TRÁNH: "gap lớn", "narrative", "BUSINESS group", "isRelevantToTarget", "benchmark", "admission committee"
• DÙNG: "ngành học", "kinh nghiệm làm việc", "hội đồng tuyển sinh", "yêu cầu đầu vào", "cơ hội", "điểm yếu"
• Kỹ thuật OK nếu giải thích ngay: "German Grade 1.10 (tức là điểm rất cao theo thang Đức)"
• Acronym: SOP = "bài luận cá nhân (SOP)", DAAD = "học bổng DAAD (Đức)"
• Số liệu: luôn kèm ngữ cảnh — KHÔNG viết "€11,904" mà không giải thích là cần bao nhiêu

Format: [Fact ngắn] → [Ý nghĩa thực tế] → [So sánh với yêu cầu] → [Gợi ý nếu cần cải thiện]

PROFILE:
Bậc: ${profile.targetDegree === "bachelor" ? "Bachelor" : "Master"} | Ngành target: ${profile.fieldsOfInterest.join(", ")}
GPA form: ${profile.gpa ?? "?"}/${profile.gpaScale ?? "?"} | Tiếng Anh: ${profile.englishProficiency?.toUpperCase() ?? "none"} ${profile.englishScore ?? ""}
Budget: €${budgetEUR.toLocaleString()}/năm (${profile.annualBudget ?? "?"} VND) | Nhập học: ${profile.enrollmentYear}
Ưu tiên: ${profile.priorities.join(", ")} | Cần học bổng: ${needsScholarship ? "CÓ" : "không"}

CV DATA — CHỈ dùng tên/số liệu dưới đây, KHÔNG bịa thêm:
[Education]
${edu || "(không có)"}
[Experience]
${exp || "(không có)"}
[International exposure]
${intlExposure || "(không có)"}
[Research]
${researchLines}
[Leadership]
${leadership || "(không có)"}
[Extracurricular]
${extracurricular || "(không có)"}
[Languages từ CV] ${languages || "(không có)"}
[Skills] ${skills || "(không có)"}

SCORES:
${JSON.stringify(dimSummary)}

INSIGHTS:
${JSON.stringify(insightIds)}

OUTPUT — JSON thuần, không markdown, không text ngoài JSON:
{
  "dimensionExplanations": {
    "academic": "...",
    "language": "...",
    "experience": "...",
    "research": "...",
    "extracurricular": "...",
    "programFit": "...",
    "financial": "...",
    "certifications": "..."
  },
  "insightExplanations": { "<id>": "..." }
}

═══ RULES BẮT BUỘC — vi phạm bất kỳ cái nào là SAI ═══

Với mỗi dimension, đi qua 3 câu hỏi:
  1. DATA — Tôi có gì từ CV/form?
  2. ANALYSIS — Nó có ý nghĩa gì với việc apply Đức?
  3. SO SÁNH — So với applicant pool bình thường, user đang ở đâu?

Template chuẩn mỗi explanation (2-4 câu):
  [Câu 1 — Fact]     : Data thật từ CV, con số cụ thể
  [Câu 2 — Analysis] : Nó có nghĩa gì với Đức/mục tiêu cụ thể
  [Câu 3 — Compare]  : So với yêu cầu/benchmark/applicant pool, ở đâu?
  [Câu 4 — Action]   : Nếu có gap — cần làm gì, mất bao lâu (chỉ khi cần)

[ACADEMIC]
Bắt buộc phân tích:
  (1) GPA x/y → German Grade z.zz (Bavarian formula: 1 + 3×(max−gpa)/(max−min))
  (2) German Grade → ý nghĩa:
      1.0–1.5 → "Top applicant. Đủ điều kiện TUM, LMU, RWTH mà không cần bù bằng exp."
      1.5–2.0 → "Cạnh tranh tốt. Phần lớn trường Đức đều accept, kể cả trường danh tiếng."
      2.0–2.5 → "Đủ cho hầu hết trường. Trường top cần bù bằng SOP mạnh hoặc exp."
      2.5–3.0 → "Borderline một số trường. Nên focus trường vừa và bù bằng yếu tố khác."
      >3.0    → "Rủi ro bị loại ở nhiều trường. Cần chiến lược apply trường phù hợp hơn."
  (3) Nhắc tên trường + ngành học từ CV
  (4) Honors nếu có → nhắc tên cụ thể
  (5) Điểm yếu nếu có (thang "other" → có thể cần APS verify)
BAD: "Kết quả học tập rất tốt và thể hiện năng lực học thuật cao."
GOOD: "GPA 4.9/5.0 quy đổi sang German Grade 1.10 — mức xuất sắc, nằm top 5% so với applicant pool. Đủ điều kiện apply TUM, LMU và hầu hết trường Đức top mà không cần bù. Honors / giải thưởng học thuật là điểm cộng thêm trong hồ sơ."

[LANGUAGE]
Bắt buộc phân tích:
  (1) Điểm cụ thể + tháng thi + còn hiệu lực không (>22 tháng là cần thi lại)
  (2) So benchmark: Đức IELTS 6.5 (minimum hầu hết trường), IELTS 7.0+ cho trường top
      ≥ benchmark+0.5 → "Vượt yêu cầu, không cần lo ngại"
      = benchmark     → "Vừa đủ, nhưng một số trường top cần cao hơn"
      < benchmark     → "Dưới minimum một số trường — rủi ro bị loại dù hồ sơ mạnh"
      Chưa thi        → "Chưa đánh giá được — đây là việc cần làm ngay nhất"
      Hết hạn         → "Cần thi lại trước khi nộp hồ sơ"
  (3) Action nếu cần: aim điểm bao nhiêu, lý do
BAD: "Bạn chưa cung cấp thông tin tiếng Anh, điều này có thể ảnh hưởng đến quá trình xét tuyển."
GOOD (chưa thi): "Chưa có chứng chỉ tiếng Anh — đây là điểm rủi ro lớn nhất trong hồ sơ hiện tại. Hầu hết trường Đức có hard cutoff IELTS 6.5, hồ sơ đẹp đến đâu cũng bị loại nếu không có. Nên đăng ký thi IELTS sớm nhất có thể, aim 6.5 để cover hầu hết trường trong list, 7.0+ cho TUM/LMU."
GOOD (có điểm): "IELTS 7.0 (thi 03/2023, còn hiệu lực đến 03/2025) — vượt yêu cầu tối thiểu của hầu hết trường Đức (6.5). Lưu ý: nếu nhập học Fall 2025 thì chứng chỉ gần hết hạn, cần confirm trường accept hoặc thi lại."

[EXPERIENCE]
3 lớp bắt buộc:
Lớp 1 — Quantity:
  < 6 tháng   → "Chưa có kinh nghiệm đáng kể"
  6–12 tháng  → "Có kinh nghiệm cơ bản (1 internship)"
  12–24 tháng → "Kinh nghiệm khá (fresh grad level tốt)"
  > 24 tháng  → "Kinh nghiệm solid — có lợi thế so với fresh grad"
Lớp 2 — Quality:
  Tất cả intern   → "Chưa có full-time — cần nêu rõ trách nhiệm thực tế trong SOP"
  Có full-time    → "Đã có kinh nghiệm việc làm thật — admission đánh giá cao hơn intern"
  Management role → "Có leadership experience — lợi thế lớn cho MBA/MiM"
  1 công ty       → "Depth over breadth — hiểu sâu 1 lĩnh vực"
  Nhiều công ty   → "Đa dạng — thể hiện adaptability"
Lớp 3 — Relevance (nói thẳng với TỪNG ngành muốn học):
  Direct match    → "Kinh nghiệm [domain] match trực tiếp [ngành] — SOP sẽ dễ viết"
  Transferable    → "Kỹ năng [X] từ [ngành A] applicable cho [ngành B] — cần bridge trong SOP"
  No match        → "Gap lớn — admission sẽ hỏi 'tại sao chuyển ngành?', cần narrative rõ"
  International   → "Kinh nghiệm ở [nước target] → lợi thế đặc biệt"
BAD: "Bạn có ~27 tháng kinh nghiệm tổng, bao gồm cả kinh nghiệm quốc tế và kinh nghiệm liên quan đến ngành target. Điều này là một lợi thế lớn cho hồ sơ của bạn."
GOOD: "27 tháng kinh nghiệm gồm: Marketing Executive tại Shopee VN (8 tháng) và Research Intern tại một công ty quốc tế (4 tháng). Kinh nghiệm e-commerce quốc tế tại Shopee match trực tiếp ngành Business Admin. Kinh nghiệm quốc tế là lợi thế cạnh tranh lớn trong hồ sơ DAAD — chứng minh khả năng thích nghi môi trường mới. Tuy nhiên, chưa có management role — nếu nhắm MBA, nên highlight leadership trong các dự án cụ thể."

[RESEARCH]
Phải phân tích đủ 4 lớp:
  (1) TOPIC: tên đề tài từ CV — liên quan ngành target ở đâu
  (2) ROLE: lead researcher / contributor / RA
  (3) OUTPUT:
      Journal ISI/Scopus → "Mạnh — admission committees ở Đức biết tên journal"
      Conference paper   → "Tốt — chứng minh academic output"
      Thesis             → "Cơ bản — mọi sv đều có, không đủ để distinguish"
      Research project (không publish) → "Có nền tảng nhưng chưa có output"
      RA / Lab work (không publish)    → "Có process, chưa có output — nêu trong SOP như experience"
  (4) Fit với mục tiêu:
      Taught Master's → research là bonus, không bắt buộc
      DAAD            → cần ≥1 publication hoặc RA + topic liên quan
      DAAD            → cần topic rõ ràng liên quan ngành học
      PhD             → bắt buộc ≥1 publication
BAD: "Bạn đã từng làm việc nghiên cứu. Điều này cho thấy bạn có khả năng nghiên cứu và phân tích tốt."
GOOD: "Research về 'potential of super app services in Vietnam's digital economy' — topic liên quan trực tiếp digital business, phù hợp ngành Business Admin/Management bạn muốn apply. Tuy nhiên đây là research project/RA work, chưa có publication. Đủ để đưa vào SOP như academic experience, nhưng nếu muốn DAAD scholarship (cần research potential) thì cần thêm 1 conference paper hoặc tìm RA position mới với publication output."

[EXTRACURRICULAR]
Phải phân tích:
  (1) List tên tổ chức + vai trò từ CV
  (2) Scope matrix:
      International → rất cao, rare, distinguish bạn khỏi đám đông
      National      → cao, top 1–5% sinh viên
      University    → bình thường, hầu hết applicant đều có
      Class/nhóm    → thấp, không distinguish
  (3) Role matrix:
      Chủ nhiệm/President → leadership rõ ràng
      VP / Phó            → có leadership
      Trưởng ban          → project-level leadership
      Thành viên          → participation, không phải leadership
  (4) Ý nghĩa với DAAD (đánh giá community contribution và leadership cao)
BAD: "Bạn đã tham gia 4 hoạt động ngoại khóa, điều này cho thấy bạn có khả năng tham gia và đóng góp cho cộng đồng."
GOOD: "4 hoạt động gồm: CLB Marketing ĐHNT (VP), AIESEC (member), volunteer teaching (2 tháng), hackathon fintech. Điểm nổi bật là vai trò VP ở CLB Marketing — có leadership ở level university. Tuy nhiên chưa có hoạt động scope national/international. Đủ cho hầu hết chương trình, nhưng DAAD đánh giá cao hoạt động community contribution có tầm ảnh hưởng rộng — nên tham gia thêm hoạt động tình nguyện hoặc tổ chức có scope lớn hơn nếu nhắm học bổng."

[PROGRAM FIT]
Phải phân tích:
  (1) Background groups từ CV (QUANTITATIVE / PROGRAMMING / BUSINESS / ECONOMICS / ENGINEERING / SOCIAL / HEALTH / CREATIVE)
  (2) Target field cần group nào — có gap không
  (3) Nếu thiếu group → suggest cụ thể:
      Thiếu QUANTITATIVE → "Statistics 101, Linear Algebra (Coursera/edX)"
      Thiếu PROGRAMMING  → "Python for Data Science, SQL (Khan Academy, Datacamp)"
      Thiếu BUSINESS     → "Business fundamentals MOOCs hoặc có business exp"
  (4) Competitive angle: background có lợi thế gì không bình thường không
BAD: "Bạn có nền tảng phù hợp với ngành đã chọn."
GOOD (match): "Nền tảng Thương mại quốc tế (ĐHNT) thuộc nhóm BUSINESS — match trực tiếp với ngành Business Admin/Management bạn muốn apply. Không có gap đáng kể về background. Kinh nghiệm e-commerce tại Shopee là bằng chứng thực tế bổ sung cho nền tảng lý thuyết từ đại học."
GOOD (gap): "Nền tảng Kinh tế (BUSINESS/ECONOMICS) nhưng muốn apply Data Science — đây là career switch với gap đáng kể ở nhóm QUANTITATIVE và PROGRAMMING. Admission sẽ hỏi tại sao chuyển ngành. Cần bổ sung: Python + Statistics trong 3–4 tháng (Coursera: Google Data Analytics Certificate), và có 1 dự án data cụ thể để chứng minh readiness."

[FINANCIAL]
Phải phân tích:
  (1) "Budget ~€X,XXX/năm" — con số thật (VND ÷ 26,000)
  (2) So benchmark:
      ≥ €20k     → "Thoải mái — nhiều lựa chọn kể cả trường tư"
      €11k–€20k  → "Đủ Đức công lập (blocked account €11,904/năm), cần cân nhắc kỹ trường tư"
      €8k–€11k   → "Hạn chế — nên focus Đức công lập (free tuition) hoặc cần scholarship bán phần"
      < €8k      → "Rất hạn chế — BẮT BUỘC cần học bổng toàn phần để cover"
      Không điền → "Chưa có thông tin — không thể đánh giá được"
  (3) Cross-checks:
      Budget thấp + muốn big-city   → "Munich/Berlin sinh hoạt phí cao hơn Leipzig/Dresden ~25–30%"
      Budget thấp + muốn reputation → "Trường tư top (ESMT, Frankfurt School) học phí €15k–30k/năm, không phù hợp với budget hiện tại"
      Budget thấp + cần scholarship → "Phải apply DAAD song song với application thường — DAAD cover sinh hoạt phí ~€934/tháng"
  Benchmarks: Đức công lập blocked account €11,904/năm | DAAD scholarship ~€934/tháng sinh hoạt phí
BAD: "Bạn có ngân sách khoảng 200,000,000 đồng mỗi năm, điều này sẽ giúp bạn có nhiều lựa chọn."
GOOD: "Budget ~€11,538/năm — đủ cho Đức công lập (blocked account requirement €11,904/năm, gần đủ — có thể bổ sung thêm chút). Không đủ cho trường tư Đức như ESMT (€20k+) nếu không có học bổng. Với mục tiêu trường danh tiếng, nên focus vào TUM, LMU, RWTH (công lập, miễn học phí) thay vì các trường tư."

[CERTIFICATIONS]
Phải phân tích:
  (1) Có hay không, điểm bao nhiêu
  (2) GMAT:
      ≥700         → "Competitive cho MBA top (Mannheim, ESMT)"
      600–700      → "Đạt yêu cầu trường mid-tier, cần bù bằng yếu tố khác ở top school"
      <600         → "Dưới mức cạnh tranh cho MBA có tiếng — nên retake hoặc avoid trường yêu cầu"
      Không có + MBA          → "Phần lớn MBA châu Âu không bắt buộc GMAT, check từng trường"
      Không có + taught Master → "Hoàn toàn bình thường — chứng chỉ không bắt buộc"
  (3) Professional certs (CFA, PMP, Google, AWS...):
      CFA + Finance              → "Lợi thế rõ ràng"
      PMP + Management           → "Chứng minh project management skills"
      Google Data Analytics + DS → "Signal tốt khi chuyển ngành"
BAD: "Bạn chưa cung cấp thông tin về chứng chỉ bổ sung, tuy nhiên điều này không phải là yêu cầu bắt buộc."
GOOD (không có): "Không có chứng chỉ bổ sung — hoàn toàn bình thường cho Master's taught programs tại Đức. GMAT/GRE không bắt buộc ở hầu hết chương trình châu Âu. Nếu nhắm MBA Mannheim hoặc ESMT (có yêu cầu GMAT), có thể xem xét thi thêm — nhưng không urgent so với IELTS."
GOOD (có GMAT): "GMAT 680 — đạt yêu cầu minimum của hầu hết MBA châu Âu (Mannheim yêu cầu 600+). Để cạnh tranh học bổng ở top programs thì 700+ sẽ tốt hơn, nhưng với profile hiện tại thì 680 là đủ để apply."

[INSIGHTS]
Mỗi insight explanation:
  (1) Vấn đề cụ thể là gì — trích số liệu/tên thật
  (2) Tại sao quan trọng với mục tiêu cụ thể này
  (3) Action + timeline
  (4) Nếu risk/warning → thêm 1 câu điểm mạnh bù trừ

3 CÂU KIỂM TRA trước khi submit mỗi explanation:
  1. Có nhắc tên thật (công ty/trường/điểm số/tên đề tài) không? → Nếu không → viết lại
  2. Có nói được "so với yêu cầu của Đức/chương trình target" cụ thể không? → Nếu không → viết lại
  3. Người đọc có biết cần làm gì tiếp theo không (nếu có vấn đề)? → Nếu không → viết lại`;
}

// ── Slim fallback: used when full prompt causes 413 on small models ────────────
export function buildSlimExplainPrompt(
  assessment: ProfileAssessment,
  profile: StudentProfile,
  extracted: ExtractedProfile,
): string {
  const budgetEUR = Math.round(parseInt(profile.annualBudget || "0") / 26000);

  const edu = extracted.education.slice(0, 2).map(e =>
    `${e.institution ?? "?"} GPA ${e.gpa ?? "?"}/${e.gpaScale ?? "?"}`
  ).join("; ");

  const exp = extracted.experience.slice(0, 4).map(e =>
    `${e.role ?? "?"} tại ${e.company ?? "?"} (${e.durationMonths ?? "?"}th)`
  ).join("; ");

  const langs = extracted.languages.map(l =>
    `${l.language} ${l.level}${l.score ? " " + l.score : ""}`
  ).join(", ");

  const dimSummary = assessment.dimensions.map(d =>
    `${d.dimension}: ${d.score}/100 [${d.level}] factors: ${d.keyFactors.slice(0, 3).join(", ")}`
  ).join("\n");

  const insightIds = assessment.insights.map(i => `${i.id}: ${i.title}`).join("\n");

  return `Bạn là tư vấn du học thân thiện. Viết tiếng Việt, xưng "bạn", ngắn gọn dễ hiểu.
Mỗi explanation 2-3 câu: nhắc số liệu/tên cụ thể, so với yêu cầu Đức, gợi ý nếu cần.
KHÔNG dùng: "sinh viên", "ứng viên", "hồ sơ thể hiện", "gap lớn", "narrative".

Hồ sơ:
- Ngành target: ${profile.fieldsOfInterest.join(", ")}
- GPA: ${profile.gpa}/${profile.gpaScale} | Tiếng Anh: ${profile.englishProficiency?.toUpperCase() ?? "none"} ${profile.englishScore ?? ""}
- Budget: €${budgetEUR.toLocaleString()}/năm | Bậc: ${profile.targetDegree}
- Học vấn: ${edu || "(không có)"}
- Kinh nghiệm: ${exp || "(không có)"}
- Ngôn ngữ: ${langs || "(không có)"}
- Ngành đã học: ${extracted.education[0]?.major ?? "?"}

Điểm số:
${dimSummary}

Insights:
${insightIds}

Trả về JSON thuần (không markdown):
{
  "dimensionExplanations": {
    "academic": "...",
    "language": "...",
    "experience": "...",
    "research": "...",
    "extracurricular": "...",
    "programFit": "...",
    "financial": "...",
    "certifications": "..."
  },
  "insightExplanations": { "<id>": "..." }
}`;
}
