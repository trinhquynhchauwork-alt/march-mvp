"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface Props {
  content: string;
  loading?: boolean;
}

export default function MarkdownRenderer({ content, loading }: Props) {
  return (
    <div className="text-sm text-slate-800 leading-relaxed">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer"
              className="text-pink-500 underline hover:text-pink-700 break-all">
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto -mx-1 my-3 rounded-xl border border-pink-100">
              <table className="w-full text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-pink-50 border-b border-pink-200">{children}</thead>
          ),
          th: ({ children }) => (
            <th className="px-2.5 py-2 text-left text-[11px] font-semibold text-pink-500 uppercase tracking-wide whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-2.5 py-2 text-xs text-slate-700 border-b border-pink-50 align-top leading-snug">
              {children}
            </td>
          ),
          tr: ({ children }) => (
            <tr className="hover:bg-pink-50/40 transition-colors">{children}</tr>
          ),
          h2: ({ children }) => (
            <h2 className="text-sm font-bold text-slate-900 mt-5 mb-2">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-xs font-semibold text-slate-800 mt-4 mb-1.5">{children}</h3>
          ),
          p: ({ children }) => (
            <p className="text-xs text-slate-700 leading-relaxed mb-2">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="text-xs text-slate-700 space-y-1 list-disc list-inside mb-3">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="text-xs text-slate-700 space-y-1 list-decimal list-inside mb-3">{children}</ol>
          ),
          li: ({ children }) => {
            const normalizedChildren = Array.isArray(children)
              ? children.map((child) =>
                  React.isValidElement(child)
                    ? (child.props as { children?: React.ReactNode }).children
                    : child
                )
              : children;
            return <li className="leading-relaxed">{normalizedChildren}</li>;
          },
          strong: ({ children }) => (
            <strong className="text-slate-900 font-semibold">{children}</strong>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-3 border-pink-300 pl-3 text-slate-500 italic my-3 text-xs">
              {children}
            </blockquote>
          ),
          code: ({ children }) => (
            <code className="bg-pink-50 text-pink-600 px-1 py-0.5 rounded text-[11px]">
              {children}
            </code>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
      {loading && (
        <span className="inline-flex items-center gap-1 text-pink-300 loading-dots">
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
        </span>
      )}
    </div>
  );
}
