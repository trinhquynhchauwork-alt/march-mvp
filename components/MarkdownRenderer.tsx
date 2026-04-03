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
    <div className="prose max-w-none">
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
            <div className="table-scroll my-4 rounded-xl border border-pink-100 overflow-hidden">
              <table className="min-w-full">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-pink-50 border-b-2 border-pink-400">{children}</thead>
          ),
          th: ({ children }) => (
            <th className="px-4 py-3 text-left text-xs font-semibold text-pink-500 uppercase tracking-wider whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-4 py-3 text-sm text-slate-800 border-b border-pink-50 align-top">
              {children}
            </td>
          ),
          tr: ({ children }) => (
            <tr className="hover:bg-pink-50/60 transition-colors">{children}</tr>
          ),
          h2: ({ children }) => (
            <h2 className="text-xl font-bold text-slate-900 mt-8 mb-4">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-lg font-semibold text-slate-900 mt-6 mb-3">{children}</h3>
          ),
          p: ({ children }) => (
            <p className="text-slate-800 leading-relaxed mb-4">{children}</p>
          ),
          ul: ({ children }) => (
            <ul className="text-slate-800 space-y-1 list-disc list-inside mb-4">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="text-slate-800 space-y-1 list-decimal list-inside mb-4">{children}</ol>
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
            <blockquote className="border-l-4 border-pink-300 pl-4 text-slate-500 italic my-4">
              {children}
            </blockquote>
          ),
          code: ({ children }) => (
            <code className="bg-pink-50 text-pink-600 px-1.5 py-0.5 rounded text-sm">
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
