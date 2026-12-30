'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { CopilotElementContext } from '@/lib/copilot/types';
import { Target, X } from 'lucide-react';

interface ElementInspectorProps {
  isInspecting: boolean;
  onStopInspecting: () => void;
  onSelectElement: (context: CopilotElementContext) => void;
}

interface HoveredBox {
  top: number;
  left: number;
  width: number;
  height: number;
  title: string;
  id: string;
}

export function ElementInspector({
  isInspecting,
  onStopInspecting,
  onSelectElement,
}: ElementInspectorProps) {
  const [hoveredBox, setHoveredBox] = useState<HoveredBox | null>(null);

  const getElementDetails = useCallback((el: HTMLElement) => {
    const copilotId =
      el.getAttribute('data-copilot-id') ||
      el.closest('[data-copilot-id]')?.getAttribute('data-copilot-id');
    const copilotTitle =
      el.getAttribute('data-copilot-title') ||
      el.closest('[data-copilot-title]')?.getAttribute('data-copilot-title');
    const copilotData =
      el.getAttribute('data-copilot-data') ||
      el.closest('[data-copilot-data]')?.getAttribute('data-copilot-data');
    const copilotSection =
      el.getAttribute('data-copilot-section') ||
      el.closest('[data-copilot-section]')?.getAttribute('data-copilot-section') ||
      'Splošno';

    const target =
      ((copilotId ? el.closest(`[data-copilot-id="${copilotId}"]`) : el) as HTMLElement) || el;

    const title =
      copilotTitle ||
      target.getAttribute('aria-label') ||
      target.querySelector('h1, h2, h3, h4, h5, [role="heading"]')?.textContent?.trim() ||
      target.dataset.title ||
      target.tagName.toLowerCase();

    const id =
      copilotId ||
      target.id ||
      `${target.tagName.toLowerCase()}-${Math.abs(hashString(title || 'el'))}`;

    const content =
      target.innerText?.slice(0, 1000) ||
      target.textContent?.slice(0, 1000) ||
      '';

    let parsedData: any = undefined;
    if (copilotData) {
      try {
        parsedData = JSON.parse(copilotData);
      } catch {
        parsedData = copilotData;
      }
    }

    return {
      target,
      title: title.slice(0, 60),
      id,
      section: copilotSection,
      content,
      data: parsedData,
    };
  }, []);

  useEffect(() => {
    if (!isInspecting) {
      setHoveredBox(null);
      return;
    }

    const handleMouseMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.closest('[data-copilot-ui="true"]')) {
        setHoveredBox(null);
        return;
      }

      const inspectable =
        (target.closest(
          '[data-copilot-id], [data-copilot-title], [role="region"], [role="tabpanel"], .card, .border, article, section, table, tr, button'
        ) as HTMLElement) || target;

      const rect = inspectable.getBoundingClientRect();
      const details = getElementDetails(inspectable);

      setHoveredBox({
        top: rect.top + window.scrollY,
        left: rect.left + window.scrollX,
        width: rect.width,
        height: rect.height,
        title: details.title,
        id: details.id,
      });
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.closest('[data-copilot-ui="true"]')) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      const inspectable =
        (target.closest(
          '[data-copilot-id], [data-copilot-title], [role="region"], [role="tabpanel"], .card, .border, article, section, table, tr, button'
        ) as HTMLElement) || target;

      const details = getElementDetails(inspectable);

      onSelectElement({
        elementId: details.id,
        section: details.section,
        title: details.title,
        snippet: details.content,
        data: details.data,
      });

      onStopInspecting();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onStopInspecting();
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('click', handleClick, { capture: true });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('click', handleClick, { capture: true });
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isInspecting, getElementDetails, onSelectElement, onStopInspecting]);

  if (!isInspecting) return null;

  return (
    <>
      {/* Sleek Hardware Top Banner */}
      <div
        data-copilot-ui="true"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-2.5 px-4 py-2 bg-[#12141a]/95 text-zinc-100 rounded-full shadow-2xl border border-white/[0.12] backdrop-blur-md text-xs font-mono font-medium animate-in fade-in slide-in-from-top-4"
      >
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
        <span>🎯 Način označevanja: Kliknite element na strani</span>
        <button
          onClick={onStopInspecting}
          className="ml-2 p-0.5 hover:bg-zinc-800 rounded-full transition-colors text-zinc-400 hover:text-white cursor-pointer"
          title="Prekliči (Esc)"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Emerald Hover Box */}
      {hoveredBox && (
        <div
          data-copilot-ui="true"
          style={{
            position: 'absolute',
            top: hoveredBox.top,
            left: hoveredBox.left,
            width: hoveredBox.width,
            height: hoveredBox.height,
            pointerEvents: 'none',
            zIndex: 9998,
          }}
          className="border-2 border-emerald-500/80 bg-emerald-500/5 rounded-lg shadow-[0_0_20px_rgba(16,185,129,0.25)] transition-all duration-75"
        >
          <div className="absolute -top-6 left-0 px-2 py-0.5 bg-[#12141a] text-zinc-200 border border-emerald-500/40 text-[10px] font-mono rounded shadow-md truncate max-w-xs flex items-center gap-1.5 pointer-events-none">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>{hoveredBox.title || hoveredBox.id}</span>
          </div>
        </div>
      )}
    </>
  );
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}
