'use client';

import React from 'react';
import { KeyRound } from 'lucide-react';

export interface SidebarFooterProps {
  collapsed: boolean;
  onOpenHistory?: () => void;
  onOpenSettings?: () => void;
  onOpenGa4Modal?: () => void;
  onOpenAdminUsers?: () => void;
  onLogout?: () => void;
  currentUser?: {
    name: string;
    role: 'admin' | 'member';
    inviteCode?: string;
    currentSpendUsd: number;
    spendLimitUsd: number;
    remainingUsd: number;
  } | null;
  auditCount?: number;
  hasApiKeys?: boolean;
}

/**
 * Minimal local-mode sidebar footer — zero accounts, credits, or logout buttons.
 */
export function SidebarFooter({ collapsed, hasApiKeys }: SidebarFooterProps) {
  return (
    <div className="flex flex-col gap-1">
      <div
        title={hasApiKeys ? 'Local BYOK workspace (API keys configured)' : 'Local BYOK workspace (add API keys in Settings)'}
        className="flex items-center px-2.5 py-1.5 text-[11px] font-medium rounded-[var(--clay-radius-sm)] border border-[rgba(16,24,40,0.07)] bg-zinc-50/80 overflow-hidden text-zinc-600"
      >
        <span className="shrink-0 w-6 flex items-center justify-center">
          <KeyRound className={`h-3.5 w-3.5 shrink-0 ${hasApiKeys ? 'text-emerald-600' : 'text-zinc-500'}`} />
        </span>
        <span
          className={`flex-1 truncate text-left ml-2 font-mono text-[11px] font-semibold text-zinc-800 transition-opacity duration-150 ${
            collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          {hasApiKeys ? 'Local · BYOK' : 'Local · No keys'}
        </span>
      </div>
    </div>
  );
}
