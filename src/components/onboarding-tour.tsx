'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, ArrowRight, ArrowLeft, X, Check, Compass } from 'lucide-react';

export interface TourStep {
  targetSelector: string;
  title: string;
  description: string;
  position?: 'bottom' | 'top' | 'left' | 'right';
}

const DEFAULT_STEPS: TourStep[] = [
  {
    targetSelector: '[data-tour="audit-input"]',
    title: '1. Vnos spletne strani in podjetja',
    description: 'Tukaj vnesete spletni naslov in ime svojega podjetja. Sistem samodejno prepozna vašo dejavnost ter predlaga glavne tekmece v vaši panogi.',
    position: 'bottom',
  },
  {
    targetSelector: '[data-tour="model-engines"]',
    title: '2. Preverjanje v 4 vodilnih AI iskalnikih',
    description: 'Vaša spletna stran se sočasno preveri v sistemih ChatGPT, Perplexity, Google Gemini in Copilot za celovito oceno vaše prisotnosti.',
    position: 'top',
  },
  {
    targetSelector: '[data-tour="user-credit"]',
    title: '3. Vaš paket in analize',
    description: 'Tukaj vidite stanje vašega uporabniškega računa in število preostalih analiz, ki jih imate na voljo za preverjanje.',
    position: 'bottom',
  },
  {
    targetSelector: '[data-tour="company-switcher"]',
    title: '4. Naročniki in vzorčni primeri',
    description: 'Preklapljajte med vnaprej pripravljenimi vzorčnimi profili podjetij ali ustvarite svoj nov delovni prostor za lastno podjetje.',
    position: 'bottom',
  },
  {
    targetSelector: '[data-tour="copilot-button"]',
    title: '5. Osebni AI svetovalec (Copilot)',
    description: 'Vgrajeni digitalni pomočnik, ki vam v preprosti slovenščini razloži rezultate in pripravi konkretne nasvete za več strank.',
    position: 'left',
  },
  {
    targetSelector: '[data-tour="score-hero"]',
    title: '6. Skupna ocena vidnosti (GEO)',
    description: 'Skupna ocena (od 0 do 100) vam na enem mestu pokaže, kako zanesljivo vas AI iskalniki prepoznajo in priporočijo kupcem v primerjavi s tekmeci.',
    position: 'bottom',
  },
];

interface OnboardingTourProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: () => void;
}

export function OnboardingTour({ isOpen, onClose, onComplete }: OnboardingTourProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  const currentStep = DEFAULT_STEPS[currentStepIndex];

  useEffect(() => {
    if (!isOpen) return;

    const updatePosition = () => {
      if (!currentStep) return;
      const el = document.querySelector(currentStep.targetSelector);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTargetRect(el.getBoundingClientRect());
      } else {
        setTargetRect(null);
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    const timer = setTimeout(updatePosition, 300);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      clearTimeout(timer);
    };
  }, [isOpen, currentStepIndex, currentStep]);

  if (!isOpen || !currentStep) return null;

  const handleNext = () => {
    if (currentStepIndex < DEFAULT_STEPS.length - 1) {
      setCurrentStepIndex((prev) => prev + 1);
    } else {
      handleFinish();
    }
  };

  const handlePrev = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex((prev) => prev - 1);
    }
  };

  const handleFinish = () => {
    onClose();
    if (onComplete) onComplete();
  };

  return (
    <div className="fixed inset-0 z-50 pointer-events-none transition-all duration-300">
      {/* Darkened backdrop with spotlight ring */}
      <div className="absolute inset-0 bg-black/50 pointer-events-auto transition-opacity" />

      {/* Target Highlight Ring */}
      {targetRect && (
        <div
          className="absolute border-2 border-rose-500 rounded-xl pointer-events-none transition-all duration-300 shadow-[0_0_25px_rgba(244,63,94,0.4)] animate-pulse"
          style={{
            top: targetRect.top - 6,
            left: targetRect.left - 6,
            width: targetRect.width + 12,
            height: targetRect.height + 12,
          }}
        />
      )}

      {/* Tour Dialog Popover */}
      <div
        className="absolute z-50 pointer-events-auto bg-white  border border-zinc-200  shadow-2xl rounded-2xl p-5 max-w-sm w-full text-zinc-900  transition-all duration-300"
        style={{
          top: targetRect
            ? Math.min(
                window.innerHeight - 280,
                Math.max(20, targetRect.bottom + 16 > window.innerHeight - 250 ? targetRect.top - 240 : targetRect.bottom + 16)
              )
            : '50%',
          left: targetRect
            ? Math.min(window.innerWidth - 360, Math.max(20, targetRect.left))
            : '50%',
          transform: targetRect ? 'none' : 'translate(-50%, -50%)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2 text-xs font-semibold text-rose-500">
            <Compass className="w-4 h-4" />
            <span>Hitri vodič po platformi</span>
          </div>
          <button
            onClick={handleFinish}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-600  transition-colors cursor-pointer"
            title="Preskoči vodiča"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="text-[11px] font-mono text-zinc-400 mb-1">
          Korak {currentStepIndex + 1} od {DEFAULT_STEPS.length}
        </div>

        {/* Title & Description */}
        <h3 className="text-sm font-bold tracking-tight text-zinc-950  mb-1.5">
          {currentStep.title}
        </h3>
        <p className="text-xs text-zinc-600  leading-relaxed mb-4">
          {currentStep.description}
        </p>

        {/* Controls */}
        <div className="flex items-center justify-between pt-3 border-t border-zinc-100 ">
          <button
            onClick={handleFinish}
            className="text-[11px] text-zinc-400 hover:text-zinc-600  transition-colors cursor-pointer"
          >
            Preskoči vodiča
          </button>

          <div className="flex items-center space-x-2">
            {currentStepIndex > 0 && (
              <button
                onClick={handlePrev}
                className="px-2.5 py-1.5 rounded-lg border border-zinc-200  text-xs font-medium hover:bg-zinc-100  transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              onClick={handleNext}
              className="px-3 py-1.5 bg-zinc-950 hover:bg-zinc-800   text-white  text-xs font-semibold rounded-lg shadow-xs transition-colors flex items-center space-x-1.5 cursor-pointer"
            >
              <span>{currentStepIndex === DEFAULT_STEPS.length - 1 ? 'Začni!' : 'Naslednji'}</span>
              {currentStepIndex === DEFAULT_STEPS.length - 1 ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <ArrowRight className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
