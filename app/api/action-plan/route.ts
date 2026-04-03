import Groq from "groq-sdk";
import { MARCH_SYSTEM_PROMPT } from "@/lib/system-prompt";
import {
  StudentProfile,
  LEVEL_LABELS,
  DEGREE_LABELS,
  PRIORITY_OPTIONS,
} from "@/lib/types";

function buildPrompt(profile: StudentProfile, selectedSchools: string[]): string {
  const priorityLabels = profile.priorities
    .map((v) => PRIORITY_OPTIONS.find((p) => p.value === v)?.label)
    .filter(Boolean)
    .join(", ");

  const today = new Date();
  const todayStr = today.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
  const enrollmentYear = parseInt(profile.enrollmentYear) || today.getFullYear() + 1;
  const monthsLeft = Math.max(1, (enrollmentYear - today.getFullYear()) * 12 - today.getMonth() + 8);

  // Detect field mismatch signals
  const fields = profile.fieldsOfInterest.map(f => f.toLowerCase()).join(" ");
  const cvText = profile.cvText?.slice(0, 600) || "";
  const cvLower = cvText.toLowerCase();
  const hasTechBackground = ["computer", "software", "engineering", "it ", "data", "coding", "developer", "lập trình", "công nghệ"].some(k => cvLower.includes(k));
  const hasBusinessBackground = ["commerce", "business", "marketing", "finance", "kinh tế", "kinh doanh", "thương mại", "quản trị"].some(k => cvLower.includes(k) || profile.currentLevel.includes(k));
  const wantsDataScience = ["data", "analytics", "machine learning", "ai ", "artificial", "computer science"].some(k => fields.includes(k));
  const hasMismatch = hasBusinessBackground && !hasTechBackground && wantsDataScience;

  // Detect MBA in selected schools
  const hasMBA = selectedSchools.some(s => s.toLowerCase().includes("mba"));
  // Detect Hungary schools for SH scholarship deadline
  const hasHungary = selectedSchools.some(s =>
    ["corvinus", "bme", "elte", "pécs", "debrecen", "ceu", "bueb", "bge"].some(k => s.toLowerCase().includes(k))
  );
  const hasGermany = selectedSchools.some(s =>
    ["tum", "lmu", "mannheim", "goethe", "esmt", "whu", "frankfurt", "berlin", "rwth", "cologne", "fau"].some(k => s.toLowerCase().includes(k))
  );

  return `=== THÔNG TIN HỌC SINH ===
Cấp học hiện tại: ${LEVEL_LABELS[profile.currentLevel]}
Bằng cấp mục tiêu: ${DEGREE_LABELS[profile.targetDegree]}
GPA: ${profile.gpa || "?"}/${profile.gpaScale}
Tiếng Anh: ${profile.englishProficiency.toUpperCase()}${profile.englishScore ? " " + profile.englishScore : " (chưa thi)"}
Budget: ${(() => { const m = parseInt(profile.annualBudget || "0"); return m ? `~€${Math.round(m / 26_000).toLocaleString()}/năm` : "chưa điền"; })()}
Ngành quan tâm: ${profile.fieldsOfInterest.join(", ") || "chưa xác định"}
Ưu tiên: ${priorityLabels || "chưa điền"}
Dự kiến nhập học: ${profile.enrollmentYear}
${profile.certifications ? `Chứng chỉ: ${profile.certifications}` : ""}
${cvText ? `\nCV (tóm tắt): ${cvText}` : ""}

=== TRƯỜNG ĐÃ CHỌN (${selectedSchools.length} trường) ===
${selectedSchools.map((s, i) => `${i + 1}. ${s}`).join("\n")}

=== NHIỆM VỤ: ACTION PLAN CÁ NHÂN HÓA ===
Hôm nay: ${todayStr} | Còn khoảng ${monthsLeft} tháng đến nhập học ${profile.enrollmentYear}.
${hasMismatch ? "\n⚠️ PHÁT HIỆN MISMATCH: Background business/commerce nhưng muốn apply Data/AI/CS. Đề cập rõ trong phân tích gap.\n" : ""}

⚠️ QUY TẮC DỊCH THUẬT: "apply" = "nộp hồ sơ" (KHÔNG ĐƯỢC dịch là "ứng dụng"). "application" = "hồ sơ". Giữ nguyên tiếng Anh cho: SOP, LOR, IELTS, TOEFL, GMAT, DAAD, CV, GPA.

Viết Action Plan theo đúng cấu trúc sau, ngắn gọn, thực tế, cá nhân hóa theo profile:

## 🎯 Thứ tự ưu tiên apply

Dựa trên ${selectedSchools.length} trường đã chọn, sắp xếp theo thứ tự nên chuẩn bị hồ sơ trước (deadline sớm nhất hoặc cạnh tranh nhất):

| Thứ tự | Trường & Ngành | Lý do ưu tiên | Deadline ước tính |
|--------|---------------|---------------|------------------|

Ghi chú: trường nào có deadline sớm hơn → ưu tiên cao hơn. DAAD/Stipendium Hungaricum có deadline riêng (thường tháng 1–2), cần apply song song.

## ⚠️ Phân tích Gap & Cảnh báo

Phân tích thẳng thắn dựa trên profile thực tế:
- **Tiếng Anh**: So sánh điểm hiện tại (${profile.englishScore || "chưa thi"}) với minimum requirement của từng trường đã chọn. Mục tiêu = đạt đúng minimum requirement của trường khó nhất, KHÔNG yêu cầu cao hơn nếu không cần thiết. Nếu chưa thi → ưu tiên #1.${hasMBA ? "\n- **GMAT**: Với các chương trình MBA đã chọn — GMAT không bắt buộc nhưng là lợi thế cạnh tranh (target 600–650). Kiểm tra từng trường xem có waiver policy không." : ""}
- **GPA**: ${profile.gpa || "?"}/${profile.gpaScale} — đánh giá so với mức điển hình của các trường đã chọn (nêu con số cụ thể). Nếu thấp hơn, gợi ý cách bù (SOP mạnh, kinh nghiệm làm việc...).
- **Ngành học**: ${hasMismatch ? "⚠️ Background business/thương mại NHƯNG muốn apply Data Science/AI/CS — rủi ro cao bị reject. Cần bổ sung: khóa học Python/Statistics, dự án cá nhân, chứng chỉ liên quan (Google Data Analytics, Coursera ML)." : "Đánh giá mức độ phù hợp giữa background và ngành apply."}
- **Điểm yếu hồ sơ**: Chỉ ra 1–2 điểm cụ thể cần cải thiện ngay cho các trường đã chọn.

## 📅 Timeline ${today.getFullYear()}–${profile.enrollmentYear}

Tạo bảng timeline theo tháng, tính ngược từ nhập học. Cụ thể theo ${selectedSchools.length} trường đã chọn:

| Thời gian | Việc cần làm | Trường liên quan | Ghi chú |
|-----------|--------------|-----------------|---------|

Yêu cầu:
- Tháng cụ thể (VD: "Tháng 4–5/${today.getFullYear()}")
- Ôn & thi ${profile.englishProficiency === "none" ? "IELTS/TOEFL" : profile.englishProficiency.toUpperCase()} với mục tiêu = minimum requirement của trường khó nhất trong danh sách
${hasHungary ? "- Thêm mốc: Nộp hồ sơ Stipendium Hungaricum qua Bộ GD&ĐT VN (deadline thường tháng 1–2)" : ""}
${hasGermany ? "- Thêm mốc: DAAD scholarship application nếu phù hợp" : ""}
${hasMismatch ? "- Thêm mốc: Hoàn thành khóa học kỹ năng bổ sung" : ""}
- Ghi rõ trường nào apply tháng nào (khác nhau cho từng trường)

## ✅ Checklist

### Thi cử & Chứng chỉ
- [ ] (mục tiêu điểm = minimum requirement của trường đã chọn, không cao hơn nếu không cần)${hasMBA ? "\n- [ ] Cân nhắc GMAT (nice-to-have cho MBA, target 600–650)" : ""}
- [ ] ...

### Hồ sơ & Tài liệu
- [ ] SOP/Motivation letter riêng cho từng trường (nêu tên từng trường cụ thể)
- [ ] ...

### Nộp hồ sơ (theo thứ tự deadline)
${selectedSchools.map((s, i) => `- [ ] ${s} — verify deadline trên website`).join("\n")}

### Học bổng
${hasHungary ? "- [ ] Stipendium Hungaricum — apply song song qua Bộ GD&ĐT VN + portal SH (deadline tháng 1–2)" : ""}
${hasGermany ? "- [ ] DAAD — kiểm tra đợt apply phù hợp trên daad.de" : ""}

## 💡 3 Việc cần làm NGAY

Ba hành động ưu tiên cao nhất trong 30 ngày tới, dựa trên profile và các trường đã chọn. Thẳng thắn, không chung chung.

⚠️ Deadline là ước tính — verify trực tiếp trên website từng trường trước khi apply.`;
}

export async function POST(request: Request) {
  const { profile, selectedSchools }: { profile: StudentProfile; selectedSchools: string[] } =
    await request.json();

  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const messages = [
          { role: "system" as const, content: MARCH_SYSTEM_PROMPT },
          { role: "user" as const, content: buildPrompt(profile, selectedSchools) },
        ];
        const modelChain = [
          { model: "llama-3.3-70b-versatile", max_tokens: 3000 },
          { model: "llama-3.1-8b-instant",    max_tokens: 3000 },
          { model: "gemma2-9b-it",            max_tokens: 3000 },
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
        controller.enqueue(
          encoder.encode(`\n\n❌ Lỗi: ${err instanceof Error ? err.message : err}`)
        );
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" },
  });
}
