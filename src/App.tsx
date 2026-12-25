/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useEffect } from 'react';
import { Minus, Plus, Maximize, LayoutGrid } from 'lucide-react';
import { Toolbar } from './components/Toolbar';
import { StoryboardGrid } from './components/StoryboardGrid';
import { ShotListView } from './components/ShotListView';
import { useStore } from './store';

export default function App() {
  const shots = useStore((state) => state.shots);
  const shotList = useStore((state) => state.shotList);
  const zoomLevel = useStore((state) => state.zoomLevel);
  const setZoomLevel = useStore((state) => state.setZoomLevel);
  const currentView = useStore((state) => state.currentView);
  const theme = useStore((state) => state.theme);

  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      root.classList.remove('light', 'dark');
      const resolvedTheme =
        theme === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : theme;
      root.classList.add(resolvedTheme);

      // Keep iOS / Safari status bar theme-color synced with active Light/Dark surface
      const themeHex = resolvedTheme === 'dark' ? '#12141A' : '#F4F6FA';
      const metaTags = document.querySelectorAll('meta[name="theme-color"]');
      metaTags.forEach((tag) => tag.setAttribute('content', themeHex));
    };

    applyTheme();
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      if (theme === 'system') applyTheme();
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, [theme]);

  useEffect(() => {
    const syncStandaloneHeight = () => {
      const root = document.documentElement;
      const isIOSStandalone =
        (window.navigator as { standalone?: boolean }).standalone === true &&
        /iphone|ipod/i.test(window.navigator.userAgent);

      if (!isIOSStandalone) {
        root.style.removeProperty('--standalone-app-height');
        return;
      }

      const header = document.querySelector('header');
      const headerPadTop = header ? parseFloat(getComputedStyle(header).paddingTop) || 0 : 0;
      const safeTop = Math.max(0, headerPadTop - 12);
      const isPortrait = window.matchMedia('(orientation: portrait)').matches;
      const fullScreenHeight = isPortrait
        ? Math.max(window.screen.height, window.screen.width)
        : Math.min(window.screen.height, window.screen.width);

      // In iOS standalone cover mode (safeTop > 0), WebKit sometimes caps 100vh/innerHeight
      // short by safeTop, leaving an empty chin below the footer. Expand to fullScreenHeight.
      if (safeTop > 0 && fullScreenHeight > 0 && window.innerHeight < fullScreenHeight) {
        root.style.setProperty('--standalone-app-height', `${fullScreenHeight}px`);
      } else {
        root.style.removeProperty('--standalone-app-height');
      }
    };

    const resetWindowScroll = () => {
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
      syncStandaloneHeight();
    };

    syncStandaloneHeight();
    const rafId = window.requestAnimationFrame(syncStandaloneHeight);
    window.addEventListener('resize', syncStandaloneHeight);
    window.addEventListener('focusout', resetWindowScroll);
    window.addEventListener('orientationchange', resetWindowScroll);
    window.addEventListener('pageshow', resetWindowScroll);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncStandaloneHeight);
      window.removeEventListener('focusout', resetWindowScroll);
      window.removeEventListener('orientationchange', resetWindowScroll);
      window.removeEventListener('pageshow', resetWindowScroll);
    };
  }, []);

  const { estimatedRuntime, totalWordCount } = useMemo(() => {
    let totalWords = 0;
    shots.forEach((shot) => {
      const text = shot.description.replace(/<[^>]*>?/gm, ' ');
      const words = text.split(/\s+/).filter((w) => w.length > 0);
      totalWords += words.length;
    });
    const totalSeconds = Math.ceil(totalWords / 2);
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return {
      estimatedRuntime: `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`,
      totalWordCount: totalWords,
    };
  }, [shots]);

  const shotListSummary = useMemo(() => {
    const list = shotList?.shots || [];
    const captured = list.filter((s) => s.completed).length;
    const locations = new Set(list.map((s) => s.location.trim()).filter(Boolean)).size;
    return { total: list.length, captured, locations };
  }, [shotList?.shots]);

  return (
    <div className="app-shell font-sans text-text-primary tactile-desk selection:bg-[#F96815]/20 flex flex-col overflow-hidden">
      <Toolbar />

      {currentView === 'shotlist' && <ShotListView />}
      {currentView === 'storyboard' && <StoryboardGrid />}

      <footer className="tactile-bar border-t safe-bottom-footer flex flex-col sm:flex-row sm:items-center justify-between shrink-0 gap-2 sm:gap-0 relative z-20">
        {currentView === 'shotlist' ? (
          <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-[11px] text-[#5B6270] dark:text-[#949CA9]">
            <div>
              Shot List:{' '}
              <span className="font-mono font-semibold tabular-nums text-[#111318] dark:text-[#F3F5F9]">
                {shotListSummary.captured}/{shotListSummary.total}
              </span>
            </div>
            <div>
              Locations:{' '}
              <span className="font-mono font-semibold tabular-nums text-[#111318] dark:text-[#F3F5F9]">
                {shotListSummary.locations}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-[11px] text-[#5B6270] dark:text-[#949CA9]">
            <div>
              Shots:{' '}
              <span className="font-mono font-semibold tabular-nums text-[#111318] dark:text-[#F3F5F9]">
                {shots.filter((s) => s.image).length}
              </span>
            </div>
            <div>
              Est. Runtime:{' '}
              <span className="font-mono font-semibold tabular-nums text-[#111318] dark:text-[#F3F5F9]">
                {estimatedRuntime}
              </span>
            </div>
            <div>
              Words:{' '}
              <span className="font-mono font-semibold tabular-nums text-[#111318] dark:text-[#F3F5F9]">
                {totalWordCount}
              </span>
            </div>
          </div>
        )}

        {currentView !== 'shotlist' && (
          <div className="hidden sm:flex items-center gap-1.5">
            <div className="tactile-well p-0.5 rounded-xl flex items-center gap-0.5">
              <button
                onClick={() => setZoomLevel(90)}
                className="p-1.5 rounded-lg text-[#5B6270] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-[#F3F5F9] hover:bg-white/75 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Overview (90%)"
              >
                <LayoutGrid size={13} />
              </button>
              <button
                onClick={() => setZoomLevel(120)}
                className="p-1.5 rounded-lg text-[#5B6270] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-[#F3F5F9] hover:bg-white/75 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Full Width (120%)"
              >
                <Maximize size={13} />
              </button>
            </div>

            <div className="tactile-well p-0.5 rounded-xl flex items-center gap-0.5">
              <button
                onClick={() => setZoomLevel(Math.max(50, zoomLevel - 10))}
                className="p-1.5 rounded-lg text-[#5B6270] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-[#F3F5F9] hover:bg-white/75 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Zoom Out"
              >
                <Minus size={13} />
              </button>
              <div className="text-[11px] text-[#334155] dark:text-[#CBD2DF] font-mono font-medium tabular-nums w-[42px] text-center select-none">
                {zoomLevel}%
              </div>
              <button
                onClick={() => setZoomLevel(Math.min(200, zoomLevel + 10))}
                className="p-1.5 rounded-lg text-[#5B6270] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-[#F3F5F9] hover:bg-white/75 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Zoom In"
              >
                <Plus size={13} />
              </button>
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}
