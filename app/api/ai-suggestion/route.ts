import Groq from "groq-sdk";
import { MARCH_SYSTEM_PROMPT } from "@/lib/system-prompt";
import { StudentProfile, LEVEL_LABELS, DEGREE_LABELS, PRIORITY_OPTIONS } from "@/lib/types";

interface SchoolMeta {
  country: string;
  city: string;
  tuitionMin: number; // EUR/year
  tuitionMax: number;
  tuitionLabel: string;
  livingPerMonth: number; // EUR/month
  qsRank: number; // numeric (midpoint for ranges)
  qsLabel: string;
  knownFor: string[];
  postgradVisa: string;
  notableFact: string;
  scholarshipNote: string; // DAAD specifics
}

const SCHOOL_META: Record<string, SchoolMeta> = {
  "Technical University of Munich": {
    country: "Đức", city: "Munich", tuitionMin: 0, tuitionMax: 300,
    tuitionLabel: "Miễn học phí + ~€150/kỳ admin",
    livingPerMonth: 1000, qsRank: 37, qsLabel: "QS #37 (2025)",
    knownFor: ["Engineering", "Computer Science", "Data Science", "Natural Sciences"],
    postgradVisa: "Job Seeker Visa 18 tháng",
    notableFact: "#1 technical university Germany; 4 Nobel laureates since 2000; spin-off capital of Europe",
    scholarshipNote: "DAAD: Cơ hội cao cho STEM — TUM là trường ưu tiên của DAAD. Deadline nộp: 15/11 hàng năm.",
  },
  "Ludwig Maximilian University of Munich": {
    country: "Đức", city: "Munich", tuitionMin: 0, tuitionMax: 300,
    tuitionLabel: "Miễn học phí + ~€150/kỳ admin",
    livingPerMonth: 1000, qsRank: 59, qsLabel: "QS #59 (2025)",
    knownFor: ["Medicine", "Social Sciences", "Law", "Natural Sciences", "Business"],
    postgradVisa: "Job Seeker Visa 18 tháng",
    notableFact: "Top 10 Europe for research; đào tạo nhiều giải Nobel y khoa và vật lý nhất Đức",
    scholarshipNote: "DAAD: Trung bình–Cao. LMU có nhiều chương trình hỗ trợ sinh viên quốc tế xuất sắc.",
  },
  "University of Mannheim": {
    country: "Đức", city: "Mannheim", tuitionMin: 3000, tuitionMax: 3000,
    tuitionLabel: "€1,500/kỳ = €3,000/năm (non-EU)",
    livingPerMonth: 800, qsRank: 325, qsLabel: "#1 Germany Business (CHE)",
    knownFor: ["Business Administration", "Finance", "Economics", "Marketing"],
    postgradVisa: "Job Seeker Visa 18 tháng",
    notableFact: "#1 Business school Germany theo CHE; alumni network rất mạnh ở Frankfurt banking sector",
    scholarshipNote: "DAAD: Trung bình. Mannheim có học bổng Deutschlandstipendium €300/tháng riêng — nộp qua trường sau khi được nhập học.",
  },
  "Friedrich-Alexander University Erlangen-Nürnberg": {
    country: "Đức", city: "Erlangen/Nuremberg", tuitionMin: 0, tuitionMax: 300,
    tuitionLabel: "Miễn học phí + ~€150/kỳ admin",
    livingPerMonth: 800, qsRank: 325, qsLabel: "QS #301-350",
    knownFor: ["Engineering", "Medicine", "Natural Sciences", "Economics"],
    postgradVisa: "Job Seeker Visa 18 tháng",
    notableFact: "Largest university in Bavaria; Siemens & Adidas headquartered 30 phút drive từ campus",
    scholarshipNote: "DAAD: Trung bình. Ít competitive hơn TUM/LMU — cơ hội tốt cho hồ sơ trung bình khá.",
  },
  "Goethe University Frankfurt": {
    country: "Đức", city: "Frankfurt", tuitionMin: 0, tuitionMax: 600,
    tuitionLabel: "Miễn học phí + ~€300/kỳ admin",
    livingPerMonth: 950, qsRank: 325, qsLabel: "QS #301-350",
    knownFor: ["Finance", "Economics", "Banking", "Law", "Social Sciences"],
    postgradVisa: "Job Seeker Visa 18 tháng",
    notableFact: "Trung tâm tài chính châu Âu — ECB, Deutsche Bank, Commerzbank, KPMG đều đặt headquarters tại Frankfurt",
    scholarshipNote: "DAAD: Trung bình. Finance/Economics → Cơ hội cao hơn nhờ vị trí địa lý đặc biệt.",
  },
  "Frankfurt School of Finance & Management": {
    country: "Đức", city: "Frankfurt", tuitionMin: 15000, tuitionMax: 30000,
    tuitionLabel: "€15,000–30,000/năm (trường tư)",
    livingPerMonth: 950, qsRank: 500, qsLabel: "FT Top 35 Europe",
    knownFor: ["Finance", "Banking", "Management", "FinTech"],
    postgradVisa: "Job Seeker Visa 18 tháng",
    notableFact: "Triple-accredited AACSB/EQUIS/AMBA; placement rate >95% trong finance & banking",
    scholarshipNote: "Không có DAAD do là trường tư. Có internal merit scholarships — nộp thẳng qua trường, cạnh tranh cao.",
  },
  "ESMT Berlin": {
    country: "Đức", city: "Berlin", tuitionMin: 20000, tuitionMax: 35000,
    tuitionLabel: "€20,000–35,000/năm (trường tư)",
    livingPerMonth: 900, qsRank: 500, qsLabel: "FT European Business School Top 20",
    knownFor: ["Management", "MBA", "Digital Transformation", "Leadership"],
    postgradVisa: "Job Seeker Visa 18 tháng",
    notableFact: "Founded by 25 European corporations including Deutsche Telekom, Siemens; corporate network trực tiếp",
    scholarshipNote: "Không có DAAD do là trường tư. Merit-based scholarship 10–30% học phí — competitive.",
  },
  "WHU - Otto Beisheim School of Management": {
    country: "Đức", city: "Vallendar", tuitionMin: 15000, tuitionMax: 25000,
    tuitionLabel: "€15,000–25,000/năm (trường tư)",
    livingPerMonth: 700, qsRank: 500, qsLabel: "#1 private business school Germany (FT)",
    knownFor: ["Management", "Finance", "Entrepreneurship"],
    postgradVisa: "Job Seeker Visa 18 tháng",
    notableFact: "#1 private business school Germany theo Financial Times; alumni rate employment >92%",
    scholarshipNote: "Không có DAAD. WHU có scholarships riêng — nộp khi apply admission.",
  },
  "Humboldt University Berlin": {
    country: "Đức", city: "Berlin", tuitionMin: 0, tuitionMax: 600,
    tuitionLabel: "Miễn học phí + ~€300/kỳ admin",
    livingPerMonth: 900, qsRank: 625, qsLabel: "QS #601-650",
    knownFor: ["Social Sciences", "Economics", "Law", "Natural Sciences", "Computer Science"],
    postgradVisa: "Job Seeker Visa 18 tháng",
    notableFact: "29 Nobel Prize alumni — nhiều nhất trong các đại học Đức; nơi học của Einstein, Marx, Hegel",
    scholarshipNote: "DAAD: Trung bình. QS không cao nhưng research reputation rất mạnh trong academia.",
  },
  "Freie Universität Berlin": {
    country: "Đức", city: "Berlin", tuitionMin: 0, tuitionMax: 600,
    tuitionLabel: "Miễn học phí + ~€300/kỳ admin",
    livingPerMonth: 900, qsRank: 98, qsLabel: "QS #98 (2025)",
    knownFor: ["Social Sciences", "Politics", "Biology", "Chemistry", "Computer Science"],
    postgradVisa: "Job Seeker Visa 18 tháng",
    notableFact: "German Excellence Initiative member; thuộc top 100 QS — ranking cao hơn nhiều người nghĩ",
    scholarshipNote: "DAAD: Cao — FU Berlin là đối tác chính của DAAD, đặc biệt Social Sciences & Humanities.",
  },
  "RWTH Aachen University": {
    country: "Đức", city: "Aachen", tuitionMin: 0, tuitionMax: 560,
    tuitionLabel: "Miễn học phí + ~€280/kỳ admin",
    livingPerMonth: 800, qsRank: 106, qsLabel: "QS #106 (2025)",
    knownFor: ["Engineering", "Computer Science", "Material Science", "Mechanical Engineering"],
    postgradVisa: "Job Seeker Visa 18 tháng",
    notableFact: "#1 Engineering university Germany; 17 Nobel laureates; Ford, Ericsson, Philips có R&D centers tại campus",
    scholarshipNote: "DAAD: Rất cao cho Engineering/CS — RWTH là partner đặc biệt của DAAD cho STEM research.",
  },
  "University of Cologne": {
    country: "Đức", city: "Cologne", tuitionMin: 0, tuitionMax: 560,
    tuitionLabel: "Miễn học phí + ~€280/kỳ admin",
    livingPerMonth: 850, qsRank: 325, qsLabel: "QS #301-350",
    knownFor: ["Business", "Economics", "Law", "Medicine", "Social Sciences"],
    postgradVisa: "Job Seeker Visa 18 tháng",
    notableFact: "Largest German university by enrollment (>50,000 students); Cologne là hub media & FMCG của Đức",
    scholarshipNote: "DAAD: Trung bình. Cologne nổi tiếng Business nhưng ít prestigious hơn Mannheim/Frankfurt cho Finance.",
  },
};

function lookupSchool(name: string): SchoolMeta & { displayName: string } {
  const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const cn = clean(name);

  // 1. Exact match
  if (SCHOOL_META[name]) return { ...SCHOOL_META[name], displayName: name };

  // 2. Cleaned exact match
  for (const [key, meta] of Object.entries(SCHOOL_META)) {
    if (clean(key) === cn) return { ...meta, displayName: key };
  }

  // 3. Substring match — key contains cleaned name or vice versa (≥12 chars)
  for (const [key, meta] of Object.entries(SCHOOL_META)) {
    const ck = clean(key);
    const overlap = Math.min(cn.length, ck.length);
    if (overlap >= 12 && (ck.includes(cn.slice(0, overlap)) || cn.includes(ck.slice(0, overlap)))) {
      return { ...meta, displayName: key };
    }
  }

  // 4. First-3-word match (handles abbreviations like "TUM" / "LMU" already normalized on client)
  const cn3 = cn.split(" ").slice(0, 3).join(" ");
  for (const [key, meta] of Object.entries(SCHOOL_META)) {
    const ck3 = clean(key).split(" ").slice(0, 3).join(" ");
    if (cn3 === ck3 && cn3.length > 4) return { ...meta, displayName: key };
  }

  // 5. Any shared significant word (≥6 chars)
  const cnWords = cn.split(" ").filter(w => w.length >= 6);
  for (const [key, meta] of Object.entries(SCHOOL_META)) {
    const ckWords = clean(key).split(" ");
    if (cnWords.some(w => ckWords.includes(w))) return { ...meta, displayName: key };
  }

  // Fallback — still run with whatever name was passed
  return {
    displayName: name, country: "N/A", city: "N/A",
    tuitionMin: 0, tuitionMax: 0, tuitionLabel: "Không có dữ liệu",
    livingPerMonth: 700, qsRank: 9999, qsLabel: "Không có dữ liệu",
    knownFor: [], postgradVisa: "N/A",
    notableFact: "Không có dữ liệu chi tiết",
    scholarshipNote: "Không có dữ liệu học bổng",
  };
}

function budgetToEur(vnd: string): number {
  return Math.round(parseInt(vnd || "0") / 26_000);
}

function buildSuggestionPrompt(profile: StudentProfile, schools: string[]): string {
  const priorities = profile.priorities ?? [];
  const budgetEur = budgetToEur(profile.annualBudget || "0");
  const priorityLabels = priorities
    .map(v => PRIORITY_OPTIONS.find(p => p.value === v)?.label)
    .filter(Boolean).join(", ");
  const fields = profile.fieldsOfInterest.join(", ") || "chưa xác định";

  // Build school data blocks
  const schoolMetas = schools.map(lookupSchool);
  const schoolDataBlock = schoolMetas.map((m, i) => {
    const annualMin = m.tuitionMin + m.livingPerMonth * 12;
    const annualMax = m.tuitionMax + m.livingPerMonth * 12;
    return `TRƯỜNG ${i + 1}: ${m.displayName}
- Quốc gia/Thành phố: ${m.country}, ${m.city}
- Học phí: ${m.tuitionLabel}
- Sinh hoạt ước tính: ~€${m.livingPerMonth}/tháng (~€${m.livingPerMonth * 12}/năm)
- Tổng chi phí/năm: ~€${annualMin.toLocaleString()}–€${annualMax.toLocaleString()}
- Ranking: ${m.qsLabel}
- Chuyên mạnh: ${m.knownFor.join(", ")}
- Visa sau tốt nghiệp: ${m.postgradVisa}
- Notable: ${m.notableFact}
- Học bổng: ${m.scholarshipNote}`;
  }).join("\n\n");

  // Build priority analysis instructions (only for selected priorities)
  const priorityInstructions: string[] = [];
  if (priorities.includes("low-cost")) {
    priorityInstructions.push(`**💰 Mục "Chi phí thực tế"** (BẮT BUỘC nếu có priority low-cost):
- Tổng chi phí/năm = học phí + sinh hoạt (dùng số từ dữ liệu trên)
- Budget user: €${budgetEur.toLocaleString()}/năm${budgetEur < 8000 ? " — THIẾU, cần học bổng" : ""}
- So sánh với 2 trường còn lại, ghi rõ trường nào rẻ nhất
- Nếu budget không đủ: nêu rõ cần thêm bao nhiêu/năm`);
  }
  if (priorities.includes("scholarship")) {
    priorityInstructions.push(`**🎓 Mục "Học bổng"** (BẮT BUỘC nếu có priority scholarship):
- Xác suất nhận học bổng: Cao/Trung bình/Thấp + 1 câu lý do cụ thể
- Deadline nộp hồ sơ
- 2 tips thực tế để tăng cơ hội (không generic)`);
  }
  if (priorities.includes("reputation")) {
    priorityInstructions.push(`**⭐ Mục "Danh tiếng"** (BẮT BUỘC nếu có priority reputation):
- QS rank + 1 câu context (trend, so sánh khu vực)
- Ngành ${fields} của trường này mạnh không? Xếp hạng thế nào?
- 1 fact nổi bật đáng nhớ (từ dữ liệu notable). QUAN TRỌNG: Chỉ đề cập Nobel Prize nếu có trong dữ liệu notableFact của trường đó — KHÔNG thêm Nobel cho trường không có trong dữ liệu.`);
  }
  if (priorities.includes("employment")) {
    priorityInstructions.push(`**💼 Mục "Việc làm"** (BẮT BUỘC nếu có priority employment):
- Post-graduation visa: cụ thể bao lâu
- Mức lương khởi điểm ước tính cho ngành ${fields} ở ${schoolMetas.map(m => m.city).join("/")} (EUR/tháng, ghi rõ là ước tính)
- 2–3 tên công ty cụ thể tuyển dụng ngành ${fields} tại thành phố đó`);
  }
  if (priorities.includes("big-city")) {
    priorityInstructions.push(`**🏙️ Mục "Thành phố & Vị trí địa lý"** (BẮT BUỘC nếu có priority big-city):
- Dân số thành phố (con số cụ thể)
- Student-friendly không? Vibe của thành phố cho sinh viên quốc tế
- Vị trí địa lý: từ thành phố này có thể đi đâu trong 1–3 giờ bằng máy bay hoặc tàu? Nêu 2–3 điểm đến cụ thể (thành phố/quốc gia lân cận) — phù hợp cho du lịch cuối tuần, khám phá châu Âu
- Nếu không phải big city (dưới 500k dân): ghi khoảng cách đến thành phố lớn gần nhất`);
  }

  // Short but complete school names for table headers
  const shortName = (name: string) => {
    const abbrevs: Record<string, string> = {
      "Technical University of Munich": "TU Munich (TUM)",
      "Ludwig Maximilian University of Munich": "LMU Munich",
      "University of Mannheim": "Mannheim",
      "Friedrich-Alexander University Erlangen-Nürnberg": "FAU Erlangen",
      "Goethe University Frankfurt": "Goethe Frankfurt",
      "Frankfurt School of Finance & Management": "Frankfurt School",
      "ESMT Berlin": "ESMT Berlin",
      "WHU - Otto Beisheim School of Management": "WHU",
      "Humboldt University Berlin": "Humboldt Berlin",
      "Freie Universität Berlin": "FU Berlin",
      "RWTH Aachen University": "RWTH Aachen",
      "University of Cologne": "Uni Cologne",
    };
    return abbrevs[name] ?? name.split(" ").slice(0, 4).join(" ");
  };
  const names = schoolMetas.map(m => shortName(m.displayName));

  // Priority rows
  const rows: string[] = [];
  if (priorities.includes("low-cost"))    rows.push("low-cost");
  if (priorities.includes("scholarship")) rows.push("scholarship");
  if (priorities.includes("reputation"))  rows.push("reputation");
  if (priorities.includes("employment"))  rows.push("employment");
  if (priorities.includes("big-city"))    rows.push("big-city");

  const rowLabels: Record<string, string> = {
    "low-cost":    "💰 Chi phí/năm",
    "scholarship": "🎓 Học bổng",
    "reputation":  "⭐ Danh tiếng & Ranking",
    "employment":  "💼 Cơ hội việc làm",
    "big-city":    "🏙️ Thành phố & Du lịch",
  };

  const rowInstructions: Record<string, string> = {
    "low-cost": `Tổng tiền bỏ ra mỗi năm (học phí + ở + ăn). Viết dạng "~€X.000/năm". Budget hiện tại của bạn là €${budgetEur.toLocaleString()}/năm — ghi rõ đủ hay thiếu bao nhiêu.`,
    "scholarship": `Khả năng nhận học bổng DAAD: Cao / Trung bình / Thấp — và tại sao? Deadline nộp hồ sơ là khi nào?`,
    "reputation": `Xếp hạng QS thực tế + trường nổi về ngành gì. Ngành ${fields} có được đào tạo tốt ở đây không? Chỉ nhắc Nobel nếu có trong dữ liệu notableFact — KHÔNG thêm bừa.`,
    "employment": `Sau khi ra trường, ở lại được bao lâu để tìm việc? Lương khởi điểm ngành ${fields} ở thành phố này khoảng bao nhiêu €/năm? Công ty nào đang tuyển?`,
    "big-city": `Thành phố có bao nhiêu dân, sống có vui không (ẩm thực, đi lại, cộng đồng quốc tế)? Cuối tuần có thể đi đâu chơi bằng tàu hoặc máy bay trong 1–3 tiếng?`,
  };

  return `THÔNG TIN HỌC SINH/SINH VIÊN:
- Trình độ: ${LEVEL_LABELS[profile.currentLevel]} → muốn học ${DEGREE_LABELS[profile.targetDegree]}
- GPA: ${profile.gpa || "?"}/${profile.gpaScale} | Tiếng Anh: ${profile.englishProficiency.toUpperCase()} ${profile.englishScore || "(chưa thi)"}
- Ngành quan tâm: ${fields}
- Ngân sách gia đình: €${budgetEur.toLocaleString()}/năm
- Ưu tiên khi chọn trường: ${priorityLabels || "chưa chọn"}
${profile.certifications ? `- Chứng chỉ thêm: ${profile.certifications}` : ""}
${profile.extracurriculars ? `- Hoạt động ngoài giờ: ${profile.extracurriculars}` : ""}

DỮ LIỆU 3 TRƯỜNG:
${schoolDataBlock}

NHIỆM VỤ: Tạo 1 bảng so sánh 3 trường. Viết như anh/chị đang tư vấn thật cho em học sinh — ngắn gọn, dễ hiểu, không dùng từ học thuật phức tạp. Không viết thêm gì ngoài bảng.

BẢNG OUTPUT — copy đúng format này, thay nội dung trong [...]:

| Tiêu chí | ${names[0] || "Trường 1"} | ${names[1] || "Trường 2"} | ${names[2] || "Trường 3"} |
|----------|-----------|-----------|-----------|
| 🎯 Phù hợp với bạn | [Với profile này, trường có phù hợp không? Điểm mạnh và điểm yếu chính là gì? 1–2 câu thôi.] | [tương tự] | [tương tự] |
${rows.map(r => `| ${rowLabels[r]} | [${rowInstructions[r]} Tối đa 2 câu.] | [tương tự] | [tương tự] |`).join("\n")}
| ⚡ Lưu ý | [1 điều quan trọng mà ít người biết về trường này — phải cụ thể, không chung chung. VD: "DAAD deadline 15/11 — nộp muộn là mất cơ hội học bổng dù hồ sơ mạnh"] | [tương tự] | [tương tự] |

QUY TẮC VIẾT:
- Dùng tiếng Việt đơn giản, tự nhiên như nói chuyện — không dùng "học thuật", "danh tiếng", "nổi bật"
- Số liệu phải cụ thể (€, %, tháng, km) — không viết mơ hồ
- Nếu trường có điểm yếu → nói thẳng, đừng che
- KHÔNG thêm Nobel Prize nếu không có trong dữ liệu
- KHÔNG viết gì ngoài bảng markdown`;

}

const MODEL_CHAIN = [
  { model: "llama-3.3-70b-versatile", max_tokens: 2500 },
  { model: "llama-3.1-70b-versatile", max_tokens: 2500 },
  { model: "llama-3.1-8b-instant",    max_tokens: 2500 },
];

export async function POST(request: Request) {
  const { profile, schools }: { profile: StudentProfile; schools: string[] } = await request.json();
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const messages = [
          { role: "system" as const, content: MARCH_SYSTEM_PROMPT },
          { role: "user" as const, content: buildSuggestionPrompt(profile, schools.slice(0, 3)) },
        ];
        let completion = null;
        for (const { model, max_tokens } of MODEL_CHAIN) {
          try {
            completion = await groq.chat.completions.create({
              model, messages, stream: true as const, max_tokens, temperature: 0.4,
            });
            break;
          } catch (e: unknown) {
            const s = (e as { status?: number })?.status;
            const msg = (e as Error)?.message ?? "";
            const skip = s === 429 || s === 413 || msg.includes("decommissioned") || msg.includes("deprecated");
            if (skip) continue;
            throw e;
          }
        }
        if (!completion) throw new Error("Rate limit — thử lại sau vài phút.");
        for await (const chunk of completion) {
          const text = chunk.choices[0]?.delta?.content ?? "";
          if (text) controller.enqueue(encoder.encode(text));
        }
        controller.close();
      } catch (err) {
        controller.enqueue(encoder.encode(`\n\n❌ ${err instanceof Error ? err.message : err}`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" },
  });
}
