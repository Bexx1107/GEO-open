'use client';

import React, { useEffect, useState, useRef } from 'react';
import { Sparkles, MessageSquarePlus } from 'lucide-react';

interface TextSelectionToolbarProps {
  onAskSelection: (selectedText: string) => void;
}

interface SelectionPosition {
  top: number;
  left: number;
}

export function TextSelectionToolbar({ onAskSelection }: TextSelectionToolbarProps) {
  const [selectedText, setSelectedText] = useState('');
  const [position, setPosition] = useState<SelectionPosition | null>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMouseUp = () => {
      setTimeout(() => {
        const selection = window.getSelection();
        if (!selection || selection.isCollapsed) {
          setPosition(null);
          setSelectedText('');
          return;
        }

        const text = selection.toString().trim();
        if (text.length < 3 || text.length > 2500) {
          setPosition(null);
          setSelectedText('');
          return;
        }

        // Never trigger for brand name or search engine name
        const cleanText = text.toLowerCase();
        if (
          cleanText === 'GEO-open' ||
          cleanText === 'geoo' ||
          cleanText === 'geoo si' ||
          cleanText === 'open geo' ||
          cleanText === 'open-geo'
        ) {
          setPosition(null);
          setSelectedText('');
          return;
        }

        const range = selection.getRangeAt(0);
        const container = range.commonAncestorContainer;
        const containerEl = container instanceof HTMLElement ? container : container?.parentElement;
        const anchorEl = selection.anchorNode instanceof HTMLElement ? selection.anchorNode : selection.anchorNode?.parentElement;
        const focusEl = selection.focusNode instanceof HTMLElement ? selection.focusNode : selection.focusNode?.parentElement;

        const isExcluded = (el: HTMLElement | null | undefined) =>
          !!el?.closest(
            '[data-copilot-ui="true"], [data-no-copilot="true"], nav, aside, header, footer, button, a, input, textarea, select, [role="navigation"], [role="tablist"], [role="menu"], [role="toolbar"], .clay-sidebar, .clay-header'
          );

        if (isExcluded(containerEl) || isExcluded(anchorEl) || isExcluded(focusEl)) {
          setPosition(null);
          setSelectedText('');
          return;
        }

        const rect = range.getBoundingClientRect();

        if (rect.width === 0 && rect.height === 0) {
          setPosition(null);
          return;
        }

        setSelectedText(text);
        setPosition({
          top: rect.top + window.scrollY - 40,
          left: Math.max(10, rect.left + window.scrollX + rect.width / 2 - 80),
        });
      }, 20);
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (toolbarRef.current && toolbarRef.current.contains(e.target as Node)) {
        return;
      }
      setPosition(null);
    };

    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('mousedown', handleMouseDown);

    return () => {
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, []);

  if (!position || !selectedText) return null;

  return (
    <div
      ref={toolbarRef}
      data-copilot-ui="true"
      style={{
        position: 'absolute',
        top: position.top,
        left: position.left,
        zIndex: 9999,
      }}
      className="animate-in fade-in zoom-in-95 duration-150"
    >
      <button
        onClick={() => {
          onAskSelection(selectedText);
          setPosition(null);
          window.getSelection()?.removeAllRanges();
        }}
        className="flex items-center gap-2 px-3 py-1.5 bg-[#12141a]/95 text-zinc-200 text-xs font-semibold rounded-full shadow-2xl border border-white/[0.12] hover:border-zinc-400 hover:text-white transition-all group backdrop-blur-md cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5 text-emerald-400 group-hover:scale-110 transition-transform" />
        <span>Vprašaj GEO Copilot</span>
        <MessageSquarePlus className="w-3 h-3 text-zinc-500 group-hover:text-zinc-300" />
      </button>
    </div>
  );
}
