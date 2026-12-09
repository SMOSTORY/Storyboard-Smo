import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useStore, isStoryboardUntouched } from '../store';
import { Undo2, Redo2, Trash2, Download, Upload, FileDown, Moon, Sun, AlertTriangle, Settings, Settings2, X, Type, Play, Menu, File, Plus, Info, LayoutTemplate, BookOpen, ArrowLeft, ChevronRight, Keyboard, FileJson, CheckCircle2, RefreshCw, ExternalLink, FileText, Copy, Check } from 'lucide-react';
import { format } from 'date-fns';
import { exportPdf, exportBookPdf } from '../lib/export';
import { forceLatestUpdate } from '../lib/pwa';
import { parseScriptToStoryboardState, GEMINI_SCRIPT_PROMPT } from '../lib/scriptImport';
import { PreviewMode } from './PreviewMode';
import { PreviewBookMode } from './PreviewBookMode';
import { motion, AnimatePresence } from 'motion/react';

export function Toolbar() {
  const { undo, redo, past, future, clearState, importState, projectName, projectVersion } = useStore();
  const state = useStore();

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportProgress, setExportProgress] = useState<{current: number, total: number} | null>(null);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isScriptImportModalOpen, setIsScriptImportModalOpen] = useState(false);
  const [scriptImportTab, setScriptImportTab] = useState<'file' | 'paste'>('file');
  const [scriptPasteText, setScriptPasteText] = useState('');
  const [scriptImportError, setScriptImportError] = useState<string | null>(null);
  const [isScriptDropActive, setIsScriptDropActive] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [isImportDropActive, setIsImportDropActive] = useState(false);
  const [isGlobalDragActive, setIsGlobalDragActive] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isPreviewBookOpen, setIsPreviewBookOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [sidebarView, setSidebarView] = useState<'main' | 'settings' | 'storyboard-settings' | 'book-settings' | 'app-info'>('main');
  const [isFileMenuOpen, setIsFileMenuOpen] = useState(false);
  const [previewStartIndex, setPreviewStartIndex] = useState(0);
  const [isShortcutModalOpen, setIsShortcutModalOpen] = useState(false);
  const [showOnboardingTooltip, setShowOnboardingTooltip] = useState(() => {
    return localStorage.getItem('smostory_onboarding_dismissed') !== 'true';
  });

  const dismissOnboarding = () => {
    localStorage.setItem('smostory_onboarding_dismissed', 'true');
    setShowOnboardingTooltip(false);
  };
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scriptFileInputRef = useRef<HTMLInputElement>(null);
  const fileMenuRef = useRef<HTMLDivElement>(null);
  const dragCounterRef = useRef(0);
  const toastTimeoutRef = useRef<number | null>(null);
  const isExportingRef = useRef(false);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    if (toastTimeoutRef.current) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    setToastMessage({ text, type });
    toastTimeoutRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  }, []);

  const handleForceLatestUpdate = useCallback(async () => {
    if (isUpdatingApp) return;
    setIsUpdatingApp(true);
    const result = await forceLatestUpdate();
    if (!result.ok) {
      setIsUpdatingApp(false);
      showToast(result.error || 'Could not update right now.', 'error');
    }
  }, [isUpdatingApp, showToast]);

  const handlePreviewClick = useCallback(() => {
    const pages = document.querySelectorAll('.board-page');
    let visiblePageIndex = 0;
    
    for (let i = 0; i < pages.length; i++) {
      const rect = pages[i].getBoundingClientRect();
      // If the top of the page is within the top half of the screen, or it spans across the middle
      if ((rect.top >= -rect.height / 2 && rect.top < window.innerHeight / 2) || 
          (rect.top < 0 && rect.bottom > window.innerHeight / 2)) {
        visiblePageIndex = i;
        break;
      }
    }
    
    const currentShots = useStore.getState().shots;
    setPreviewStartIndex(Math.min(visiblePageIndex * 8, currentShots.length - 1));
    setIsPreviewOpen(true);
  }, []);

  const handleExportJson = useCallback(() => {
    const current = useStore.getState();
    const data = {
      projectName: current.projectName,
      projectVersion: current.projectVersion,
      headerCenter: current.headerCenter,
      headerRight: current.headerRight,
      footerLeft: current.footerLeft,
      footerCenter: current.footerCenter,
      globalFontFamily: current.globalFontFamily,
      globalTextColor: current.globalTextColor,
      globalFontSize: current.globalFontSize,
      bookSettings: current.bookSettings,
      bookLayouts: current.bookLayouts,
      shots: current.shots,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = (current.projectName || 'Project_Name').trim().replace(/\s+/g, '_');
    a.download = `${safeName}_${format(new Date(), 'yyyy-MM-dd_HHmm')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleExportBookPdf = useCallback(async () => {
    if (isExportingRef.current) return;
    isExportingRef.current = true;
    setExportProgress({ current: 0, total: 0 });
    try {
      await exportBookPdf(useStore.getState().projectName, (current, total) => {
        setExportProgress({ current, total });
      });
    } finally {
      setExportProgress(null);
      isExportingRef.current = false;
    }
  }, []);

  const importRawText = useCallback(
    (rawText: string, source: 'global' | 'import-modal' | 'script-modal') => {
      try {
        const nextState = parseScriptToStoryboardState(rawText, useStore.getState());
        importState(nextState);
        setImportError(null);
        setScriptImportError(null);
        setIsImportModalOpen(false);
        setIsScriptImportModalOpen(false);
        setScriptPasteText('');
        showToast(
          `Loaded "${nextState.projectName || 'Storyboard'}" (${nextState.shots.length} shots)`,
          'success'
        );
      } catch (err) {
        console.error('Failed to import storyboard/script', err);
        const msg = err instanceof Error ? err.message : 'Invalid file format.';
        if (source === 'script-modal') {
          setScriptImportError(msg);
        } else if (source === 'import-modal') {
          setImportError(msg);
        } else {
          showToast(msg, 'error');
        }
      }
    },
    [importState, showToast]
  );

  const processImportFile = useCallback(
    (file: File, source: 'global' | 'import-modal' | 'script-modal' = 'global') => {
      const lowerName = file.name.toLowerCase();
      const isSupportedFile =
        lowerName.endsWith('.json') ||
        lowerName.endsWith('.csv') ||
        file.type === 'application/json' ||
        file.type === 'text/json' ||
        file.type === 'text/csv' ||
        file.type === 'application/csv' ||
        file.type === 'application/vnd.ms-excel';

      if (!isSupportedFile) {
        const errorMsg = file.type.startsWith('image/')
          ? 'Please drop a .json or .csv file (drop images directly onto a shot card).'
          : 'Invalid file type. Please choose a .json or .csv file.';
        if (source === 'script-modal') {
          setScriptImportError(errorMsg);
        } else if (source === 'import-modal') {
          setImportError(errorMsg);
        } else {
          showToast(errorMsg, 'error');
        }
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const content = (event.target?.result as string) || '';
        importRawText(content, source);
      };
      reader.readAsText(file);
    },
    [importRawText, showToast]
  );

  const handleCopyGeminiPrompt = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(GEMINI_SCRIPT_PROMPT);
      setPromptCopied(true);
      window.setTimeout(() => setPromptCopied(false), 2000);
    } catch {
      showToast('Could not copy automatically — open "Preview prompt" to copy manually.', 'error');
    }
  }, [showToast]);

  const handleNewProjectClick = () => {
    setIsFileMenuOpen(false);
    const current = useStore.getState();
    if (isStoryboardUntouched(current)) {
      clearState();
      return;
    }
    setIsClearModalOpen(true);
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (fileMenuRef.current && !fileMenuRef.current.contains(event.target as Node)) {
        setIsFileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
      const current = useStore.getState();

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleExportJson();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        if (isExportingRef.current) return;
        setIsFileMenuOpen(false);
        setIsMobileMenuOpen(false);
        if (current.currentView === 'book') {
          handleExportBookPdf();
        } else {
          setIsExportModalOpen(true);
        }
        return;
      }

      if (e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'v' && !isInput) {
        e.preventDefault();
        current.setCurrentView(current.currentView === 'storyboard' ? 'book' : 'storyboard');
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (current.currentView === 'storyboard') {
          handlePreviewClick();
        } else {
          setIsPreviewBookOpen(true);
        }
      }

      if (!isInput && e.key === '?') {
        e.preventDefault();
        setIsShortcutModalOpen(true);
      }

      if (e.key === 'Escape') {
        setIsShortcutModalOpen(false);
        setIsExportModalOpen(false);
        setIsClearModalOpen(false);
        setIsImportModalOpen(false);
        setIsScriptImportModalOpen(false);
        setIsPreviewOpen(false);
        setIsPreviewBookOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [handleExportJson, handleExportBookPdf, handlePreviewClick]);

  useEffect(() => {
    const isNonImageFileDrag = (dt: DataTransfer | null): boolean => {
      if (!dt || !dt.types?.includes('Files')) return false;
      const items = Array.from(dt.items || []);
      if (items.length > 0 && items.every(item => item.kind === 'file' && item.type.startsWith('image/'))) {
        return false;
      }
      return true;
    };

    const handleDragEnter = (e: DragEvent) => {
      if (!isNonImageFileDrag(e.dataTransfer)) return;
      e.preventDefault();
      dragCounterRef.current += 1;
      if (!isImportModalOpen && !isScriptImportModalOpen) {
        setIsGlobalDragActive(true);
      }
    };

    const handleDragOver = (e: DragEvent) => {
      if (!isNonImageFileDrag(e.dataTransfer)) return;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    const handleDragLeave = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes('Files')) return;
      dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
      if (dragCounterRef.current === 0) {
        setIsGlobalDragActive(false);
      }
    };

    const handleDrop = (e: DragEvent) => {
      dragCounterRef.current = 0;
      setIsGlobalDragActive(false);
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      if (file.type.startsWith('image/')) return;
      e.preventDefault();
      processImportFile(file, 'global');
    };

    const resetDrag = () => {
      dragCounterRef.current = 0;
      setIsGlobalDragActive(false);
    };

    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);
    window.addEventListener('dragend', resetDrag);
    window.addEventListener('blur', resetDrag);

    return () => {
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
      window.removeEventListener('dragend', resetDrag);
      window.removeEventListener('blur', resetDrag);
      if (toastTimeoutRef.current) {
        window.clearTimeout(toastTimeoutRef.current);
      }
    };
  }, [isImportModalOpen, isScriptImportModalOpen, processImportFile]);

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processImportFile(file, isImportModalOpen ? 'import-modal' : 'global');
    e.target.value = '';
  };

  const handleScriptFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processImportFile(file, 'script-modal');
    e.target.value = '';
  };

  const handleExportPdf = async (lightMode: boolean) => {
    if (isExportingRef.current) return;
    isExportingRef.current = true;
    setIsExportModalOpen(false);
    setExportProgress({ current: 0, total: 0 });
    try {
      await exportPdf(useStore.getState().projectName, lightMode, (current, total) => {
        setExportProgress({ current, total });
      });
    } finally {
      setExportProgress(null);
      isExportingRef.current = false;
    }
  };

  return (
    <>
      <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-bg-sidebar relative z-[90] shrink-0">
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="relative" ref={fileMenuRef}>
            <button 
              onClick={() => setIsFileMenuOpen(!isFileMenuOpen)}
              className={`flex items-center gap-2 text-sm font-medium px-3 py-1.5 rounded-md transition-colors shadow-xs border ${isFileMenuOpen ? 'bg-slate-200 text-slate-950 border-slate-300 dark:bg-[#222] dark:text-white dark:border-[#444]' : 'bg-slate-100 text-slate-800 hover:bg-slate-200/80 hover:text-slate-950 border-slate-200 dark:bg-[#181818] dark:text-[#E0E0E0] dark:hover:bg-[#222] dark:hover:text-white dark:border-[#333]'}`}
            >
              <File size={16} />
              <span>File</span>
            </button>
            {isFileMenuOpen && (
              <div className="absolute top-full left-0 mt-2 w-72 bg-white dark:bg-[#181818] border border-slate-200 dark:border-[#333] rounded-md shadow-xl dark:shadow-2xl py-2 z-[110]">
                <button
                  onClick={handleNewProjectClick}
                  className="w-full text-left px-4 py-3 sm:py-2 text-sm text-slate-700 dark:text-[#E0E0E0] hover:bg-slate-100 dark:hover:bg-[#222] hover:text-slate-950 dark:hover:text-white flex items-center gap-3"
                >
                  <Plus size={18} className="text-slate-500 dark:text-[#AAA]" />
                  <span>New</span>
                </button>
                <button
                  onClick={() => {
                    setIsFileMenuOpen(false);
                    setImportError(null);
                    setIsImportModalOpen(true);
                  }}
                  className="w-full text-left px-4 py-3 sm:py-2 text-sm text-slate-700 dark:text-[#E0E0E0] hover:bg-slate-100 dark:hover:bg-[#222] hover:text-slate-950 dark:hover:text-white flex justify-between items-center"
                >
                  <div className="flex items-center gap-3">
                    <Upload size={18} className="text-slate-500 dark:text-[#AAA]" />
                    <span>Import</span>
                  </div>
                  <span className="text-slate-400 dark:text-[#666] text-[11px]">Drop .json</span>
                </button>
                <button
                  onClick={() => {
                    setIsFileMenuOpen(false);
                    setScriptImportError(null);
                    setIsScriptImportModalOpen(true);
                  }}
                  className="w-full text-left px-4 py-3 sm:py-2 text-sm text-slate-700 dark:text-[#E0E0E0] hover:bg-slate-100 dark:hover:bg-[#222] hover:text-slate-950 dark:hover:text-white flex justify-between items-center"
                >
                  <div className="flex items-center gap-3">
                    <FileText size={18} className="text-slate-500 dark:text-[#AAA]" />
                    <span>Script Import</span>
                  </div>
                  <span className="text-slate-400 dark:text-[#666] text-[11px]">JSON / CSV</span>
                </button>
                <button
                  onClick={() => {
                    setIsFileMenuOpen(false);
                    handleExportJson();
                  }}
                  className="w-full text-left px-4 py-3 sm:py-2 text-sm text-slate-700 dark:text-[#E0E0E0] hover:bg-slate-100 dark:hover:bg-[#222] hover:text-slate-950 dark:hover:text-white flex justify-between items-center"
                >
                  <div className="flex items-center gap-3">
                    <Download size={18} className="text-slate-500 dark:text-[#AAA]" />
                    <span>Save & Download</span>
                  </div>
                  <span className="text-slate-400 dark:text-[#666] text-xs">⌘S</span>
                </button>
                <div className="h-[1px] bg-slate-200 dark:bg-[#333] my-2 mx-2" />
                <button
                  onClick={() => {
                    setIsFileMenuOpen(false);
                    setIsExportModalOpen(true);
                  }}
                  className="w-full text-left px-4 py-3 sm:py-2 text-sm text-slate-700 dark:text-[#E0E0E0] hover:bg-slate-100 dark:hover:bg-[#222] hover:text-slate-950 dark:hover:text-white flex justify-between items-center"
                >
                  <div className="flex items-center gap-3">
                    <FileDown size={18} className="text-slate-500 dark:text-[#AAA]" />
                    <span>Export Storyboard as PDF</span>
                  </div>
                  {state.currentView === 'storyboard' && (
                    <span className="text-slate-400 dark:text-[#666] text-xs">⌘E</span>
                  )}
                </button>
                <button
                  onClick={() => {
                    setIsFileMenuOpen(false);
                    handleExportBookPdf();
                  }}
                  className="w-full text-left px-4 py-3 sm:py-2 text-sm text-slate-700 dark:text-[#E0E0E0] hover:bg-slate-100 dark:hover:bg-[#222] hover:text-slate-950 dark:hover:text-white flex justify-between items-center"
                >
                  <div className="flex items-center gap-3">
                    <FileDown size={18} className="text-slate-500 dark:text-[#AAA]" />
                    <span>Export Book as PDF</span>
                  </div>
                  {state.currentView === 'book' && (
                    <span className="text-slate-400 dark:text-[#666] text-xs">⌘E</span>
                  )}
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center space-x-2">
            {state.currentView === 'storyboard' && (
              <button
                onClick={handlePreviewClick}
                className="flex items-center gap-2 text-sm font-medium px-3 py-1.5 rounded-md transition-colors shadow-xs border bg-slate-100 text-slate-800 hover:bg-slate-200/80 hover:text-slate-950 border-slate-200 dark:bg-[#181818] dark:text-[#E0E0E0] dark:hover:bg-[#222] dark:hover:text-white dark:border-[#333]"
                title="Preview"
              >
                <Play size={16} />
                <span>Preview</span>
              </button>
            )}
            {state.currentView === 'book' && (
              <button
                onClick={() => {
                  setIsPreviewBookOpen(true);
                }}
                className="flex items-center gap-2 text-sm font-medium px-3 py-1.5 rounded-md transition-colors shadow-xs border bg-slate-100 text-slate-800 hover:bg-slate-200/80 hover:text-slate-950 border-slate-200 dark:bg-[#181818] dark:text-[#E0E0E0] dark:hover:bg-[#222] dark:hover:text-white dark:border-[#333]"
                title="Preview"
              >
                <BookOpen size={16} />
                <span>Preview</span>
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex bg-slate-100 dark:bg-[#222] border border-slate-200/80 dark:border-transparent rounded p-1 space-x-1 text-slate-700 dark:text-[#DDD]">
            <button
              onClick={undo}
              disabled={past.length === 0}
              className="p-1.5 text-xs hover:bg-white dark:hover:bg-[#333] hover:text-slate-950 dark:hover:text-white rounded disabled:opacity-35 dark:disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
              title="Undo"
            >
              <Undo2 size={16} />
            </button>
            <button
              onClick={redo}
              disabled={future.length === 0}
              className="p-1.5 text-xs hover:bg-white dark:hover:bg-[#333] hover:text-slate-950 dark:hover:text-white rounded disabled:opacity-35 dark:disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
              title="Redo"
            >
              <Redo2 size={16} />
            </button>
          </div>

          {/* Mobile Menu Toggle (now always visible) */}
          <div className="relative">
            <button 
              onClick={() => {
                setSidebarView('main');
                setIsMobileMenuOpen(true);
              }}
              className="p-2 text-slate-700 dark:text-[#E0E0E0] hover:bg-slate-100 dark:hover:bg-[#222] hover:text-slate-950 dark:hover:text-white rounded transition-colors"
            >
              <Menu size={20} />
            </button>
            {showOnboardingTooltip && (
              <div className="absolute top-[calc(100%+14px)] right-0 w-[280px] bg-tooltip-bg rounded-lg shadow-2xl ring-1 ring-black/10 dark:ring-0 p-5 z-[95] animate-in fade-in zoom-in-95 duration-200">
                <div className="absolute -top-[7px] right-[10px] w-3.5 h-3.5 bg-tooltip-bg rotate-45 border-l border-t border-black/10 dark:border-transparent"></div>
                <h3 className="text-tooltip-text font-bold mb-3 relative z-10 text-[15px]">Switch views here</h3>
                <p className="text-tooltip-text/80 text-[13px] leading-relaxed mb-5 relative z-10 font-medium">
                  Switch the Layouts, adjust text styles in settings, or check out the shortcuts
                </p>
                <button
                  onClick={dismissOnboarding}
                  className="w-full py-2.5 bg-black/10 hover:bg-black/20 text-tooltip-text font-bold text-[13px] rounded transition-colors relative z-10"
                >
                  Ok, thanks
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <input 
        ref={fileInputRef}
        type="file" 
        accept=".json,.csv,application/json,text/csv" 
        className="hidden" 
        onChange={handleImportJson} 
      />
      <input
        ref={scriptFileInputRef}
        type="file"
        accept=".json,.csv,application/json,text/csv"
        className="hidden"
        onChange={handleScriptFileChange}
      />

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[100] flex justify-end bg-black/15 dark:bg-black/40"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <motion.div 
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="w-[280px] bg-bg-sidebar h-full shadow-[-10px_0_30px_rgba(15,23,42,0.12)] dark:shadow-[-10px_0_30px_rgba(0,0,0,0.5)] border-l border-border text-text-secondary flex flex-col pt-6"
              onClick={(e) => e.stopPropagation()}
              style={{ fontFamily: "'Pliant', sans-serif" }}
            >
              {sidebarView === 'main' && (
                <>
                  <div className="px-6 pb-3 pt-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-white p-0.5 shadow-sm ring-1 ring-slate-200/90 dark:ring-white/15 shrink-0 overflow-hidden">
                        <img src="/pwa-192x192.png" alt="Storyboarder" className="w-full h-full object-contain rounded-md" />
                      </div>
                      <div className="flex flex-col leading-none">
                        <span className="text-[9px] font-bold tracking-[0.2em] uppercase text-slate-400 dark:text-[#777]">SMOSTORY</span>
                        <span className="text-[14px] font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">Storyboarder</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col py-2">
                    <button
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        state.setCurrentView('storyboard');
                      }}
                      className={`flex items-center gap-4 px-6 py-4 hover:bg-slate-100 dark:hover:bg-[#1A1D24] hover:text-slate-950 dark:hover:text-white text-[15px] transition-colors w-full text-left ${state.currentView === 'storyboard' ? 'text-slate-950 bg-slate-100 font-semibold dark:font-normal dark:text-white dark:bg-[#1A1D24]' : ''}`}
                    >
                      <LayoutTemplate size={20} className="stroke-[1.5]" />
                      <span>Storyboard</span>
                    </button>
                    <button
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        state.setCurrentView('book');
                      }}
                      className={`flex items-center gap-4 px-6 py-4 hover:bg-slate-100 dark:hover:bg-[#1A1D24] hover:text-slate-950 dark:hover:text-white text-[15px] transition-colors w-full text-left ${state.currentView === 'book' ? 'text-slate-950 bg-slate-100 font-semibold dark:font-normal dark:text-white dark:bg-[#1A1D24]' : ''}`}
                    >
                      <BookOpen size={20} className="stroke-[1.5]" />
                      <span>Book edit</span>
                    </button>
                    <button
                      onClick={() => setSidebarView('settings')}
                      className="flex items-center gap-4 px-6 py-4 hover:bg-slate-100 dark:hover:bg-[#1A1D24] hover:text-slate-950 dark:hover:text-white text-[15px] transition-colors w-full text-left"
                    >
                      <Settings size={20} className="stroke-[1.5]" />
                      <span>Settings</span>
                    </button>
                    <button
                      onClick={() => setSidebarView('app-info')}
                      className="flex items-center gap-4 px-6 py-4 hover:bg-slate-100 dark:hover:bg-[#1A1D24] hover:text-slate-950 dark:hover:text-white text-[15px] transition-colors w-full text-left"
                    >
                      <Info size={20} className="stroke-[1.5]" />
                      <span>App Info</span>
                    </button>
                  </div>
                  <div className="mt-auto flex flex-col py-2 border-t border-slate-200 dark:border-[#1F2228]">
                    <div className="px-6 py-4 border-b border-slate-200 dark:border-[#1F2228]">
                      <span className="text-[11px] font-semibold tracking-wider uppercase mb-3 block text-slate-400 dark:text-[#666]">Theme</span>
                      <div className="flex bg-slate-100 dark:bg-[#1A1D24] border border-slate-200/70 dark:border-transparent p-1 rounded-md">
                        <button
                          onClick={() => state.setTheme('light')}
                          className={`flex-1 flex justify-center items-center py-1.5 rounded text-[13px] font-medium transition-colors ${state.theme === 'light' ? 'bg-white text-slate-950 shadow-sm dark:bg-[#333] dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:text-[#888] dark:hover:text-[#CCC]'}`}
                        >
                          <Sun size={14} className="mr-1.5 inline-block" /> Light
                        </button>
                        <button
                          onClick={() => state.setTheme('dark')}
                          className={`flex-1 flex justify-center items-center py-1.5 rounded text-[13px] font-medium transition-colors ${state.theme === 'dark' ? 'bg-white text-slate-950 shadow-sm dark:bg-[#333] dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:text-[#888] dark:hover:text-[#CCC]'}`}
                        >
                          <Moon size={14} className="mr-1.5 inline-block" /> Dark
                        </button>
                        <button
                          onClick={() => state.setTheme('system')}
                          className={`flex-1 flex justify-center items-center py-1.5 rounded text-[13px] font-medium transition-colors ${state.theme === 'system' ? 'bg-white text-slate-950 shadow-sm dark:bg-[#333] dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:text-[#888] dark:hover:text-[#CCC]'}`}
                        >
                          Auto
                        </button>
                      </div>
                    </div>
                    <button
                      onClick={() => setIsShortcutModalOpen(true)}
                      className="flex items-center gap-3 px-6 py-3.5 hover:bg-slate-100 dark:hover:bg-[#1A1D24] hover:text-slate-950 dark:hover:text-white transition-colors w-full text-left"
                    >
                      <Keyboard size={18} className="stroke-[1.5]" />
                      <span className="text-[11px] font-semibold tracking-wider uppercase">Keyboard Shortcuts</span>
                    </button>
                    <button
                      onClick={handleForceLatestUpdate}
                      disabled={isUpdatingApp}
                      className="flex items-center gap-3 px-6 py-3.5 hover:bg-slate-100 dark:hover:bg-[#1A1D24] hover:text-slate-950 dark:hover:text-white transition-colors w-full text-left disabled:opacity-60"
                      title="Clear cached app files and load the latest deployed version"
                    >
                      <RefreshCw size={18} className={`stroke-[1.5] ${isUpdatingApp ? 'animate-spin text-blue-600 dark:text-blue-400' : ''}`} />
                      <span className="text-[11px] font-semibold tracking-wider uppercase">
                        {isUpdatingApp ? 'Installing Update...' : 'Force Latest Update'}
                      </span>
                    </button>
                  </div>
                </>
              )}

              {sidebarView === 'settings' && (
                <>
                  <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-200 dark:border-[#1F2228]">
                    <button onClick={() => setSidebarView('main')} className="p-1 hover:bg-slate-100 dark:hover:bg-[#1A1D24] rounded-md transition-colors text-slate-700 dark:text-white">
                      <ArrowLeft size={20} />
                    </button>
                    <h2 className="text-[17px] font-semibold text-slate-900 dark:text-white tracking-wide">Settings</h2>
                  </div>
                  <div className="flex flex-col py-2">
                    <button
                      onClick={() => setSidebarView('storyboard-settings')}
                      className="flex items-center justify-between px-6 py-4 hover:bg-slate-100 dark:hover:bg-[#1A1D24] hover:text-slate-950 dark:hover:text-white text-[15px] transition-colors w-full text-left"
                    >
                      <div className="flex items-center gap-4">
                        <LayoutTemplate size={20} className="stroke-[1.5]" />
                        <span>Storyboard Settings</span>
                      </div>
                      <ChevronRight size={20} className="text-slate-400 dark:text-[#666]" />
                    </button>
                    <button
                      onClick={() => setSidebarView('book-settings')}
                      className="flex items-center justify-between px-6 py-4 hover:bg-slate-100 dark:hover:bg-[#1A1D24] hover:text-slate-950 dark:hover:text-white text-[15px] transition-colors w-full text-left"
                    >
                      <div className="flex items-center gap-4">
                        <BookOpen size={20} className="stroke-[1.5]" />
                        <span>Book Settings</span>
                      </div>
                      <ChevronRight size={20} className="text-slate-400 dark:text-[#666]" />
                    </button>
                  </div>
                </>
              )}

              {sidebarView === 'app-info' && (
                <>
                  <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-200 dark:border-[#1F2228]">
                    <button onClick={() => setSidebarView('main')} className="p-1 hover:bg-slate-100 dark:hover:bg-[#1A1D24] rounded-md transition-colors text-slate-700 dark:text-white">
                      <ArrowLeft size={20} />
                    </button>
                    <h2 className="text-[17px] font-semibold text-slate-900 dark:text-white tracking-wide">App Info</h2>
                  </div>
                  <div className="p-6 flex flex-col gap-5 overflow-y-auto">
                    <div className="rounded-xl bg-slate-50/90 dark:bg-[#14161B] border border-slate-200/90 dark:border-[#232730] p-5 flex flex-col items-center text-center shadow-xs">
                      <div className="w-16 h-16 rounded-2xl bg-white p-1.5 shadow-[0_8px_24px_rgba(15,23,42,0.10)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.55)] ring-1 ring-slate-200/90 dark:ring-white/15 mb-3.5 overflow-hidden">
                        <img
                          src="/pwa-192x192.png"
                          alt="SMOSTORY Storyboarder"
                          className="w-full h-full object-contain rounded-xl"
                        />
                      </div>
                      <span className="text-[10px] font-bold tracking-[0.26em] uppercase text-slate-400 dark:text-[#777]">
                        SMOSTORY
                      </span>
                      <h3 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white mt-0.5">
                        Storyboarder
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-[#888] mt-1">
                        Visual Storyboard &amp; Book Studio
                      </p>
                    </div>

                    <div className="flex flex-col divide-y divide-slate-200 dark:divide-[#1F2228] border-y border-slate-200 dark:border-[#1F2228]">
                      <div className="py-3.5 flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-[#666] uppercase tracking-wider">Version</span>
                        <span className="text-xs font-mono tabular-nums bg-slate-100 dark:bg-[#222] border border-slate-200 dark:border-[#333] text-slate-800 dark:text-[#CCC] px-2.5 py-0.5 rounded-md font-medium">{projectVersion}</span>
                      </div>
                      <div className="py-3.5 flex items-center justify-between gap-3">
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-[#666] uppercase tracking-wider shrink-0">GitHub</span>
                        <a 
                          href="https://github.com/SMOSTORY/Storyboard-Smo" 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors inline-flex items-center gap-1 truncate"
                        >
                          <span className="truncate">SMOSTORY/Storyboard-Smo</span>
                          <ExternalLink size={12} className="shrink-0" />
                        </a>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      <button
                        onClick={handleForceLatestUpdate}
                        disabled={isUpdatingApp}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-xs font-semibold tracking-wide transition-colors disabled:opacity-60 shadow-xs"
                      >
                        <RefreshCw size={14} className={isUpdatingApp ? 'animate-spin' : ''} />
                        <span>{isUpdatingApp ? 'Installing Latest Update...' : 'Force Latest Update'}</span>
                      </button>
                      <p className="text-[11px] text-slate-500 dark:text-[#777] leading-relaxed">
                        Fetches and installs the newest version immediately—even in installed Mac or iOS web apps. Your saved storyboards stay untouched.
                      </p>
                    </div>
                  </div>
                </>
              )}

              {sidebarView === 'storyboard-settings' && (
                <div className="flex flex-col h-full">
                  <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-200 dark:border-[#1F2228] shrink-0">
                    <button onClick={() => setSidebarView('settings')} className="p-1 hover:bg-slate-100 dark:hover:bg-[#1A1D24] rounded-md transition-colors text-slate-700 dark:text-white">
                      <ArrowLeft size={20} />
                    </button>
                    <h2 className="text-[17px] font-semibold text-slate-900 dark:text-white tracking-wide">Storyboard Settings</h2>
                  </div>
                  <div className="p-6 flex flex-col gap-6 overflow-y-auto">
                    <div className="flex flex-col gap-3">
                      <label className="text-sm font-semibold text-slate-800 dark:text-white">Font Family</label>
                      <select
                        value={state.globalFontFamily || 'Roboto'}
                        onChange={(e) => state.setGlobalFontFamily(e.target.value)}
                        className="bg-slate-50 dark:bg-[#222] border border-slate-300 dark:border-[#555] rounded px-3 py-2 text-sm text-slate-900 dark:text-[#E0E0E0] outline-none hover:border-slate-400 dark:hover:border-[#666] transition-colors appearance-none cursor-pointer"
                      >
                        <option value="Roboto">Roboto</option>
                        <option value="Inter">Inter</option>
                        <option value="Open Sans">Open Sans</option>
                        <option value="Lato">Lato</option>
                        <option value="Montserrat">Montserrat</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-3">
                      <label className="text-sm font-semibold text-slate-800 dark:text-white">Font Size</label>
                      <select
                        value={state.globalFontSize || '11px'}
                        onChange={(e) => state.setGlobalFontSize(e.target.value)}
                        className="bg-slate-50 dark:bg-[#222] border border-slate-300 dark:border-[#555] rounded px-3 py-2 text-sm text-slate-900 dark:text-[#E0E0E0] outline-none hover:border-slate-400 dark:hover:border-[#666] transition-colors appearance-none cursor-pointer"
                      >
                        <option value="9px">9px (Small)</option>
                        <option value="10px">10px (Normal)</option>
                        <option value="11px">11px (Default)</option>
                        <option value="12px">12px (Large)</option>
                        <option value="13px">13px (Extra Large)</option>
                        <option value="14px">14px (Huge)</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-3">
                      <label className="text-sm font-semibold text-slate-800 dark:text-white">Text Color</label>
                      <div className="flex items-center gap-3 bg-slate-50 dark:bg-[#222] border border-slate-300 dark:border-[#555] rounded px-3 py-1.5 focus-within:border-slate-500 dark:focus-within:border-[#777] transition-colors">
                        <input
                          type="color"
                          value={state.globalTextColor || '#bbbbbb'}
                          onChange={(e) => state.setGlobalTextColor(e.target.value)}
                          className="w-8 h-8 p-0 border-0 rounded cursor-pointer bg-transparent shrink-0"
                        />
                        <span className="text-sm text-slate-800 dark:text-[#E0E0E0] font-mono uppercase">{state.globalTextColor || '#BBBBBB'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {sidebarView === 'book-settings' && (
                <div className="flex flex-col h-full">
                  <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-200 dark:border-[#1F2228] shrink-0">
                    <button onClick={() => setSidebarView('settings')} className="p-1 hover:bg-slate-100 dark:hover:bg-[#1A1D24] rounded-md transition-colors text-slate-700 dark:text-white">
                      <ArrowLeft size={20} />
                    </button>
                    <h2 className="text-[17px] font-semibold text-slate-900 dark:text-white tracking-wide">Book Settings</h2>
                  </div>
                  
                  <div className="p-6 flex flex-col gap-6 overflow-y-auto">
                    <div className="flex flex-col gap-3">
                      <label className="text-sm font-semibold text-slate-800 dark:text-white">Headline Font</label>
                      <select
                        value={state.bookSettings.headlineFont}
                        onChange={(e) => state.setBookSettings({ headlineFont: e.target.value })}
                        className="bg-slate-50 dark:bg-[#222] border border-slate-300 dark:border-[#555] rounded px-3 py-2 text-sm text-slate-900 dark:text-[#E0E0E0] outline-none hover:border-slate-400 dark:hover:border-[#666]"
                      >
                        <option value="Uncial Antiqua">Uncial Antiqua</option>
                        <option value="Roboto">Roboto</option>
                        <option value="Inter">Inter</option>
                        <option value="Caudex">Caudex</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-3">
                      <label className="text-sm font-semibold text-slate-800 dark:text-white">Body Font</label>
                      <select
                        value={state.bookSettings.bodyFont}
                        onChange={(e) => state.setBookSettings({ bodyFont: e.target.value })}
                        className="bg-slate-50 dark:bg-[#222] border border-slate-300 dark:border-[#555] rounded px-3 py-2 text-sm text-slate-900 dark:text-[#E0E0E0] outline-none hover:border-slate-400 dark:hover:border-[#666]"
                      >
                        <option value="Caudex">Caudex</option>
                        <option value="Roboto">Roboto</option>
                        <option value="Inter">Inter</option>
                        <option value="Uncial Antiqua">Uncial Antiqua</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-slate-800 dark:text-white flex justify-between">
                        <span>Headline Size</span>
                        <span className="text-slate-500 dark:text-[#888] font-mono tabular-nums">{state.bookSettings.headlineSize}px</span>
                      </label>
                      <input
                        type="range" min="16" max="72"
                        value={state.bookSettings.headlineSize}
                        onChange={(e) => state.setBookSettings({ headlineSize: Number(e.target.value) })}
                        className="w-full accent-slate-900 dark:accent-white"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-slate-800 dark:text-white flex justify-between">
                        <span>Body Size</span>
                        <span className="text-slate-500 dark:text-[#888] font-mono tabular-nums">{state.bookSettings.bodySize}px</span>
                      </label>
                      <input
                        type="range" min="10" max="36"
                        value={state.bookSettings.bodySize}
                        onChange={(e) => state.setBookSettings({ bodySize: Number(e.target.value) })}
                        className="w-full accent-slate-900 dark:accent-white"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-slate-800 dark:text-white flex justify-between">
                        <span>Top Padding</span>
                        <span className="text-slate-500 dark:text-[#888] font-mono tabular-nums">{state.bookSettings.paddingTop}px</span>
                      </label>
                      <input
                        type="range" min="0" max="160"
                        value={state.bookSettings.paddingTop}
                        onChange={(e) => state.setBookSettings({ paddingTop: Number(e.target.value) })}
                        className="w-full accent-slate-900 dark:accent-white"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-slate-800 dark:text-white flex justify-between">
                        <span>Bottom Padding</span>
                        <span className="text-slate-500 dark:text-[#888] font-mono tabular-nums">{state.bookSettings.paddingBottom}px</span>
                      </label>
                      <input
                        type="range" min="0" max="160"
                        value={state.bookSettings.paddingBottom}
                        onChange={(e) => state.setBookSettings({ paddingBottom: Number(e.target.value) })}
                        className="w-full accent-slate-900 dark:accent-white"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-slate-800 dark:text-white flex justify-between">
                        <span>Padding (Center)</span>
                        <span className="text-slate-500 dark:text-[#888] font-mono tabular-nums">{state.bookSettings.textPaddingCenterPercent}%</span>
                      </label>
                      <input
                        type="range" min="0" max="50"
                        value={state.bookSettings.textPaddingCenterPercent}
                        onChange={(e) => state.setBookSettings({ textPaddingCenterPercent: Number(e.target.value) })}
                        className="w-full accent-slate-900 dark:accent-white"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-slate-800 dark:text-white flex justify-between">
                        <span>Padding (Edge)</span>
                        <span className="text-slate-500 dark:text-[#888] font-mono tabular-nums">{state.bookSettings.textPaddingEdgePercent}%</span>
                      </label>
                      <input
                        type="range" min="0" max="50"
                        value={state.bookSettings.textPaddingEdgePercent}
                        onChange={(e) => state.setBookSettings({ textPaddingEdgePercent: Number(e.target.value) })}
                        className="w-full accent-slate-900 dark:accent-white"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-sm font-semibold text-slate-800 dark:text-white flex justify-between">
                        <span>Headline Margin Bottom</span>
                        <span className="text-slate-500 dark:text-[#888] font-mono tabular-nums">{state.bookSettings.headlineMargin}px</span>
                      </label>
                      <input
                        type="range" min="0" max="100"
                        value={state.bookSettings.headlineMargin}
                        onChange={(e) => state.setBookSettings({ headlineMargin: Number(e.target.value) })}
                        className="w-full accent-slate-900 dark:accent-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {exportProgress && (
        <div className="fixed inset-0 z-[150] bg-black/50 dark:bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white dark:bg-[#181818] border border-slate-200 dark:border-[#333] rounded-2xl shadow-2xl p-8 w-full max-w-sm flex flex-col items-center">
            <div className="w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center mb-6">
              <FileDown size={32} className="text-blue-600 dark:text-blue-400 animate-bounce" />
            </div>
            
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2 text-center">Exporting PDF...</h2>
            <p className="text-sm text-slate-500 dark:text-[#999] mb-8 text-center px-4">
              Please wait while your document is being generated.
            </p>

            <div className="w-full bg-slate-100 dark:bg-[#222] rounded-full h-2.5 mb-3 border border-slate-200 dark:border-[#333] overflow-hidden">
              <div 
                className="bg-blue-600 dark:bg-blue-500 h-2.5 rounded-full transition-all duration-300 ease-out" 
                style={{ width: `${exportProgress.total > 0 ? (exportProgress.current / exportProgress.total) * 100 : 0}%` }}
              ></div>
            </div>
            
            <div className="flex justify-between w-full text-xs font-medium text-slate-600 dark:text-[#AAA] tabular-nums mb-2 px-1">
              <span>Progress</span>
              <span>{exportProgress.current} / {exportProgress.total} pages</span>
            </div>
          </div>
        </div>
      )}

      {isExportModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/40 dark:bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#181818] border border-slate-200 dark:border-[#333] rounded-lg shadow-2xl p-6 w-full max-w-md flex flex-col">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Export PDF</h2>
            <p className="text-sm text-slate-600 dark:text-[#999] mb-6">
              Choose an export theme. The light version uses less ink and is optimized for printing on paper.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
              <button
                onClick={() => handleExportPdf(true)}
                className="flex flex-col items-center justify-center p-4 border border-slate-200 dark:border-[#444] hover:border-blue-500 hover:bg-slate-50 dark:hover:bg-[#222] rounded-lg transition-colors group"
              >
                <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-800 border border-slate-200 dark:border-transparent flex items-center justify-center mb-3">
                  <Sun size={24} />
                </div>
                <span className="text-sm font-bold text-slate-900 dark:text-white mb-1">Light (Print)</span>
                <span className="text-[10px] text-slate-500 dark:text-[#666] text-center">White background, saves ink</span>
              </button>

              <button
                onClick={() => handleExportPdf(false)}
                className="flex flex-col items-center justify-center p-4 border border-slate-200 dark:border-[#444] hover:border-blue-500 hover:bg-slate-50 dark:hover:bg-[#222] rounded-lg transition-colors group"
              >
                <div className="w-12 h-12 rounded-full bg-[#111] text-slate-100 flex items-center justify-center border border-[#333] mb-3">
                  <Moon size={24} />
                </div>
                <span className="text-sm font-bold text-slate-900 dark:text-white mb-1">Dark (Screen)</span>
                <span className="text-[10px] text-slate-500 dark:text-[#666] text-center">Matches app theme, best for screens</span>
              </button>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setIsExportModalOpen(false)}
                className="px-4 py-2 bg-transparent hover:bg-slate-100 dark:hover:bg-[#2A2A2A] rounded text-sm text-slate-700 dark:text-[#E0E0E0] transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save Before New Modal */}
      {isClearModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/40 dark:bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#181818] border border-slate-200 dark:border-[#333] rounded-lg shadow-2xl p-6 w-full max-w-md flex flex-col">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle size={20} />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Save current file before starting new?</h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-[#999] mb-6 leading-relaxed">
              Your current storyboard has unsaved edits. Save and download your current file before creating a new project?
            </p>

            <div className="flex flex-wrap justify-end gap-2.5">
              <button
                onClick={() => setIsClearModalOpen(false)}
                className="px-4 py-2 bg-transparent hover:bg-slate-100 dark:hover:bg-[#2A2A2A] rounded text-sm text-slate-700 dark:text-[#E0E0E0] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  clearState();
                  setIsClearModalOpen(false);
                }}
                className="px-4 py-2 bg-transparent hover:bg-red-50 dark:hover:bg-red-500/15 text-red-600 dark:text-red-400 rounded text-sm font-medium transition-colors border border-slate-200 dark:border-[#333]"
              >
                Don&apos;t Save
              </button>
              <button
                onClick={() => {
                  handleExportJson();
                  clearState();
                  setIsClearModalOpen(false);
                }}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 rounded text-sm text-white dark:text-slate-950 font-semibold transition-colors flex items-center gap-2"
              >
                <Download size={15} />
                <span>Save &amp; Start New</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal with Drag & Drop + Hint */}
      {isImportModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/40 dark:bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setIsImportModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#181818] border border-slate-200 dark:border-[#333] rounded-lg shadow-2xl p-6 w-full max-w-md flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileJson size={20} className="text-blue-600 dark:text-blue-400" />
                Import Storyboard
              </h2>
              <button
                onClick={() => setIsImportModalOpen(false)}
                className="text-slate-400 dark:text-[#666] hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragEnter={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsImportDropActive(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsImportDropActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsImportDropActive(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsImportDropActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) {
                  processImportFile(file, 'import-modal');
                }
              }}
              className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                isImportDropActive
                  ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-500/10 scale-[1.01]'
                  : 'border-slate-300 dark:border-[#444] bg-slate-50/70 dark:bg-[#141414] hover:border-slate-400 dark:hover:border-[#666] hover:bg-slate-100/70 dark:hover:bg-[#1E1E1E]'
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
                <Upload size={22} />
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
                Drag &amp; drop your exported .json file here
              </p>
              <p className="text-xs text-slate-500 dark:text-[#888]">
                or click to browse from your computer
              </p>
            </div>

            {importError && (
              <div className="mt-3 px-3 py-2 rounded-md bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs text-red-600 dark:text-red-400">
                {importError}
              </div>
            )}

            <div className="mt-4 px-3.5 py-2.5 rounded-lg bg-slate-100 dark:bg-[#222] border border-slate-200/80 dark:border-[#333] flex items-start gap-2.5">
              <Info size={15} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-600 dark:text-[#AAA] leading-relaxed">
                <span className="font-semibold text-slate-800 dark:text-white">Tip:</span> You can also drag and drop your exported <span className="font-mono">.json</span> or <span className="font-mono">.csv</span> file directly anywhere onto the app window to import it instantly.
              </p>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setIsImportModalOpen(false)}
                className="px-4 py-2 bg-transparent hover:bg-slate-100 dark:hover:bg-[#2A2A2A] rounded text-sm text-slate-700 dark:text-[#E0E0E0] transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Script Import Modal (JSON / CSV + Gemini Prompt) */}
      {isScriptImportModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/40 dark:bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setIsScriptImportModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-[#181818] border border-slate-200 dark:border-[#333] rounded-xl shadow-2xl p-6 w-full max-w-lg flex flex-col max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText size={20} className="text-blue-600 dark:text-blue-400" />
                Script Import
              </h2>
              <button
                onClick={() => setIsScriptImportModalOpen(false)}
                className="text-slate-400 dark:text-[#666] hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-[#999] mb-4 leading-relaxed">
              Import a <span className="font-mono font-semibold">.json</span> or <span className="font-mono font-semibold">.csv</span> script breakdown (for example generated by Gemini) to convert it directly into storyboard cards.
            </p>

            {/* Step 1: Copy Gemini Prompt */}
            <div className="mb-4 p-3.5 rounded-lg bg-slate-50 dark:bg-[#141414] border border-slate-200 dark:border-[#2C2C2C] flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">Need Gemini to format your script?</span>
                  <span className="text-[11px] text-slate-500 dark:text-[#888]">Copy this prompt, paste your script at the bottom, and import the JSON output.</span>
                </div>
                <button
                  onClick={handleCopyGeminiPrompt}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-xs font-semibold transition-colors"
                >
                  {promptCopied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{promptCopied ? 'Copied!' : 'Copy Prompt'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowPromptPreview(!showPromptPreview)}
                className="self-start text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                {showPromptPreview ? 'Hide prompt template' : 'Preview prompt template'}
              </button>
              {showPromptPreview && (
                <pre className="p-2.5 rounded bg-white dark:bg-[#0E0E0E] border border-slate-200 dark:border-[#2A2A2A] text-[10px] font-mono text-slate-700 dark:text-[#BBB] overflow-x-auto max-h-40 whitespace-pre-wrap">
                  {GEMINI_SCRIPT_PROMPT}
                </pre>
              )}
            </div>

            {/* Step 2: Upload / Drop or Paste Tabs */}
            <div className="flex bg-slate-100 dark:bg-[#222] p-1 rounded-lg border border-slate-200/80 dark:border-[#333] mb-4">
              <button
                type="button"
                onClick={() => {
                  setScriptImportTab('file');
                  setScriptImportError(null);
                }}
                className={`flex-1 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  scriptImportTab === 'file'
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-[#333] dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#999] dark:hover:text-white'
                }`}
              >
                Upload / Drop File (.json / .csv)
              </button>
              <button
                type="button"
                onClick={() => {
                  setScriptImportTab('paste');
                  setScriptImportError(null);
                }}
                className={`flex-1 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  scriptImportTab === 'paste'
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-[#333] dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#999] dark:hover:text-white'
                }`}
              >
                Paste JSON / CSV
              </button>
            </div>

            {scriptImportTab === 'file' ? (
              <div
                onClick={() => scriptFileInputRef.current?.click()}
                onDragEnter={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsScriptDropActive(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsScriptDropActive(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsScriptDropActive(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsScriptDropActive(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) {
                    processImportFile(file, 'script-modal');
                  }
                }}
                className={`border-2 border-dashed rounded-xl p-7 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                  isScriptDropActive
                    ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-500/10 scale-[1.01]'
                    : 'border-slate-300 dark:border-[#444] bg-slate-50/70 dark:bg-[#141414] hover:border-slate-400 dark:hover:border-[#666] hover:bg-slate-100/70 dark:hover:bg-[#1E1E1E]'
                }`}
              >
                <div className="w-11 h-11 rounded-full bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-2.5">
                  <Upload size={20} />
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
                  Drag &amp; drop a .json or .csv script file
                </p>
                <p className="text-xs text-slate-500 dark:text-[#888]">
                  or click to choose a file from your device
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <textarea
                  rows={7}
                  value={scriptPasteText}
                  onChange={(e) => setScriptPasteText(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder={'Paste Gemini JSON or CSV output here...\n\nExample JSON:\n{\n  "projectName": "Warum sind wir hier?",\n  "shots": [{ "sceneNumber": "Szene 1", "description": "...", "metadata": { "shotType": "LS", "dialogue": "..." } }]\n}'}
                  className="w-full rounded-lg border border-slate-300 dark:border-[#3A3A3A] bg-slate-50 dark:bg-[#121212] p-3 text-xs font-mono text-slate-900 dark:text-[#E0E0E0] focus:outline-none focus:border-blue-500 resize-y placeholder:text-slate-400 dark:placeholder:text-[#555]"
                />
              </div>
            )}

            {scriptImportError && (
              <div className="mt-3 px-3 py-2 rounded-md bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-xs text-red-600 dark:text-red-400">
                {scriptImportError}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsScriptImportModalOpen(false)}
                className="px-4 py-2 bg-transparent hover:bg-slate-100 dark:hover:bg-[#2A2A2A] rounded text-sm text-slate-700 dark:text-[#E0E0E0] transition-colors"
              >
                Cancel
              </button>
              {scriptImportTab === 'paste' && (
                <button
                  type="button"
                  onClick={() => importRawText(scriptPasteText, 'script-modal')}
                  disabled={!scriptPasteText.trim()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed rounded text-sm text-white font-semibold transition-colors"
                >
                  Convert to Storyboard
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Global Drag & Drop Import Overlay */}
      {isGlobalDragActive && (
        <div
          className="fixed inset-0 z-[160] bg-slate-900/35 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-6 pointer-events-auto"
          onDragOver={(e) => {
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            dragCounterRef.current = 0;
            setIsGlobalDragActive(false);
            const file = e.dataTransfer?.files?.[0];
            if (file && !file.type.startsWith('image/')) {
              processImportFile(file, 'global');
            }
          }}
        >
          <div className="bg-white/95 dark:bg-[#181818]/95 border-2 border-dashed border-blue-500 rounded-2xl shadow-2xl px-10 py-12 max-w-md w-full flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-150 pointer-events-none">
            <div className="w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
              <FileJson size={30} />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">
              Drop to Import Storyboard
            </h2>
            <p className="text-sm text-slate-500 dark:text-[#999]">
              Release your <span className="font-mono">.json</span> or <span className="font-mono">.csv</span> file to load it into Storyboarder
            </p>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-14 left-1/2 -translate-x-1/2 z-[170] pointer-events-none animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className={`px-4 py-2.5 rounded-lg shadow-xl border flex items-center gap-2.5 text-sm font-medium ${
            toastMessage.type === 'error'
              ? 'bg-red-50 dark:bg-[#2A1515] border-red-200 dark:border-red-500/40 text-red-700 dark:text-red-300'
              : 'bg-white dark:bg-[#181818] border-slate-200 dark:border-[#333] text-slate-800 dark:text-white'
          }`}>
            {toastMessage.type === 'error' ? (
              <AlertTriangle size={16} className="shrink-0 text-red-600 dark:text-red-400" />
            ) : (
              <CheckCircle2 size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Modal */}
      {isShortcutModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/40 dark:bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm" onClick={() => setIsShortcutModalOpen(false)}>
          <div className="bg-white dark:bg-[#181818] border border-slate-200 dark:border-[#333] rounded-lg shadow-2xl p-6 w-full max-w-md flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Keyboard size={20} />
                Keyboard Shortcuts
              </h2>
              <button onClick={() => setIsShortcutModalOpen(false)} className="text-slate-400 dark:text-[#666] hover:text-slate-900 dark:hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>
            
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-700 dark:text-[#E0E0E0]">Save & Download Project</span>
                <span className="text-xs font-mono bg-slate-100 dark:bg-[#222] border border-slate-200 dark:border-transparent text-slate-700 dark:text-[#AAA] px-2 py-1 rounded">⌘S / Ctrl+S</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-700 dark:text-[#E0E0E0]">Export as PDF</span>
                <span className="text-xs font-mono bg-slate-100 dark:bg-[#222] border border-slate-200 dark:border-transparent text-slate-700 dark:text-[#AAA] px-2 py-1 rounded">⌘E / Ctrl+E</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-700 dark:text-[#E0E0E0]">Toggle View (Storyboard / Book)</span>
                <span className="text-xs font-mono bg-slate-100 dark:bg-[#222] border border-slate-200 dark:border-transparent text-slate-700 dark:text-[#AAA] px-2 py-1 rounded">Ctrl+V</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-700 dark:text-[#E0E0E0]">Preview Current View</span>
                <span className="text-xs font-mono bg-slate-100 dark:bg-[#222] border border-slate-200 dark:border-transparent text-slate-700 dark:text-[#AAA] px-2 py-1 rounded">Ctrl+P</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-700 dark:text-[#E0E0E0]">Show Keyboard Shortcuts</span>
                <span className="text-xs font-mono bg-slate-100 dark:bg-[#222] border border-slate-200 dark:border-transparent text-slate-700 dark:text-[#AAA] px-2 py-1 rounded">?</span>
              </div>
            </div>
            
            <div className="mt-8 flex justify-end">
              <button
                onClick={() => setIsShortcutModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-[#222] dark:hover:bg-[#333] border border-slate-200 dark:border-[#444] rounded text-sm text-slate-900 dark:text-white transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}



      {isPreviewOpen && (
        <PreviewMode onClose={() => setIsPreviewOpen(false)} initialIndex={previewStartIndex} />
      )}
      {isPreviewBookOpen && (
        <PreviewBookMode onClose={() => setIsPreviewBookOpen(false)} initialIndex={previewStartIndex} />
      )}
    </>
  );
}
