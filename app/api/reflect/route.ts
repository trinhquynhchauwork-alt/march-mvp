import Groq from "groq-sdk";
import { MARCH_SYSTEM_PROMPT } from "@/lib/system-prompt";
import { StudentProfile, LEVEL_LABELS, DEGREE_LABELS, PRIORITY_OPTIONS } from "@/lib/types";

function buildPrompt(profile: StudentProfile): string {
  const priorities = profile.priorities
    .map(v => PRIORITY_OPTIONS.find(p => p.value === v)?.label).filter(Boolean).join(", ");

  const englishStatus = profile.englishProficiency === "none"
    ? "Chưa thi (ưu tiên cao nhất)"
    : `${profile.englishProficiency.toUpperCase()} ${profile.englishScore || "(chưa có điểm)"}${
        profile.englishTestDate ? `, thi tháng ${profile.englishTestDate}` : ""
      }${profile.englishTestDate && isExpired(profile.englishTestDate) ? " — CÓ THỂ HẾT HIỆU LỰC" : ""}`;

  const budget = (() => {
    const m = parseInt(profile.annualBudget || "0");
    return m ? `~€${Math.round(m / 26_000).toLocaleString()}/năm` : "chưa điền";
  })();

  const cv = profile.cvText ? profile.cvText.slice(0, 1200) : "";

  // Detect field mismatch
  const fields = profile.fieldsOfInterest.map(f => f.toLowerCase()).join(" ");
  const cvLower = cv.toLowerCase();
  const hasBusinessBackground = ["commerce", "business", "marketing", "finance", "kinh tế", "kinh doanh", "thương mại", "quản trị"].some(k => cvLower.includes(k) || profile.currentLevel.includes(k));
  const hasTechBackground = ["computer", "software", "engineering", "it ", "data", "coding", "developer", "lập trình", "công nghệ"].some(k => cvLower.includes(k));
  const wantsDataScience = ["data", "analytics", "machine learning", "ai ", "artificial", "computer science"].some(k => fields.includes(k));
  const hasMismatch = hasBusinessBackground && !hasTechBackground && wantsDataScience;

  return `Bạn là chuyên gia tư vấn du học. Đánh giá hồ sơ sau và trả lời ĐÚNG theo cấu trúc bên dưới — không thêm, không bớt.

=== HỒ SƠ ===
- Cấp học: ${LEVEL_LABELS[profile.currentLevel]}, mục tiêu: ${DEGREE_LABELS[profile.targetDegree]}
- GPA: ${profile.gpa || "?"}/${profile.gpaScale}
- Tiếng Anh: ${englishStatus}
- Budget: ${budget}
- Ngành quan tâm: ${profile.fieldsOfInterest.join(", ") || "chưa xác định"}
${profile.certifications ? `- Chứng chỉ: ${profile.certifications}` : ""}
${priorities ? `- Ưu tiên: ${priorities}` : ""}
- Nhập học: ${profile.enrollmentYear}
${cv ? `\n=== CV ===\n${cv}` : ""}
${hasMismatch ? "\n[LƯU Ý: Background business/thương mại nhưng muốn apply Data/AI/CS — đây là rủi ro lớn, phải đề cập rõ]\n" : ""}

=== ĐỊNH DẠNG TRẢ LỜI (BẮT BUỘC) ===

**📋 Đánh giá hồ sơ**
- Điểm nổi bật: [1 câu cụ thể từ CV/profile — không nói chung chung]
- Điểm yếu: [1 câu — VD "IELTS X.X thấp hơn yêu cầu TU Munich 6.5" hoặc "Chưa có kinh nghiệm nghiên cứu"]
- Rủi ro chính: [1 câu — mismatch ngành / gap kỹ năng / thiếu chứng chỉ]

**🎯 Ngành phù hợp nhất**
- [Tên ngành tiếng Anh] — [lý do 1 câu, dựa trên background cụ thể]
- [Tên ngành tiếng Anh] — [lý do 1 câu, dựa trên background cụ thể]

**🎓 Khả năng học bổng**
- DAAD (Đức): [Cao / Trung bình / Thấp] — [lý do 1 câu]
- Stipendium Hungaricum (Hungary): [Cao / Trung bình / Thấp] — [lý do 1 câu]

Chỉ viết đúng 7 dòng bullet theo cấu trúc trên. Không giải thích thêm. Không viết lời mở đầu hay kết luận.`;
}

function isExpired(testDate: string): boolean {
  const [mm, yyyy] = testDate.split("/");
  if (!mm || !yyyy) return false;
  const tested = new Date(Number(yyyy), Number(mm) - 1);
  return (new Date().getTime() - tested.getTime()) / (1000 * 60 * 60 * 24 * 30) > 24;
}

export async function POST(request: Request) {
  const { profile }: { profile: StudentProfile } = await request.json();
  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const messages = [
          { role: "system" as const, content: MARCH_SYSTEM_PROMPT },
          { role: "user" as const, content: buildPrompt(profile) },
        ];
        const modelChain = [
          { model: "llama-3.3-70b-versatile", max_tokens: 700 },
          { model: "llama-3.1-8b-instant",    max_tokens: 700 },
          { model: "gemma2-9b-it",            max_tokens: 700 },
        ];
        let completion = null;
        for (const { model, max_tokens } of modelChain) {
          try {
            completion = await groq.chat.completions.create({
              model, messages, stream: true as const, max_tokens, temperature: 0.3,
            });
            break;
          } catch (e: unknown) {
            if ((e as { status?: number })?.status === 429 || (e as { status?: number })?.status === 413) continue;
            throw e;
          }
        }
        if (!completion) throw new Error("Tất cả model đều bị rate limit. Vui lòng thử lại sau vài phút.");
        for await (const chunk of completion) {
          const text = chunk.choices[0]?.delta?.content ?? "";
          if (text) controller.enqueue(encoder.encode(text));
        }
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
