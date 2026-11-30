import React, { useState } from 'react';
import { Check, ChevronDown, Palette } from 'lucide-react';
import { DAISY_THEMES, useSiteConfig } from '../context/SiteConfigContext.jsx';

export default function ThemePicker({ compact = false }) {
  const { activeTheme, setActiveTheme } = useSiteConfig();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="btn btn-sm btn-ghost border border-base-300 font-normal gap-1.5 whitespace-nowrap"
        title="Pilih Tema"
      >
        <Palette className="h-3.5 w-3.5 text-primary shrink-0" />
        <span className="capitalize">
          {compact ? 'Tema' : `Tema: ${activeTheme}`}
        </span>
        <ChevronDown className="h-3 w-3 opacity-60 shrink-0" />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[1px] sm:bg-transparent sm:backdrop-blur-none"
            onClick={() => setOpen(false)}
          />
          <div className="fixed inset-x-4 top-20 z-50 mx-auto max-w-xs rounded-2xl border border-base-300 bg-base-100 p-3 text-base-content shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mx-0 sm:mt-2 sm:w-60 sm:p-2 sm:shadow-lg">
            <div className="px-2 py-1 text-xs font-medium opacity-60">
              Tema ({DAISY_THEMES.length})
            </div>
            <div className="grid max-h-72 grid-cols-1 gap-1 overflow-y-auto p-0.5">
              {DAISY_THEMES.map((t) => {
                const selected = activeTheme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-theme={t.id}
                    onClick={() => {
                      setActiveTheme(t.id);
                      setOpen(false);
                    }}
                    className={`overflow-hidden rounded border text-left transition ${
                      selected ? 'border-primary ring-1 ring-primary' : 'border-base-300 hover:border-base-content/30'
                    }`}
                  >
                    <div className="bg-base-100 text-base-content flex w-full cursor-pointer items-center justify-between px-3 py-2 font-sans">
                      <span className="flex items-center gap-2 text-xs font-medium capitalize">
                        {selected && <Check className="h-3.5 w-3.5 text-primary shrink-0" />}
                        <span>{t.label}</span>
                      </span>
                      <span className="flex h-full shrink-0 flex-wrap gap-1">
                        <span className="bg-primary w-2 h-4 rounded-sm" />
                        <span className="bg-secondary w-2 h-4 rounded-sm" />
                        <span className="bg-accent w-2 h-4 rounded-sm" />
                        <span className="bg-neutral w-2 h-4 rounded-sm" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
