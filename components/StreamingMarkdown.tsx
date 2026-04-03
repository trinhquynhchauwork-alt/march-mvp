"use client";

import dynamic from "next/dynamic";

const MarkdownRenderer = dynamic(() => import("./MarkdownRenderer"), { ssr: false });

interface StreamingMarkdownProps {
  content: string;
  loading?: boolean;
}

export default function StreamingMarkdown({ content, loading }: StreamingMarkdownProps) {
  return <MarkdownRenderer content={content} loading={loading} />;
}
