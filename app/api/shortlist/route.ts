import Groq from "groq-sdk";
import { MARCH_SYSTEM_PROMPT } from "@/lib/system-prompt";
import { StudentProfile, LEVEL_LABELS, DEGREE_LABELS, PRIORITY_OPTIONS } from "@/lib/types";

const REGION_LABELS: Record<string, string> = {
  all:    "Toàn cầu (phù hợp nhất với profile)",
  europe: "Châu Âu",
  asia:   "Châu Á",
};

const ALL_COUNTRY_NAMES = "Đức, Hungary, Pháp, Hà Lan, Singapore, Nhật Bản, Hàn Quốc, Trung Quốc, Đài Loan, Hồng Kông";

const TABLE_HEADER = `| University | Ngành học | Country | Học phí + sinh hoạt/năm (USD) | Application time | Link |
|------------|-----------|---------|-------------------------------|------------------|------|`;

const TABLE_RULES = `
Quy tắc từng cột:
- **University**: tên trường bằng tiếng Anh, đầy đủ (VD: "London School of Economics", "Corvinus University of Budapest")
- **Ngành học**: tên chương trình CHÍNH XÁC như trường công bố, bằng tiếng Anh (VD: "MSc Marketing", "MSc in Artificial Intelligence in Business"). CHỈ ghi chương trình bạn chắc chắn tồn tại tại trường đó — nếu không chắc, bỏ trường đó và chọn trường khác thay thế. KHÔNG bịa tên.
- **Country**: tên tiếng Việt: ${ALL_COUNTRY_NAMES}
- **Học phí + sinh hoạt/năm**: Format: "HT: $X–Y / SH: $X–Y / Tổng: ~$X–Y (ước tính)". KHÔNG bịa số chính xác — ghi range.
- **Application time**: Ghi đúng cửa sổ nộp hồ sơ thực tế của trường đó (VD: "Nov 2025 – Feb 2026", "rolling", "Jan – Mar 2026"). Khác nhau theo từng trường — KHÔNG copy-paste cùng một ngày cho tất cả. Nếu không biết → "(check website)"
- **Link**: Format bắt buộc: \`[Website](URL)\` — VD: \`[Website](https://www.uni-corvinus.hu/postgraduate)\`. URL là trang graduate/programmes của trường. Domain-level hoặc trang chính — KHÔNG sub-page dễ 404.

Sau bảng, thêm phần:

**📋 Hồ sơ thường cần cho [degree] tại [region]**
Liệt kê bullet points các tài liệu phổ biến nhất — chỉ những gì thực sự cần. Ví dụ: SOP, 2-3 LOR, bảng điểm, CV, IELTS/TOEFL, hộ chiếu. Nếu khu vực có yêu cầu đặc biệt (VD Đức cần APS, Nhật cần tiếng Nhật) thì ghi thêm.`;

function budgetToEur(millionVND: string): string {
  const m = parseInt(millionVND || "0");
  if (!m) return "chưa điền";
  const eur = Math.round(m / 26_000);
  return `~€${eur.toLocaleString()}/năm`;
}

function buildProfileHeader(profile: StudentProfile): string {
  const priorities = profile.priorities
    .map(v => PRIORITY_OPTIONS.find(p => p.value === v)?.label).filter(Boolean).join(", ");
  return `Profile:
- ${LEVEL_LABELS[profile.currentLevel]}, mục tiêu ${DEGREE_LABELS[profile.targetDegree]}
- GPA: ${profile.gpa || "?"}/${profile.gpaScale} | Tiếng Anh: ${profile.englishProficiency.toUpperCase()} ${profile.englishScore || "chưa thi"}
- Budget: ${budgetToEur(profile.annualBudget || "")}
- Ngành: ${profile.fieldsOfInterest.join(", ") || "chưa xác định"}
${profile.certifications ? `- Chứng chỉ: ${profile.certifications}` : ""}
${priorities ? `- Ưu tiên: ${priorities}` : ""}
- Nhập học: ${profile.enrollmentYear}
${profile.cvText ? `\nCV: ${profile.cvText.slice(0, 800)}` : ""}`;
}

function buildRegionPrompt(profile: StudentProfile, region: string): string {
  const regionLabel = REGION_LABELS[region] || "Toàn cầu";
  return `${buildProfileHeader(profile)}

Khu vực: **${regionLabel}**

Liệt kê 12 chương trình học cụ thể phù hợp nhất với profile này.

${TABLE_HEADER}
${TABLE_RULES}

⚠️ *Số liệu ước tính đến đầu 2024 — verify trực tiếp trên website trường trước khi apply.*`;
}

function buildCountryPrompt(profile: StudentProfile, country: string): string {
  return `${buildProfileHeader(profile)}

Liệt kê 10 chương trình học cụ thể **tại ${country}** phù hợp nhất với profile này.

${TABLE_HEADER}
${TABLE_RULES}

Cột Quốc gia: tất cả dòng phải là "${country}".

⚠️ *Số liệu ước tính đến đầu 2024 — verify trực tiếp trên website trường trước khi apply.*`;
}

async function streamCompletion(
  groq: Groq,
  messages: { role: "system" | "user"; content: string }[],
  controller: ReadableStreamDefaultController,
  encoder: TextEncoder
) {
  let completion;
  const opts = { messages, stream: true as const, max_tokens: 2500, temperature: 0.1 };
  try {
    completion = await groq.chat.completions.create({ model: "llama-3.3-70b-versatile", ...opts });
  } catch (e: unknown) {
    if ((e as { status?: number })?.status !== 429) throw e;
    const tryFallback = () => groq.chat.completions.create({ model: "llama-3.1-8b-instant", ...opts });
    try {
      completion = await tryFallback();
    } catch (e2: unknown) {
      if ((e2 as { status?: number })?.status === 429) {
        await new Promise(r => setTimeout(r, 15000));
        completion = await tryFallback();
      } else throw e2;
    }
  }
  for await (const chunk of completion) {
    const text = chunk.choices[0]?.delta?.content ?? "";
    if (text) controller.enqueue(encoder.encode(text));
  }
}

export async function POST(request: Request) {
  const { profile, region, targetCountry }: {
    profile: StudentProfile;
    region: string;
    targetCountry?: string;
  } = await request.json();

  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const encoder = new TextEncoder();

  const prompt = targetCountry
    ? buildCountryPrompt(profile, targetCountry)
    : buildRegionPrompt(profile, region);

  const messages = [
    { role: "system" as const, content: MARCH_SYSTEM_PROMPT },
    { role: "user" as const, content: prompt },
  ];

  const stream = new ReadableStream({
    async start(controller) {
      try {
        await streamCompletion(groq, messages, controller, encoder);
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
