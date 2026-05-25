import Groq from "groq-sdk";
import { MARCH_SYSTEM_PROMPT } from "@/lib/system-prompt";
import { StudentProfile, LEVEL_LABELS, DEGREE_LABELS, PRIORITY_OPTIONS } from "@/lib/types";

const DE_FREE = (fee: string) => `Miễn học phí (EU+non-EU) · admin ${fee}/kỳ`;
const DE_PRIV = (range: string) => `Học phí ${range}/năm (trường tư)`;

// Verified English-taught programs per school (Master's unless noted)
// These are real programs — AI must ONLY pick from this list
const DE_PROGRAMS: Record<string, string[]> = {
  "Technical University of Munich": [
    "M.Sc. Informatics",
    "M.Sc. Data Engineering and Analytics",
    "M.Sc. Electrical Engineering",
    "M.Sc. Mechanical Engineering",
    "M.Sc. Management & Technology",
    "M.Sc. Finance & Information Management",
    "M.Sc. Mathematics in Data Science",
    "M.Sc. Biomedical Computing",
    "M.Sc. Computational Science and Engineering",
    "M.Sc. Industrial Chemistry",
  ],
  "Ludwig Maximilian University of Munich": [
    "M.Sc. Business Administration",
    "M.Sc. Management",
    "M.Sc. Finance & Accounting",
    "M.Sc. Statistics and Data Science",
    "M.Sc. Computer Science",
    "M.Sc. Economics",
    "M.Sc. Physics",
    "M.Sc. Neurosciences",
  ],
  "University of Mannheim": [
    "M.Sc. Business Administration",
    "M.Sc. Management",
    "M.Sc. Finance",
    "M.Sc. Economics",
    "M.Sc. Accounting & Taxation",
    "M.Sc. Business Informatics",
    "Mannheim Master in Data Science (MMDS)",
    "M.Sc. Business Mathematics",
    "M.Sc. Psychology (Work & Organizational)",
    "M.Sc. Sociology",
  ],
  "Friedrich-Alexander University Erlangen-Nürnberg": [
    "M.Sc. International Business Studies",
    "M.Sc. Computer Science",
    "M.Sc. Electrical Engineering",
    "M.Sc. Advanced Materials and Processes",
    "M.Sc. Business Administration",
    "M.Sc. Mechanical Engineering",
    "M.Sc. Communications and Multimedia Engineering",
    "M.Sc. Medical Engineering",
  ],
  "Goethe University Frankfurt": [
    "M.Sc. Money and Finance",
    "M.Sc. Finance",
    "M.Sc. Economics",
    "M.Sc. Business Administration",
    "M.Sc. International Economics",
    "M.Sc. Biochemistry",
    "M.Sc. Computer Science",
    "M.Sc. Physics",
  ],
  "Frankfurt School of Finance & Management": [
    "B.Sc. Business Administration",
    "B.Sc. Management, Philosophy & Economics",
    "M.Sc. Finance",
    "M.Sc. Management",
    "M.Sc. Digital Transformation",
    "M.Sc. Applied Data Science",
    "Full-Time MBA",
    "Executive MBA",
    "M.Sc. Sustainable Finance",
  ],
  "ESMT Berlin": [
    "M.Sc. in Innovation, Entrepreneurship and Technology (IEIT)",
    "Full-Time MBA",
    "Executive MBA",
    "M.Sc. in AI, Analytics and Strategy",
  ],
  "WHU - Otto Beisheim School of Management": [
    "M.Sc. Management",
    "M.Sc. Finance",
    "M.Sc. Entrepreneurship",
    "Full-Time MBA",
    "M.Sc. Supply Chain Management",
  ],
  "Humboldt University Berlin": [
    "M.Sc. Economics",
    "M.Sc. Business Administration",
    "M.Sc. Statistics",
    "M.Sc. Computer Science",
    "M.Sc. Accounting and Finance",
    "M.Sc. Quantitative Economics",
    "M.Sc. Information Management",
  ],
  "Freie Universität Berlin": [
    "M.Sc. Computer Science",
    "M.Sc. Business Informatics",
    "M.Sc. Bioinformatics",
    "M.A. Political Science",
    "M.Sc. Physics",
    "M.Sc. Economics",
    "MBA (Berlin School of Economics and Law partner)",
  ],
  "RWTH Aachen University": [
    "M.Sc. Computer Science",
    "M.Sc. Electrical Engineering",
    "M.Sc. Mechanical Engineering",
    "M.Sc. Data Science",
    "M.Sc. Industrial Engineering and Management",
    "M.Sc. Automation Engineering",
    "M.Sc. Communications Engineering",
    "M.Sc. Computational Engineering Science",
  ],
  "University of Cologne": [
    "M.Sc. Business Administration",
    "M.Sc. Economics",
    "M.Sc. Business Mathematics",
    "M.Sc. Information Systems",
    "M.Sc. Finance",
    "M.Sc. Media Management",
    "M.Sc. Supply Chain Management",
  ],
};

interface SchoolRow { name: string; city: string; tuition: string; ranking: string; link: string; programs: string[] }

const DE_DATA: SchoolRow[] = [
  { name: "Technical University of Munich",              city: "Munich",             tuition: DE_FREE("~€150"),              ranking: "QS #37 (2025) — #1 technical univ. Germany",     link: "https://www.tum.de/en/studies/degree-programs",           programs: DE_PROGRAMS["Technical University of Munich"] },
  { name: "Ludwig Maximilian University of Munich",      city: "Munich",             tuition: DE_FREE("~€150"),              ranking: "QS #59 (2025) — top 10 Europe for research",      link: "https://www.lmu.de/en/study/all-degrees-and-programs/international-degree-programs/#st_link_list__master", programs: DE_PROGRAMS["Ludwig Maximilian University of Munich"] },
  { name: "University of Mannheim",                      city: "Mannheim",           tuition: "EU: miễn phí · non-EU: €1,500/kỳ = €3,000/năm", ranking: "#1 Germany Business & Economics (CHE)", link: "https://www.uni-mannheim.de/en/academics/before-your-studies/programs/", programs: DE_PROGRAMS["University of Mannheim"] },
  { name: "Friedrich-Alexander University Erlangen-Nürnberg", city: "Erlangen / Nuremberg", tuition: DE_FREE("~€150"),       ranking: "QS #301-350 — largest univ. Bavaria",             link: "https://www.fau.eu/studying/degree-programs/all-degree-programs/", programs: DE_PROGRAMS["Friedrich-Alexander University Erlangen-Nürnberg"] },
  { name: "Goethe University Frankfurt",                 city: "Frankfurt",          tuition: DE_FREE("~€300"),              ranking: "QS #301-350 — Finance hub, EU financial capital",  link: "https://www.uni-frankfurt.de/en/studium/studiengaenge",   programs: DE_PROGRAMS["Goethe University Frankfurt"] },
  { name: "Frankfurt School of Finance & Management",    city: "Frankfurt",          tuition: DE_PRIV("€15,000–30,000"),    ranking: "Triple-accredited AACSB/EQUIS/AMBA; FT Top 35 EU", link: "https://www.frankfurt-school.de/en/home/programmes",      programs: DE_PROGRAMS["Frankfurt School of Finance & Management"] },
  { name: "ESMT Berlin",                                 city: "Berlin",             tuition: DE_PRIV("€20,000–35,000"),    ranking: "FT European Business School Top 20",               link: "https://esmt.berlin/degrees",                             programs: DE_PROGRAMS["ESMT Berlin"] },
  { name: "WHU - Otto Beisheim School of Management",    city: "Vallendar",          tuition: DE_PRIV("€15,000–25,000"),    ranking: "#1 private business school Germany (FT)",          link: "https://www.whu.edu/en/programs/",                        programs: DE_PROGRAMS["WHU - Otto Beisheim School of Management"] },
  { name: "Humboldt University Berlin",                  city: "Berlin",             tuition: DE_FREE("~€300"),              ranking: "QS #601-650 — 29 Nobel Prize alumni",              link: "https://www.hu-berlin.de/en/studies/counselling/course-catalogue", programs: DE_PROGRAMS["Humboldt University Berlin"] },
  { name: "Freie Universität Berlin",                    city: "Berlin",             tuition: DE_FREE("~€300"),              ranking: "QS #98 (2025) — German Excellence Initiative",     link: "https://www.fu-berlin.de/en/studium/studienangebot/master/index.html", programs: DE_PROGRAMS["Freie Universität Berlin"] },
  { name: "RWTH Aachen University",                      city: "Aachen",             tuition: DE_FREE("~€280"),              ranking: "QS #106 (2025) — #1 Engineering univ. Germany",   link: "https://www.rwth-aachen.de/go/id/bkpq",                   programs: DE_PROGRAMS["RWTH Aachen University"] },
  { name: "University of Cologne",                       city: "Cologne",            tuition: DE_FREE("~€280"),              ranking: "QS #301-350 — largest German univ. by enrollment", link: "https://www.uni-koeln.de/studium/studienangebot",          programs: DE_PROGRAMS["University of Cologne"] },
];

function renderSchoolTable(rows: SchoolRow[]): string {
  return rows.map(r =>
    `${r.name} | ${r.city} | ${r.tuition} | ${r.ranking} | ${r.link}\n  Programs: ${r.programs.join("; ")}`
  ).join("\n\n");
}

function budgetToEur(vnd: string): string {
  const m = parseInt(vnd || "0");
  if (!m) return "chưa điền";
  const eur = Math.round(m / 26_000);
  return `~€${eur.toLocaleString("de-DE")}/năm`;
}

function priorityInstructions(profile: StudentProfile): string {
  if (!profile.priorities?.length) return "";
  const p = profile.priorities;
  const lines: string[] = [];

  if (p.includes("low-cost"))
    lines.push("• Chi phí thấp: ưu tiên trường công lập miễn học phí (DE_FREE). Hạn chế trường tư (DE_PRIV). Xếp trường rẻ hơn lên đầu.");
  if (p.includes("scholarship"))
    lines.push("• Học bổng cao: ưu tiên trường dễ xin DAAD. Ưu tiên trường có QS ranking tốt và ngành phổ biến.");
  if (p.includes("reputation"))
    lines.push("• Danh tiếng: ưu tiên trường có QS ranking cao nhất trước. TUM (#37), LMU (#59), RWTH (#106), FU Berlin (#98) lên đầu danh sách.");
  if (p.includes("employment"))
    lines.push("• Việc làm: ưu tiên trường ở trung tâm kinh tế (Frankfurt, Munich, Berlin). Ưu tiên ngành có tỷ lệ việc làm cao: Business, Finance, Engineering, CS.");
  if (p.includes("big-city"))
    lines.push("• Thành phố lớn: ưu tiên trường ở Berlin (ESMT, Humboldt, FU), Munich (TUM, LMU), Frankfurt (Goethe, Frankfurt School).");

  return lines.length ? `\nƯU TIÊN CỦA USER:\n${lines.join("\n")}` : "";
}

function profileBlock(profile: StudentProfile): string {
  const fieldsList = profile.fieldsOfInterest.length > 0 ? profile.fieldsOfInterest : ["chưa xác định"];
  const cv = profile.cvText?.slice(0, 400) || "";
  const priorityLabels = profile.priorities
    ?.map(v => PRIORITY_OPTIONS.find(p => p.value === v)?.label)
    .filter(Boolean).join(", ") || "";

  const budgetEur = Math.round(parseInt(profile.annualBudget || "0") / 26_000);
  const needsScholarship = budgetEur > 0 && budgetEur < 12_000;

  const parts = [
    `${LEVEL_LABELS[profile.currentLevel]} → ${DEGREE_LABELS[profile.targetDegree]}`,
    `GPA ${profile.gpa || "?"}/${profile.gpaScale}`,
    `${profile.englishProficiency.toUpperCase()} ${profile.englishScore || "(chưa thi)"}${profile.englishTestDate ? ` (${profile.englishTestDate})` : ""}`,
    `Budget ${budgetToEur(profile.annualBudget || "")}${needsScholarship ? " ⚠️ CẦN HỌC BỔNG TOÀN PHẦN" : ""}`,
    `Nhập học: ${profile.enrollmentYear || "chưa xác định"}`,
    `Ngành: ${fieldsList.join(", ")}`,
    priorityLabels ? `Ưu tiên: ${priorityLabels}` : "",
    profile.certifications ? `Certs: ${profile.certifications}` : "",
    profile.extracurriculars ? `Ngoại khóa: ${profile.extracurriculars}` : "",
    cv ? `CV: ${cv}` : "",
  ].filter(Boolean);

  return `PROFILE: ${parts.join(" | ")}`;
}

function degreeFilter(profile: StudentProfile): string {
  if (profile.targetDegree === "bachelor") {
    return `- Bậc học: User muốn HỌC CỬ NHÂN (Bachelor). CHỈ chọn chương trình có prefix B.Sc./BSc/BA/Bachelor trong tên. LOẠI BỎ mọi chương trình M.Sc./MSc/MA/MBA/Master/MD. Nếu trường không có chương trình Bachelor → BỎ QUA trường đó.`;
  }
  return `- Bậc học: User muốn HỌC THẠC SĨ (Master). CHỈ chọn chương trình có prefix M.Sc./MSc/MA/MBA/Master/MD trong tên. LOẠI BỎ mọi chương trình B.Sc./BSc/BA/Bachelor.`;
}

function buildDePrompt(profile: StudentProfile): string {
  const fieldsList = profile.fieldsOfInterest.length > 0 ? profile.fieldsOfInterest : ["chưa xác định"];
  return `${profileBlock(profile)}${priorityInstructions(profile)}

DANH SÁCH TRƯỜNG ĐỨC VÀ CHƯƠNG TRÌNH THỰC TẾ:
${renderSchoolTable(DE_DATA)}

NHIỆM VỤ: Chọn 8–10 dòng từ danh sách trên phù hợp ngành "${fieldsList.join(", ")}".
- Cột Program: CHỈ ĐƯỢC DÙNG tên chương trình có trong mục "Programs:" của từng trường. KHÔNG ĐƯỢC tự thêm chương trình mới.
${degreeFilter(profile)}
- Cột University, Thành phố, Link: copy CHÍNH XÁC từ dữ liệu.
- Cột Học phí/năm: copy NGUYÊN VĂN từ dữ liệu — KHÔNG được rút gọn. Nếu có "EU: miễn phí · non-EU: X" thì phải giữ nguyên cả hai phần.
- Cột Ranking: copy NGUYÊN VĂN bao gồm nguồn (QS/CHE/FT) và năm — KHÔNG được viết gọn thành chỉ số như "#37".
- Áp dụng ưu tiên của user để SẮP XẾP thứ tự (phù hợp nhất → đầu bảng).
- Nếu trường không có chương trình phù hợp ngành user → BỎ QUA trường đó.

OUTPUT: Chỉ một bảng markdown, không có text nào khác.

| University | Thành phố | Program | Học phí/năm | Ranking | Link |
|------------|-----------|---------|-------------|---------|------|`;
}

// Model failover chain
const MODEL_CHAIN = [
  { model: "llama-3.3-70b-versatile", max_tokens: 1600 },
  { model: "llama-3.1-70b-versatile", max_tokens: 1600 },
  { model: "llama-3.1-8b-instant",    max_tokens: 1600 },
];

async function createCompletion(groq: Groq, prompt: string) {
  const messages = [
    { role: "system" as const, content: MARCH_SYSTEM_PROMPT },
    { role: "user" as const, content: prompt },
  ];
  let lastErr: unknown;
  for (const { model, max_tokens } of MODEL_CHAIN) {
    try {
      return await groq.chat.completions.create({ model, messages, stream: true as const, max_tokens, temperature: 0.1 });
    } catch (e: unknown) {
      const msg = (e as Error).message ?? "";
      const status = (e as { status?: number })?.status;
      const skip = status === 429 || status === 413 || msg.includes("decommissioned") || msg.includes("deprecated");
      if (skip) { lastErr = e; continue; }
      throw e;
    }
  }
  throw lastErr ?? new Error("All models failed");
}

export async function POST(request: Request) {
  const { profile }: { profile: StudentProfile } = await request.json();
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const completion = await createCompletion(groq, buildDePrompt(profile));
        for await (const chunk of completion) {
          const text = chunk.choices[0]?.delta?.content ?? "";
          if (text) controller.enqueue(encoder.encode(text));
        }
        controller.enqueue(encoder.encode("\n"));
        controller.close();
      } catch (err) {
        controller.enqueue(encoder.encode(`\n\n❌ Lỗi: ${err instanceof Error ? err.message : err}`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" },
  });
}
