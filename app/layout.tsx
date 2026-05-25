import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "March – Tư vấn du học AI",
  description:
    "March phân tích profile của bạn và nói thẳng trường nào phù hợp — không hoa hồng, không conflict of interest",
  keywords: "du học, tư vấn du học, học bổng, đại học nước ngoài, Việt Nam",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-slate-200 text-slate-900 antialiased flex justify-center items-start">
        <div className="w-full max-w-[430px] min-h-screen bg-[#FFF8FC] relative overflow-x-hidden shadow-2xl">
          {children}
        </div>
      </body>
    </html>
  );
}
