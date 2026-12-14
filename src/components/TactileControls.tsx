import React from 'react';
import { createPortal } from 'react-dom';

interface BacklitToggleSwitchProps {
  checked: boolean;
  onChange: () => void;
  label?: string;
  onText?: string;
  offText?: string;
  ariaLabel: string;
}

/**
 * Modern neo-skeuomorphic backlit frosted-glass toggle switch with micro-dimple grip
 * and internal luminous ember glow.
 */
export function BacklitToggleSwitch({
  checked,
  onChange,
  label,
  onText = 'ON',
  offText = 'OFF',
  ariaLabel,
}: BacklitToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onChange}
      className="inline-flex items-center gap-2.5 group cursor-pointer select-none focus:outline-none"
    >
      <span
        className={`relative inline-flex items-center w-[62px] h-[30px] rounded-full p-[3px] transition-all duration-300 ${
          checked
            ? 'bg-[#171A21] dark:bg-[#0B0D11] border border-[#2C3240] shadow-[inset_0_2px_6px_rgba(0,0,0,0.75),0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[inset_0_2px_6px_rgba(0,0,0,0.9),0_1px_0_rgba(255,255,255,0.06)]'
            : 'bg-gradient-to-b from-[#D5DBE5] to-[#E4E8F0] dark:bg-gradient-to-b dark:from-[#0A0C10] dark:to-[#12151C] border border-[#BDC6D4] dark:border-[#242934] shadow-[inset_0_2px_5px_rgba(15,23,42,0.16),0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[inset_0_2px_6px_rgba(0,0,0,0.85),0_1px_0_rgba(255,255,255,0.06)]'
        }`}
      >
        {/* Internal Luminous Ember Glow */}
        <span
          className={`pointer-events-none absolute inset-[2px] rounded-full transition-opacity duration-300 ${
            checked ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            background:
              'radial-gradient(circle at 64% 50%, rgba(255, 128, 40, 0.92) 0%, rgba(244, 92, 18, 0.45) 42%, transparent 72%)',
          }}
        />

        {/* Recessed Track Micro-Label */}
        <span
          className={`relative z-10 font-mono text-[8.5px] font-bold tracking-wider transition-all duration-200 select-none ${
            checked
              ? 'pl-1.5 text-white/90'
              : 'ml-auto pr-1.5 text-[#667080] dark:text-[#667080]'
          }`}
        >
          {checked ? onText : offText}
        </span>

        {/* Frosted Translucent Glass Thumb with Dimple Grip */}
        <span
          className={`absolute top-[3px] left-[3px] w-[30px] h-[22px] rounded-full transition-all duration-300 ease-out flex items-center justify-between px-1.5 backdrop-blur-md ${
            checked
              ? 'translate-x-[24px] bg-gradient-to-r from-[#FF7B29]/90 via-[#FF994D]/80 to-[#F3F5F9]/85 border border-white/55 shadow-[0_2px_8px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.85),0_0_12px_rgba(255,115,32,0.55)]'
              : 'translate-x-0 bg-gradient-to-b from-[#FFFFFF] to-[#E6EAF2] dark:from-[#323846] dark:to-[#1F242E] border border-white/90 dark:border-white/15 shadow-[0_2px_5px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,1)] dark:shadow-[0_2px_6px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.18)]'
          }`}
        >
          {/* Micro-Dimpled Grip Texture */}
          <span className="w-[10px] h-[10px] dimple-grid opacity-80" />
          {/* Concave Finger Detent */}
          <span
            className={`w-[10px] h-[10px] rounded-full ${
              checked
                ? 'bg-gradient-to-br from-black/15 to-white/35'
                : 'bg-gradient-to-br from-black/8 to-white/70 dark:from-black/35 dark:to-white/10'
            }`}
          />
        </span>
      </span>

      {label && (
        <span className="text-xs font-semibold text-[#3C4352] dark:text-[#C5CCD8] group-hover:text-[#111318] dark:group-hover:text-white transition-colors">
          {label}
        </span>
      )}
    </button>
  );
}

/**
 * Minimalist brushed-chrome metallic paper clip detail crowning paper production sheets.
 */
export function ChromePaperClip({ className = '' }: { className?: string }) {
  return (
    <div
      className={`pointer-events-none select-none flex flex-col items-center ${className}`}
      aria-hidden="true"
    >
      {/* Top Loop Ring */}
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center relative z-10"
        style={{
          background:
            'conic-gradient(from 190deg at 50% 50%, #EEF1F6 0deg, #9AA3B2 75deg, #FFFFFF 145deg, #6E7787 235deg, #DDE2EC 305deg, #EEF1F6 360deg)',
          boxShadow:
            '0 4px 10px rgba(15, 23, 42, 0.28), inset 0 1px 1px rgba(255,255,255,0.9)',
        }}
      >
        <div
          className="w-4 h-4 rounded-full"
          style={{
            background: 'radial-gradient(circle at 40% 35%, #555D6B 0%, #1F242D 75%, #0D0F14 100%)',
            boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.65), 0 1px 0 rgba(255,255,255,0.7)',
          }}
        />
      </div>

      {/* Neck Bridge */}
      <div
        className="w-6 h-2.5 -mt-1.5 relative z-10"
        style={{
          background: 'linear-gradient(90deg, #7C8594 0%, #F4F6FA 32%, #AEB6C4 62%, #F8FAFC 82%, #6F7887 100%)',
        }}
      />

      {/* Clamping Bar */}
      <div
        className="w-24 h-4 rounded-[5px] -mt-0.5 relative z-20"
        style={{
          background:
            'linear-gradient(180deg, #FFFFFF 0%, #DDE2EC 26%, #B4BCC9 56%, #E5E9F0 78%, #778091 100%)',
          boxShadow:
            '0 6px 12px -2px rgba(15, 23, 42, 0.34), 0 2px 3px rgba(15, 23, 42, 0.22), inset 0 1px 0 rgba(255,255,255,0.95)',
        }}
      />
    </div>
  );
}

export interface TactileSelectOption<T extends string = string> {
  value: T;
  label: string;
}

interface TactileSelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: TactileSelectOption<T>[];
  ariaLabel: string;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  align?: 'left' | 'right';
  className?: string;
}

/**
 * Custom neo-skeuomorphic dropdown matching tactile-btn geometry, height, and shadows
 * across macOS Safari, Chrome, and mobile browsers.
 */
export function TactileSelect<T extends string = string>({
  value,
  onChange,
  options,
  ariaLabel,
  size = 'md',
  fullWidth = false,
  align = 'right',
  className = '',
}: TactileSelectProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [menuStyle, setMenuStyle] = React.useState<React.CSSProperties>({});
  const containerRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const updatePosition = React.useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const margin = 8;
    const gap = 6;
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUpward = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(240, (openUpward ? spaceAbove : spaceBelow) - gap));

    const minWidth = fullWidth ? rect.width : Math.max(rect.width, 176);
    const style: React.CSSProperties = {
      position: 'fixed',
      zIndex: 260,
      maxHeight,
      minWidth,
      ...(fullWidth ? { width: rect.width, left: rect.left } : {}),
    };

    if (!fullWidth) {
      if (align === 'left') {
        style.left = Math.max(margin, Math.min(rect.left, window.innerWidth - minWidth - margin));
      } else {
        style.right = Math.max(margin, window.innerWidth - rect.right);
      }
    }

    if (openUpward) {
      style.bottom = window.innerHeight - rect.top + gap;
    } else {
      style.top = rect.bottom + gap;
    }

    setMenuStyle(style);
  }, [align, fullWidth]);

  React.useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  React.useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  const selected = options.find((opt) => opt.value === value) || options[0];

  const triggerSizeClass =
    size === 'sm'
      ? 'h-7 px-2.5 rounded-lg text-[11px] gap-1.5'
      : 'h-9 px-3.5 rounded-xl text-xs gap-2.5';

  return (
    <div
      ref={containerRef}
      onKeyDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className={`relative ${fullWidth ? 'block w-full' : 'inline-block'} ${className}`}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={`${triggerSizeClass} ${
          fullWidth ? 'w-full' : 'min-w-[128px]'
        } font-semibold inline-flex items-center justify-between cursor-pointer whitespace-nowrap transition-all ${
          open ? 'tactile-segment-active' : 'tactile-btn'
        }`}
      >
        <span className="truncate">{selected?.label}</span>
        <svg
          width={size === 'sm' ? '11' : '13'}
          height={size === 'sm' ? '11' : '13'}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`text-[#64748B] dark:text-[#949CA9] transition-transform duration-200 shrink-0 ${
            open ? 'rotate-180 text-[#F45E14] dark:text-[#FF7B29]' : ''
          }`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            style={menuStyle}
            onMouseDown={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="tactile-panel rounded-2xl p-1.5 overflow-y-auto custom-scrollbar animate-in fade-in zoom-in-95 duration-150"
          >
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full text-left ${
                    size === 'sm' ? 'px-2.5 py-1.5 text-[11px] rounded-lg' : 'px-3 py-2 text-xs rounded-xl'
                  } font-semibold flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900/[0.06] dark:bg-white/[0.08] text-[#111318] dark:text-[#F3F5F9]'
                      : 'text-[#475569] dark:text-[#949CA9] hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05] hover:text-[#111318] dark:hover:text-[#F3F5F9]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {active && (
                    <svg
                      width={size === 'sm' ? '11' : '13'}
                      height={size === 'sm' ? '11' : '13'}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-[#F45E14] dark:text-[#FF7B29] shrink-0"
                    >
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
