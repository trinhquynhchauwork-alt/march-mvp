import Groq from "groq-sdk";

export async function POST(request: Request) {
  const { url, programName, school } = await request.json();

  const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  let pageText = "";
  let fromWeb = false;

  // Attempt to fetch the admissions page
  if (url && url.startsWith("http")) {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "en-US,en;q=0.5",
        },
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const html = await res.text();
        pageText = html
          .replace(/<script[\s\S]*?<\/script>/gi, "")
          .replace(/<style[\s\S]*?<\/style>/gi, "")
          .replace(/<nav[\s\S]*?<\/nav>/gi, "")
          .replace(/<header[\s\S]*?<\/header>/gi, "")
          .replace(/<footer[\s\S]*?<\/footer>/gi, "")
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/\s{2,}/g, " ")
          .trim()
          .slice(0, 6000);
        fromWeb = pageText.length > 200;
      }
    } catch { /* fetch failed — fall back to AI knowledge */ }
  }

  const prompt = fromWeb
    ? `Từ nội dung trang web dưới đây của trường ${school}, hãy trích xuất thông tin apply cho chương trình "${programName}".

Trả lời bằng tiếng Việt, ngắn gọn, bullet points:
- Tài liệu cần nộp (SOP, LOR, transcript, CV, v.v.)
- Yêu cầu tiếng Anh (IELTS/TOEFL tối thiểu)
- Yêu cầu GPA (nếu có)
- Deadline nộp hồ sơ
- Yêu cầu đặc biệt khác (nếu có)

Chỉ liệt kê những gì có trong nội dung trang web. Nếu không tìm thấy thông tin nào, ghi "Không tìm thấy trên trang này".

Nội dung trang web:
${pageText}`
    : `Hãy liệt kê các yêu cầu hồ sơ apply cho chương trình "${programName}" tại trường ${school}.

Trả lời bằng tiếng Việt, ngắn gọn, bullet points:
- Tài liệu cần nộp
- Yêu cầu tiếng Anh
- Yêu cầu GPA (nếu có)
- Deadline thông thường
- Yêu cầu đặc biệt (nếu có)

Chỉ liệt kê những gì bạn biết chắc. Ghi "(cần verify)" nếu không chắc.`;

  try {
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 500,
      temperature: 0.1,
    });
    return Response.json({
      requirements: completion.choices[0]?.message?.content ?? "",
      fromWeb,
    });
  } catch {
    return Response.json({ error: "Không thể tải thông tin" }, { status: 500 });
  }
}
