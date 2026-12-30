'use client';

import React from 'react';

interface CopilotMarkdownProps {
  content: string;
}

export function CopilotMarkdown({ content }: CopilotMarkdownProps) {
  if (!content) return null;

  // Split by code blocks, tables, and headings cleanly
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let tableBuffer: string[] = [];
  let inTable = false;
  let codeBuffer: string[] = [];
  let inCodeBlock = false;
  let codeLang = '';

  const flushTable = (key: string) => {
    if (tableBuffer.length > 0) {
      elements.push(renderTable(tableBuffer, key));
      tableBuffer = [];
      inTable = false;
    }
  };

  const flushCodeBlock = (key: string) => {
    const codeText = codeBuffer.join('\n');
    elements.push(
      <div key={key} className="my-2.5 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-xs">
        {codeLang ? (
          <div className="flex items-center justify-between border-b border-zinc-800/80 bg-zinc-900/90 px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-zinc-400">
            <span>{codeLang}</span>
          </div>
        ) : null}
        <pre className="overflow-x-auto p-3 text-[11px] leading-relaxed font-mono text-zinc-100">
          <code>{codeText}</code>
        </pre>
      </div>
    );
    codeBuffer = [];
    inCodeBlock = false;
    codeLang = '';
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      if (inTable) flushTable(`table_before_code_${i}`);
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLang = trimmed.slice(3).trim();
        codeBuffer = [];
      } else {
        flushCodeBlock(`code_${i}`);
      }
      continue;
    }

    if (inCodeBlock) {
      codeBuffer.push(line);
      continue;
    }

    const isTableRow = trimmed.startsWith('|') && trimmed.endsWith('|');

    if (isTableRow) {
      inTable = true;
      tableBuffer.push(line);
      continue;
    } else if (inTable) {
      flushTable(`table_${i}`);
    }

    if (line.trim() === '---' || line.trim() === '***') {
      elements.push(
        <hr key={`hr_${i}`} className="my-3 border-zinc-200 " />
      );
      continue;
    }

    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={`h4_${i}`} className="text-sm font-bold text-zinc-900  mt-3 mb-1 tracking-tight">
          {renderInline(line.slice(4))}
        </h4>
      );
      continue;
    }

    if (line.startsWith('## ')) {
      elements.push(
        <h3 key={`h3_${i}`} className="text-sm font-bold text-zinc-900  mt-3.5 mb-1.5 tracking-tight">
          {renderInline(line.slice(3))}
        </h3>
      );
      continue;
    }

    if (line.startsWith('# ')) {
      elements.push(
        <h2 key={`h2_${i}`} className="text-base font-bold text-zinc-900  mt-4 mb-2 tracking-tight">
          {renderInline(line.slice(2))}
        </h2>
      );
      continue;
    }

    if (line.trim().startsWith('* ') || line.trim().startsWith('- ')) {
      const bulletText = line.trim().slice(2);
      elements.push(
        <div key={`li_${i}`} className="flex items-start gap-2 my-1 pl-1 text-zinc-700 ">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
          <span className="flex-1">{renderInline(bulletText)}</span>
        </div>
      );
      continue;
    }

    const numMatch = line.trim().match(/^(\d+)\.\s+(.*)$/);
    if (numMatch) {
      elements.push(
        <div key={`oli_${i}`} className="flex items-start gap-2 my-1.5 pl-1 text-zinc-700 ">
          <span className="font-mono text-[11px] font-bold text-emerald-600  shrink-0 mt-0.5">
            {numMatch[1]}.
          </span>
          <span className="flex-1">{renderInline(numMatch[2])}</span>
        </div>
      );
      continue;
    }

    if (!line.trim()) {
      elements.push(<div key={`empty_${i}`} className="h-2" />);
      continue;
    }

    elements.push(
      <p key={`p_${i}`} className="my-1 text-zinc-800  leading-relaxed">
        {renderInline(line)}
      </p>
    );
  }

  if (inCodeBlock) {
    flushCodeBlock('code_end');
  }

  if (inTable) {
    flushTable('table_end');
  }

  return <div className="space-y-0.5 text-xs sm:text-[13px]">{elements}</div>;
}

function renderTable(tableLines: string[], key: string) {
  // Filter out delimiter line |---|---|
  const dataLines = tableLines.filter((l) => !l.replace(/\s/g, '').includes('|---|') && !l.replace(/\s/g, '').includes('|:--'));
  if (dataLines.length === 0) return null;

  const headerCells = dataLines[0]
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim());

  const rows = dataLines.slice(1).map((row) =>
    row
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim())
  );

  return (
    <div key={key} className="my-3 overflow-x-auto rounded-xl border border-zinc-200  shadow-xs">
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="bg-zinc-100  border-b border-zinc-200 ">
            {headerCells.map((h, idx) => (
              <th key={idx} className="px-3 py-2 font-semibold text-zinc-900  whitespace-nowrap">
                {renderInline(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200/70 ">
          {rows.map((r, rIdx) => (
            <tr key={rIdx} className="hover:bg-zinc-50  transition-colors">
              {r.map((c, cIdx) => (
                <td key={cIdx} className="px-3 py-2 text-zinc-700  align-top">
                  {renderInline(c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function renderInline(text: string) {
  // Bold **text**
  const parts = text.split(/(\*\*.*?\*\*|`.*?`)/g);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-zinc-950 ">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-zinc-200/80  text-emerald-700  border border-zinc-300/60 "
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}
