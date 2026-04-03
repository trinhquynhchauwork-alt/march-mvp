import { NextRequest } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) return Response.json({ error: "Không có file" }, { status: 400 });

    const buffer = Buffer.from(await file.arrayBuffer());
    const name = file.name.toLowerCase();

    if (name.endsWith(".txt")) {
      return Response.json({ text: buffer.toString("utf-8") });
    }

    if (name.endsWith(".pdf")) {
      try {
        // Use internal path to bypass pdf-parse's self-test file loading (serverless safe)
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const pdfParse = require("pdf-parse/lib/pdf-parse.js");
        const data = await pdfParse(buffer);
        const text = (data.text ?? "").trim();
        if (text.length < 20) {
          return Response.json(
            { error: "PDF này không có văn bản đọc được (có thể là file scan/ảnh). Hãy thử export PDF dạng text, hoặc dùng file .txt." },
            { status: 422 }
          );
        }
        return Response.json({ text });
      } catch (pdfErr) {
        console.error("pdf-parse error:", pdfErr);
        return Response.json(
          { error: "Không đọc được PDF. Thử export CV thành .txt rồi upload lại." },
          { status: 500 }
        );
      }
    }

    return Response.json({ error: "Chỉ hỗ trợ .pdf và .txt" }, { status: 400 });
  } catch (err) {
    console.error("parse-cv route error:", err);
    return Response.json({ error: "Lỗi server. Thử lại." }, { status: 500 });
  }
}
