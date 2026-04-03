import Groq from "groq-sdk";
import { MARCH_SYSTEM_PROMPT } from "@/lib/system-prompt";
import { StudentProfile, LEVEL_LABELS, DEGREE_LABELS } from "@/lib/types";

const DE_FREE = (fee: string) => `Miễn học phí (EU+non-EU) · admin ${fee}/kỳ`;
const DE_PRIV = (range: string) => `Học phí ${range}/năm (trường tư)`;
// HU: show self-funded fee prominently; SH scholarship handled separately in UI
const HU = (range: string) => `${range}/năm (self-funded) · Học bổng SH: miễn phí`;

const DE_DATA = [
  ["Technical University of Munich",              DE_FREE("~€150"), "QS #37 (2025) — #1 technical univ. Germany",              "https://www.tum.de/en/studies/degree-programs"],
  ["Ludwig Maximilian University of Munich",      DE_FREE("~€150"), "QS #59 (2025) — top 10 Europe for research",              "https://www.lmu.de/en/study/all-degrees-and-programs/international-degree-programs/#st_link_list__master"],
  ["University of Mannheim",                      "EU: miễn phí · non-EU: €1,500/kỳ = €3,000/năm", "#1 Germany Business & Economics (CHE)", "https://www.uni-mannheim.de/en/academics/before-your-studies/programs/"],
  ["Friedrich-Alexander University Erlangen-Nürnberg", DE_FREE("~€150"), "QS #301-350 — largest univ. Bavaria",              "https://www.fau.eu/studying/degree-programs/all-degree-programs/"],
  ["Goethe University Frankfurt",                 DE_FREE("~€300"), "QS #301-350 — Finance hub, EU financial capital",         "https://www.uni-frankfurt.de/en/studium/studiengaenge?page=1"],
  ["Frankfurt School of Finance & Management",    DE_PRIV("€15,000–30,000"), "Triple-accredited AACSB/EQUIS/AMBA; FT Top 35 Europe", "https://www.frankfurt-school.de/en/home/programmes"],
  ["ESMT Berlin",                                 DE_PRIV("€20,000–35,000"), "FT European Business School Top 20",             "https://esmt.berlin/degrees"],
  ["WHU - Otto Beisheim School of Management",    DE_PRIV("€15,000–25,000"), "#1 private business school Germany (FT)",        "https://www.whu.edu/en/programs/"],
  ["Humboldt University Berlin",                  DE_FREE("~€300"), "QS #601-650 — 29 Nobel Prize alumni",                    "https://www.hu-berlin.de/en/studies/counselling/course-catalogue/master"],
  ["Freie Universität Berlin",                    DE_FREE("~€300"), "QS #98 (2025) — German Excellence Initiative",           "https://www.fu-berlin.de/en/studium/studienangebot/master/index.html"],
  ["RWTH Aachen University",                      DE_FREE("~€280"), "QS #106 (2025) — #1 Engineering univ. Germany",          "https://www.rwth-aachen.de/cms/root/studium/vor-dem-studium/studiengaenge/~bkpq/alle-studiengaenge/"],
  ["University of Cologne",                       DE_FREE("~€280"), "QS #301-350 — largest German univ. by enrollment",       "https://portal.uni-koeln.de/studium/studienangebot/master"],
];

const HU_DATA = [
  ["Corvinus University of Budapest",                         HU("~€3,000–6,000"),  "QS #801-1000 — most international business univ. Hungary",      "https://www.uni-corvinus.hu/study-at-corvinus/programmes/"],
  ["Budapest University of Economics and Business (BUEB/BGE)", HU("~€2,000–4,000"), "#1 Hungary Finance & Accounting (HVG); est. 1857",              "https://uni-bge.hu/en/"],
  ["Central European University (CEU)",                       HU("~€8,000–15,000"), "QS #501-550 — dual US/EU accreditation; #1 Social Sciences HU", "https://www.ceu.edu/academics/departments"],
  ["Budapest University of Technology and Economics (BME)",   HU("~€2,000–5,000"), "QS #801-1000 — top technical univ. Hungary; est. 1782",          "https://www.bme.hu/?language=en"],
  ["University of Pécs",                                      HU("~€2,000–4,000"),  "Founded 1367 — oldest univ. in Hungary",                        "https://international.pte.hu/programmes"],
  ["University of Debrecen",                                  HU("~€2,000–4,000"),  "QS #1001-1200 — largest univ. Eastern Hungary",                 "https://www.edu.unideb.hu/programmes"],
  ["Eötvös Loránd University (ELTE)",                        HU("~€2,000–5,000"),  "QS #801-1000 — largest research univ. Hungary; strong STEM",    "https://www.elte.hu/en/programmes"],
];

function renderSchoolTable(rows: string[][]): string {
  const header = "| University | Học phí/năm | Ranking | Link |\n|---|---|---|---|";
  return header + "\n" + rows.map(([u, t, r, l]) => `| ${u} | ${t} | ${r} | ${l} |`).join("\n");
}

function budgetToEur(vnd: string): string {
  const m = parseInt(vnd || "0");
  if (!m) return "chưa điền";
  const eur = Math.round(m / 26_000);
  return `~€${eur.toLocaleString("de-DE")}/năm`;
}

function profileBlock(profile: StudentProfile): string {
  const fieldsList = profile.fieldsOfInterest.length > 0 ? profile.fieldsOfInterest : ["chưa xác định"];
  const cv = profile.cvText?.slice(0, 120) || "";
  return `PROFILE: ${LEVEL_LABELS[profile.currentLevel]} → ${DEGREE_LABELS[profile.targetDegree]} | GPA ${profile.gpa || "?"}/${profile.gpaScale} | ${profile.englishProficiency.toUpperCase()} ${profile.englishScore || "(chưa thi)"} | Budget ${budgetToEur(profile.annualBudget || "")} | Ngành: ${fieldsList.join(", ")}${cv ? ` | CV: ${cv}` : ""}`;
}

function buildDePrompt(profile: StudentProfile): string {
  const fieldsList = profile.fieldsOfInterest.length > 0 ? profile.fieldsOfInterest : ["chưa xác định"];
  return `${profileBlock(profile)}

DỮ LIỆU TRƯỜNG ĐỨC (copy học phí/ranking/link CHÍNH XÁC từ đây):
${renderSchoolTable(DE_DATA)}

NHIỆM VỤ: Liệt kê 8–10 chương trình tại các trường Đức trên phù hợp ngành "${fieldsList.join(", ")}".
Chỉ liệt kê chương trình bạn CHẮC CHẮN tồn tại.

OUTPUT: Chỉ một bảng markdown, không có text nào khác trước hoặc sau bảng.

| University | Program | Học phí/năm | Ranking | Link |
|------------|---------|-------------|---------|------|`;
}

function buildHuPrompt(profile: StudentProfile): string {
  const fieldsList = profile.fieldsOfInterest.length > 0 ? profile.fieldsOfInterest : ["chưa xác định"];
  return `${profileBlock(profile)}

DỮ LIỆU TRƯỜNG HUNGARY (copy học phí/ranking/link CHÍNH XÁC từ đây):
${renderSchoolTable(HU_DATA)}

NHIỆM VỤ: Liệt kê 8–10 chương trình tại các trường Hungary trên phù hợp ngành "${fieldsList.join(", ")}".
Chỉ liệt kê chương trình bạn CHẮC CHẮN tồn tại.

OUTPUT: Chỉ một bảng markdown, không có text nào khác trước hoặc sau bảng.

| University | Program | Học phí/năm | Ranking | Link |
|------------|---------|-------------|---------|------|`;
}

// Model failover chain
const MODEL_CHAIN = [
  { model: "llama-3.3-70b-versatile", max_tokens: 1600 },
  { model: "llama-3.1-8b-instant",    max_tokens: 1600 },
  { model: "gemma2-9b-it",            max_tokens: 1600 },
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
      const status = (e as { status?: number })?.status;
      if (status === 429 || status === 413) { lastErr = e; continue; }
      throw e;
    }
  }
  throw lastErr;
}

export async function POST(request: Request) {
  const { profile }: { profile: StudentProfile } = await request.json();
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        // ⚡ Fire HU call immediately in background while we await DE
        const huPromise = createCompletion(groq, buildHuPrompt(profile));

        // Start DE — stream immediately so client sees content fast (no blank screen)
        const deCompletion = await createCompletion(groq, buildDePrompt(profile));
        controller.enqueue(encoder.encode("## 🇩🇪 Đức\n\n"));
        for await (const chunk of deCompletion) {
          const text = chunk.choices[0]?.delta?.content ?? "";
          if (text) controller.enqueue(encoder.encode(text));
        }

        // HU should be ready (or near-ready) by now
        const huCompletion = await huPromise;
        controller.enqueue(encoder.encode("\n\n## 🇭🇺 Hungary\n\n"));
        for await (const chunk of huCompletion) {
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
