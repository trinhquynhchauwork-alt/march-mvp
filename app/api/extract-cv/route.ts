import Groq from "groq-sdk";
import { COMMON_FIELDS } from "@/lib/types";

export async function POST(req: Request) {
  const { cvText } = await req.json();
  if (!cvText) return Response.json({ extracted: {} });

  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

  const prompt = `Đọc CV dưới đây và trích xuất thông tin theo đúng định dạng JSON này. Chỉ điền giá trị nếu thông tin RÕ RÀNG có trong CV. Dùng null nếu không tìm thấy.

CÁC GIÁ TRỊ HỢP LỆ:
- currentLevel: "grade10" | "grade11" | "grade12" | "undergrad" (đang học đại học, chưa tốt nghiệp) | "graduated" (đã có bằng đại học)
- targetDegree: "bachelor" | "master"
- gpa: string số thuần, VD "3.7" hoặc "8.5"
- gpa: string số thuần (VD "3.7", "8.5", "4.9"). Nếu CV ghi "4.9/5.0" thì gpa="4.9"
- gpaScale: "4.0" | "10" | "100" | "other". Dùng "other" khi thang điểm không phải 3 loại trên (VD /5.0). GPA > 4.0 KHÔNG thể là scale "4.0"
- englishProficiency: "ielts" | "toefl" | "duolingo" | "none"
- englishScore: string số, VD "7.0"
- englishTestDate: format "MM/YYYY", VD "06/2023"
- certifications: string, VD "GMAT 720, GRE 320"
- fieldsOfInterest: mảng các ngành từ danh sách: [${COMMON_FIELDS.map(f => `"${f}"`).join(", ")}]
- extracurriculars: string tóm tắt ngắn các hoạt động ngoại khóa, thành tích

Trả về JSON thuần tuý, không có markdown, không giải thích. Ví dụ:
{"currentLevel":"graduated","targetDegree":"master","gpa":"3.7","gpaScale":"4.0","englishProficiency":"ielts","englishScore":"7.0","englishTestDate":"03/2023","certifications":null,"fieldsOfInterest":["Kinh doanh / Quản trị"],"extracurriculars":"Chủ tịch CLB..."}

CV:
${cvText.slice(0, 8000)}`;

  try {
    let completion;
    try {
      completion = await groq.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: "Bạn trích xuất thông tin từ CV. Chỉ trả về JSON thuần tuý." },
          { role: "user", content: prompt },
        ],
        max_tokens: 600,
        temperature: 0.1,
      });
    } catch (e: unknown) {
      if ((e as { status?: number })?.status === 429) {
        completion = await groq.chat.completions.create({
          model: "llama-3.1-8b-instant",
          messages: [
            { role: "system", content: "Bạn trích xuất thông tin từ CV. Chỉ trả về JSON thuần tuý." },
            { role: "user", content: prompt },
          ],
          max_tokens: 600,
          temperature: 0.1,
        });
      } else throw e;
    }

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const cleaned = raw.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    const extracted = JSON.parse(cleaned);
    return Response.json({ extracted });
  } catch (e) {
    console.error("extract-cv error:", e);
    return Response.json({ extracted: {} });
  }
}
