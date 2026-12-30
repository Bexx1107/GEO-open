'use client';

import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import { HelpCircle, Info, X } from 'lucide-react';

const TOOLTIP_OPEN_EVENT = 'stat-tooltip-opened';

export interface StatHelpContent {
  /** Short, crystal-clear title in plain Slovenian */
  title: string;
  /** What this number/stat means in everyday terms with ZERO technical jargon */
  meaning?: string;
  whatIsThis?: string;
  /** Why this metric matters for the user's business and real customer acquisition */
  importance?: string;
  whyItMatters?: string;
  /** Concrete guidelines on how to interpret the score (what is great, okay, or requires action) */
  goodBenchmark?: string;
  recommendation?: string;
}

interface StatHelpTooltipProps {
  content: StatHelpContent;
  /** Optional icon variant: 'help' (?) or 'info' (i) */
  iconVariant?: 'help' | 'info';
  /** Button sizing classes */
  className?: string;
}

/**
 * StatHelpTooltip - Explains metrics and numbers in plain Slovenian for users
 * who rarely use AI or computers.
 * 
 * Viewport-aware: automatically detects available screen space above and below,
 * ensuring tooltips never get clipped at the top of the browser window.
 */
export function StatHelpTooltip({
  content,
  iconVariant = 'help',
  className = '',
}: StatHelpTooltipProps) {
  const tooltipId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [placement, setPlacement] = useState<{
    vertical: 'top' | 'bottom';
    horizontal: 'center' | 'left' | 'right';
  }>({ vertical: 'bottom', horizontal: 'center' });

  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<NodeJS.Timeout | null>(null);

  const meaningText = content.meaning || content.whatIsThis || '';
  const importanceText = content.importance || content.whyItMatters;
  const benchmarkText = content.goodBenchmark || content.recommendation;

  const calculatePosition = useCallback(() => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;

    const spaceAbove = rect.top;
    const spaceBelow = viewportHeight - rect.bottom;

    // Rich tooltip height is ~270-330px
    const neededHeight = 310;

    // If space above is tight (< neededHeight), OR if there is more space below than above, place below
    let vertical: 'top' | 'bottom' = 'bottom';
    if (spaceAbove >= neededHeight && spaceAbove > spaceBelow + 50) {
      vertical = 'top';
    } else {
      vertical = 'bottom';
    }

    // Horizontal positioning: tooltip is 288px-320px wide (w-72 to w-80)
    const halfWidth = 160;
    const centerX = rect.left + rect.width / 2;
    let horizontal: 'center' | 'left' | 'right' = 'center';

    if (centerX - halfWidth < 16) {
      horizontal = 'left';
    } else if (centerX + halfWidth > viewportWidth - 16) {
      horizontal = 'right';
    }

    setPlacement({ vertical, horizontal });
  }, []);

  const handleOpen = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    // Broadcast to close other open tooltips
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(TOOLTIP_OPEN_EVENT, { detail: { id: tooltipId } }));
    }
    calculatePosition();
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    closeTimerRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 150);
  };

  const handleMouseEnterTooltip = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  // Close when another tooltip is opened
  useEffect(() => {
    function handleOtherOpened(e: Event) {
      const customEvent = e as CustomEvent<{ id: string }>;
      if (customEvent.detail?.id !== tooltipId) {
        setIsOpen(false);
      }
    }

    window.addEventListener(TOOLTIP_OPEN_EVENT, handleOtherOpened);
    return () => {
      window.removeEventListener(TOOLTIP_OPEN_EVENT, handleOtherOpened);
    };
  }, [tooltipId]);

  // Close on outside click, Escape, or reposition on resize/scroll
  useEffect(() => {
    if (!isOpen) return;

    calculatePosition();

    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    function handleScrollOrResize() {
      calculatePosition();
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, calculatePosition]);

  // Determine positioning classes
  const verticalClass =
    placement.vertical === 'top'
      ? 'bottom-full mb-2.5 animate-in fade-in slide-in-from-bottom-2'
      : 'top-full mt-2.5 animate-in fade-in slide-in-from-top-2';

  const horizontalClass =
    placement.horizontal === 'left'
      ? 'left-0'
      : placement.horizontal === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  const caretVerticalClass =
    placement.vertical === 'top'
      ? 'top-full -mt-1.5 border-b border-r'
      : 'bottom-full -mb-1.5 border-t border-l';

  const caretHorizontalClass =
    placement.horizontal === 'left'
      ? 'left-4'
      : placement.horizontal === 'right'
        ? 'right-4'
        : 'left-1/2 -translate-x-1/2';

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex items-center align-middle ${className}`}
      onMouseEnter={handleOpen}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (isOpen) {
            setIsOpen(false);
          } else {
            handleOpen();
          }
        }}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={`Razlaga: ${content.title}`}
        className="p-1 rounded-full text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
      >
        {iconVariant === 'help' ? (
          <HelpCircle className="w-3.5 h-3.5 text-zinc-400 hover:text-blue-600 transition-colors" />
        ) : (
          <Info className="w-3.5 h-3.5 text-zinc-400 hover:text-blue-600 transition-colors" />
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label={content.title}
          onClick={(e) => e.stopPropagation()}
          onMouseEnter={handleMouseEnterTooltip}
          onMouseLeave={handleMouseLeave}
          className={`absolute z-50 ${verticalClass} ${horizontalClass} w-72 sm:w-80 max-h-[min(440px,80vh)] overflow-y-auto p-3.5 rounded-2xl bg-white border border-zinc-200/90 shadow-2xl text-left text-xs text-zinc-800 duration-150 pointer-events-auto`}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-zinc-100">
            <span className="font-bold text-zinc-950 text-xs tracking-tight flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
              {content.title}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
              }}
              className="text-zinc-400 hover:text-zinc-600 p-0.5 rounded cursor-pointer"
              aria-label="Zapri razlago"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Meaning / Kaj to pomeni */}
          {meaningText && (
            <div className="mt-2.5 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                Kaj to pomeni?
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-700 font-normal">
                {meaningText}
              </p>
            </div>
          )}

          {/* Importance / Zakaj je to pomembno */}
          {importanceText && (
            <div className="mt-2.5 space-y-1 pt-2 border-t border-zinc-50">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                Zakaj je to pomembno za vas?
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-600">
                {importanceText}
              </p>
            </div>
          )}

          {/* Good Benchmark / Kaj je dober rezultat */}
          {benchmarkText && (
            <div className="mt-2.5 p-2 rounded-xl bg-zinc-50 border border-zinc-200/60 text-[10.5px] text-zinc-600 leading-snug">
              <span className="font-semibold text-zinc-800">Priporočilo: </span>
              {benchmarkText}
            </div>
          )}

          {/* Tooltip triangle arrow pointing at the trigger */}
          <div
            className={`absolute ${caretVerticalClass} ${caretHorizontalClass} w-2.5 h-2.5 bg-white border-zinc-200/90 rotate-45 pointer-events-none`}
          />
        </div>
      )}
    </div>
  );
}
