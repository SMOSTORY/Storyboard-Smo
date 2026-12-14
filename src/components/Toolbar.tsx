import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  useStore,
  isStoryboardUntouched,
  APP_SEMVER,
  APP_BUILD_DATE,
  APP_BUILD_CODE,
} from '../store';
import {
  Undo2,
  Redo2,
  Download,
  Upload,
  FileDown,
  Moon,
  Sun,
  AlertTriangle,
  Settings,
  X,
  Play,
  Menu,
  File,
  Plus,
  Info,
  LayoutTemplate,
  ArrowLeft,
  ChevronRight,
  Keyboard,
  FileJson,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  FileText,
  Copy,
  Check,
  ListChecks,
} from 'lucide-react';
import { format } from 'date-fns';
import { exportPdf } from '../lib/export';
import { exportShotListPdf } from '../lib/shotListExport';
import { forceLatestUpdate } from '../lib/pwa';
import { parseScriptToStoryboardState, GEMINI_SCRIPT_PROMPT } from '../lib/scriptImport';
import {
  extractTextFromScriptFile,
  isScriptDocumentFile,
  isStructuredProjectFile,
  SCRIPT_DOCUMENT_ACCEPT,
} from '../lib/scriptDocumentImport';
import { PreviewMode } from './PreviewMode';
import { BacklitToggleSwitch, TactileSelect } from './TactileControls';
import { motion, AnimatePresence } from 'motion/react';

export function Toolbar() {
  const { undo, redo, past, future, clearState, importState } = useStore();
  const state = useStore();

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(null);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importMode, setImportMode] = useState<'script-doc' | 'project' | 'storyboard-table'>('script-doc');
  const [storyboardTableInputTab, setStoryboardTableInputTab] = useState<'file' | 'paste'>('file');
  const [scriptPasteText, setScriptPasteText] = useState('');
  const [promptCopied, setPromptCopied] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [isImportDropActive, setIsImportDropActive] = useState(false);
  const [isExtractingScriptDoc, setIsExtractingScriptDoc] = useState(false);
  const [isGlobalDragActive, setIsGlobalDragActive] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [sidebarView, setSidebarView] = useState<'main' | 'storyboard-settings' | 'app-info'>('main');
  const [isFileMenuOpen, setIsFileMenuOpen] = useState(false);
  const [previewStartIndex, setPreviewStartIndex] = useState(0);
  const [isShortcutModalOpen, setIsShortcutModalOpen] = useState(false);
  const [showOnboardingTooltip, setShowOnboardingTooltip] = useState(() => {
    return localStorage.getItem('smostory_onboarding_dismissed') !== 'true';
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  );

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const isDarkActive = state.theme === 'dark' || (state.theme === 'system' && systemPrefersDark);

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
      if (
        (rect.top >= -rect.height / 2 && rect.top < window.innerHeight / 2) ||
        (rect.top < 0 && rect.bottom > window.innerHeight / 2)
      ) {
        visiblePageIndex = i;
        break;
      }
    }

    const currentShots = useStore.getState().shots;
    setPreviewStartIndex(Math.min(visiblePageIndex * 8, Math.max(0, currentShots.length - 1)));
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
      shots: current.shots,
      shotList: current.shotList,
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

  const handleExportShotListPdfShortcut = useCallback(() => {
    const current = useStore.getState();
    const list = current.shotList;
    if (!list || !list.shots || list.shots.length === 0) {
      showToast('Generate or add shots to the Shot List first.', 'error');
      return;
    }
    const byScene = new Map<string, typeof list.shots>();
    list.shots.forEach((s) => {
      const key = s.scene || 'Scene 1';
      const arr = byScene.get(key) || [];
      arr.push(s);
      byScene.set(key, arr);
    });
    const groups = Array.from(byScene.entries()).map(([label, shots]) => ({
      key: label,
      label,
      subtitle: `${shots.filter((s) => s.completed).length}/${shots.length} captured`,
      shots,
    }));
    exportShotListPdf(list.title || current.projectName, list.summary, groups, 'scene', list.gearChecklist);
    showToast('Exported Shot List PDF.', 'success');
  }, [showToast]);

  const importRawText = useCallback(
    (rawText: string, source: 'global' | 'import-modal') => {
      try {
        const nextState = parseScriptToStoryboardState(rawText, useStore.getState());
        importState(nextState);
        setImportError(null);
        setIsImportModalOpen(false);
        setScriptPasteText('');
        showToast(
          `Loaded "${nextState.projectName || 'Storyboard'}" (${nextState.shots.length} shots)`,
          'success'
        );
      } catch (err) {
        console.error('Failed to import storyboard/script', err);
        const msg = err instanceof Error ? err.message : 'Invalid file format.';
        if (source === 'import-modal') {
          setImportError(msg);
        } else {
          showToast(msg, 'error');
        }
      }
    },
    [importState, showToast]
  );

  const processScriptDocumentFile = useCallback(
    async (file: File, source: 'global' | 'import-modal' = 'global') => {
      setIsExtractingScriptDoc(true);
      setImportError(null);
      if (source === 'global') {
        showToast(`Reading "${file.name}"...`, 'success');
      }
      try {
        const extractedText = await extractTextFromScriptFile(file);
        const store = useStore.getState();
        store.setShotListScript(extractedText);
        if (!store.shotList.title?.trim()) {
          const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
          if (baseName) {
            store.setShotListTitle(baseName);
          }
        }
        store.setCurrentView('shotlist');
        setIsImportModalOpen(false);
        window.dispatchEvent(
          new CustomEvent('smostory:script-imported', { detail: { fileName: file.name } })
        );
        showToast(`Imported script from "${file.name}" into Shot List.`, 'success');
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : `Could not read "${file.name}".`;
        if (source === 'import-modal') {
          setImportError(msg);
        } else {
          showToast(msg, 'error');
        }
      } finally {
        setIsExtractingScriptDoc(false);
      }
    },
    [showToast]
  );

  const processImportFile = useCallback(
    (file: File, source: 'global' | 'import-modal' = 'global') => {
      if (isScriptDocumentFile(file)) {
        void processScriptDocumentFile(file, source);
        return;
      }

      if (!isStructuredProjectFile(file)) {
        const errorMsg = file.type.startsWith('image/')
          ? 'Drop images directly onto a Storyboard shot card, or drop a script (.pdf, .docx, .doc, .pages, .txt) or project (.json, .csv).'
          : 'Unsupported file type. Drop a script (.pdf, .docx, .doc, .pages, .txt) or a project/table (.json, .csv).';
        if (source === 'import-modal') {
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
    [importRawText, processScriptDocumentFile, showToast]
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
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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
        if (current.currentView === 'shotlist') {
          handleExportShotListPdfShortcut();
        } else {
          setIsExportModalOpen(true);
        }
        return;
      }

      if (e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'v' && !isInput) {
        e.preventDefault();
        current.setCurrentView(current.currentView === 'shotlist' ? 'storyboard' : 'shotlist');
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        if (current.currentView === 'storyboard') {
          e.preventDefault();
          handlePreviewClick();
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
        setIsPreviewOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [handleExportJson, handleExportShotListPdfShortcut, handlePreviewClick]);

  useEffect(() => {
    const isNonImageFileDrag = (dt: DataTransfer | null): boolean => {
      if (!dt || !dt.types?.includes('Files')) return false;
      const items = Array.from(dt.items || []);
      if (items.length > 0 && items.every((item) => item.kind === 'file' && item.type.startsWith('image/'))) {
        return false;
      }
      return true;
    };

    const handleDragEnter = (e: DragEvent) => {
      if (!isNonImageFileDrag(e.dataTransfer)) return;
      e.preventDefault();
      dragCounterRef.current += 1;
      if (!isImportModalOpen) {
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
  }, [isImportModalOpen, processImportFile]);

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processImportFile(file, isImportModalOpen ? 'import-modal' : 'global');
    e.target.value = '';
  };

  const handleScriptDocFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void processScriptDocumentFile(file, isImportModalOpen ? 'import-modal' : 'global');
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
    } catch (err: any) {
      showToast(err?.message || 'Failed to export Storyboard PDF.', 'error');
    } finally {
      setExportProgress(null);
      isExportingRef.current = false;
    }
  };

  const toggleQuickTheme = () => {
    state.setTheme(isDarkActive ? 'light' : 'dark');
  };

  return (
    <>
      <header className="tactile-bar flex items-center justify-between gap-3 safe-top-header border-b relative z-[90] shrink-0">
        {/* Left: File + Preview */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <div className="relative" ref={fileMenuRef}>
            <button
              onClick={() => setIsFileMenuOpen(!isFileMenuOpen)}
              className={`flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3 py-1.5 rounded-xl cursor-pointer whitespace-nowrap ${
                isFileMenuOpen ? 'tactile-btn-ink' : 'tactile-btn'
              }`}
            >
              <File size={15} />
              <span>File</span>
            </button>
            {isFileMenuOpen && (
              <div className="tactile-panel absolute top-full left-0 mt-2 w-72 rounded-2xl py-1.5 z-[110]">
                <button
                  onClick={handleNewProjectClick}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#1A1E26] dark:text-[#EEF1F6] hover:bg-slate-900/5 dark:hover:bg-white/5 flex items-center gap-3 cursor-pointer transition-colors"
                >
                  <Plus size={16} className="text-[#5B6270] dark:text-[#949CA9]" />
                  <span>New Project</span>
                </button>
                <button
                  onClick={() => {
                    setIsFileMenuOpen(false);
                    setImportError(null);
                    setImportMode(state.currentView === 'shotlist' ? 'script-doc' : 'project');
                    setIsImportModalOpen(true);
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#1A1E26] dark:text-[#EEF1F6] hover:bg-slate-900/5 dark:hover:bg-white/5 flex justify-between items-center cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Upload size={16} className="text-[#5B6270] dark:text-[#949CA9]" />
                    <span>Import...</span>
                  </div>
                  <span className="text-[#848C9B] dark:text-[#69717E] text-[11px] font-mono">Doc · PDF · JSON</span>
                </button>
                <button
                  onClick={() => {
                    setIsFileMenuOpen(false);
                    handleExportJson();
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#1A1E26] dark:text-[#EEF1F6] hover:bg-slate-900/5 dark:hover:bg-white/5 flex justify-between items-center cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Download size={16} className="text-[#5B6270] dark:text-[#949CA9]" />
                    <span>Save &amp; Download</span>
                  </div>
                  <span className="text-[#848C9B] dark:text-[#69717E] text-xs font-mono">⌘S</span>
                </button>
                <div className="tactile-divider my-1.5 mx-3" />
                <button
                  onClick={() => {
                    setIsFileMenuOpen(false);
                    handleExportShotListPdfShortcut();
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#1A1E26] dark:text-[#EEF1F6] hover:bg-slate-900/5 dark:hover:bg-white/5 flex justify-between items-center cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <ListChecks size={16} className="text-[#5B6270] dark:text-[#949CA9]" />
                    <span>Export Shot List PDF</span>
                  </div>
                  {state.currentView === 'shotlist' && (
                    <span className="text-[#848C9B] dark:text-[#69717E] text-xs font-mono">⌘E</span>
                  )}
                </button>
                <button
                  onClick={() => {
                    setIsFileMenuOpen(false);
                    setIsExportModalOpen(true);
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#1A1E26] dark:text-[#EEF1F6] hover:bg-slate-900/5 dark:hover:bg-white/5 flex justify-between items-center cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <FileDown size={16} className="text-[#5B6270] dark:text-[#949CA9]" />
                    <span>Export Storyboard PDF</span>
                  </div>
                  {state.currentView === 'storyboard' && (
                    <span className="text-[#848C9B] dark:text-[#69717E] text-xs font-mono">⌘E</span>
                  )}
                </button>
              </div>
            )}
          </div>

          {state.currentView === 'storyboard' && (
            <button
              onClick={handlePreviewClick}
              className="tactile-btn flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3 py-1.5 rounded-xl cursor-pointer whitespace-nowrap"
              title="Preview Storyboard"
            >
              <Play size={14} />
              <span className="hidden sm:inline">Preview</span>
            </button>
          )}
        </div>

        {/* Center: Tactile Recessed 2-Way Mode Switcher (Desktop Only) */}
        <nav
          aria-label="Workspace View"
          className="hidden md:flex tactile-well p-1 rounded-2xl items-center gap-1 shrink-0"
        >
          {(
            [
              { id: 'shotlist', label: 'Shot List', icon: ListChecks },
              { id: 'storyboard', label: 'Storyboard', icon: LayoutTemplate },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = state.currentView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => state.setCurrentView(id)}
                className={`px-3 sm:px-4 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'tactile-segment-active'
                    : 'text-[#5B6270] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-[#F3F5F9]'
                }`}
              >
                <Icon size={14} className={active ? 'text-[#F45E14] dark:text-[#FF7B29]' : ''} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Backlit Frosted Glass Theme Switch + Undo/Redo + Menu */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:flex items-center" title="Switch Light / Dark Surface">
            <BacklitToggleSwitch
              checked={isDarkActive}
              onChange={toggleQuickTheme}
              onText="DK"
              offText="LT"
              ariaLabel="Toggle Light or Dark theme"
            />
          </div>

          <div className="tactile-well flex rounded-xl p-0.5 gap-0.5">
            <button
              onClick={undo}
              disabled={past.length === 0}
              className="p-1.5 rounded-lg text-[#334155] dark:text-[#DCE2EC] hover:bg-white/80 dark:hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed transition-colors flex items-center justify-center cursor-pointer"
              title="Undo"
            >
              <Undo2 size={15} />
            </button>
            <button
              onClick={redo}
              disabled={future.length === 0}
              className="p-1.5 rounded-lg text-[#334155] dark:text-[#DCE2EC] hover:bg-white/80 dark:hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed transition-colors flex items-center justify-center cursor-pointer"
              title="Redo"
            >
              <Redo2 size={15} />
            </button>
          </div>

          <div className="relative">
            <button
              onClick={() => {
                setSidebarView('main');
                setIsMobileMenuOpen(true);
              }}
              className="tactile-btn p-2 rounded-xl cursor-pointer flex items-center justify-center"
              aria-label="Open Studio Menu"
            >
              <Menu size={17} />
            </button>
            {showOnboardingTooltip && (
              <div className="tactile-panel absolute top-[calc(100%+14px)] right-0 w-[280px] rounded-2xl p-5 z-[95] animate-in fade-in zoom-in-95 duration-200">
                <h3 className="text-[#111318] dark:text-[#F3F5F9] font-bold mb-2 text-[15px]">Studio Menu</h3>
                <p className="text-[#5B6270] dark:text-[#949CA9] text-[13px] leading-relaxed mb-4">
                  Switch between Shot List and Storyboard views, adjust themes &amp; typography, or check shortcuts.
                </p>
                <button
                  onClick={dismissOnboarding}
                  className="tactile-btn-primary w-full py-2 font-semibold text-xs rounded-xl cursor-pointer"
                >
                  Got it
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
        accept={SCRIPT_DOCUMENT_ACCEPT}
        className="hidden"
        onChange={handleScriptDocFileChange}
      />

      {/* Tactile Slide-Out Sidebar */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[100] flex justify-end bg-slate-950/30 dark:bg-black/60 backdrop-blur-[3px]"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 240 }}
              className="tactile-panel w-[296px] h-full border-y-0 border-r-0 rounded-none flex flex-col safe-sidebar-panel"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarView === 'main' && (
                <>
                  <div className="px-6 pb-4 pt-1 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white p-0.5 shadow-sm ring-1 ring-slate-900/10 dark:ring-white/15 shrink-0 overflow-hidden">
                        <img
                          src="/pwa-192x192.png"
                          alt="Storyboarder"
                          className="w-full h-full object-contain rounded-lg"
                        />
                      </div>
                      <div className="flex flex-col leading-none">
                        <span className="text-[10px] font-mono font-semibold tracking-[0.18em] text-[#7B8494] dark:text-[#7E8799]">
                          SMOSTORY
                        </span>
                        <span className="text-[15px] font-bold tracking-tight text-[#111318] dark:text-[#F3F5F9] mt-0.5">
                          Storyboarder
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="tactile-btn p-1.5 rounded-xl cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>

                  <div className="tactile-divider mx-5 mb-2" />

                  <div className="flex flex-col px-3 py-1 gap-1">
                    {/* Mobile-Only View Switcher Links */}
                    <div className="flex flex-col gap-1 md:hidden">
                      <button
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          state.setCurrentView('shotlist');
                        }}
                        className={`flex items-center gap-3.5 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all w-full text-left cursor-pointer ${
                          state.currentView === 'shotlist'
                            ? 'tactile-segment-active'
                            : 'text-[#475569] dark:text-[#A3ACB9] hover:bg-slate-900/5 dark:hover:bg-white/5'
                        }`}
                      >
                        <ListChecks
                          size={18}
                          className={state.currentView === 'shotlist' ? 'text-[#F45E14] dark:text-[#FF7B29]' : ''}
                        />
                        <span>Documentary Shot List</span>
                      </button>
                      <button
                        onClick={() => {
                          setIsMobileMenuOpen(false);
                          state.setCurrentView('storyboard');
                        }}
                        className={`flex items-center gap-3.5 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all w-full text-left cursor-pointer ${
                          state.currentView === 'storyboard'
                            ? 'tactile-segment-active'
                            : 'text-[#475569] dark:text-[#A3ACB9] hover:bg-slate-900/5 dark:hover:bg-white/5'
                        }`}
                      >
                        <LayoutTemplate
                          size={18}
                          className={state.currentView === 'storyboard' ? 'text-[#F45E14] dark:text-[#FF7B29]' : ''}
                        />
                        <span>Storyboard</span>
                      </button>

                      <div className="tactile-divider my-2 mx-2" />
                    </div>

                    <button
                      onClick={() => setSidebarView('storyboard-settings')}
                      className="flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium text-[#475569] dark:text-[#A3ACB9] hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors w-full text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5">
                        <Settings size={18} />
                        <span>Storyboard Settings</span>
                      </div>
                      <ChevronRight size={16} className="opacity-60" />
                    </button>
                    <button
                      onClick={() => setSidebarView('app-info')}
                      className="flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium text-[#475569] dark:text-[#A3ACB9] hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors w-full text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5">
                        <Info size={18} />
                        <span>App Info</span>
                      </div>
                      <ChevronRight size={16} className="opacity-60" />
                    </button>
                  </div>

                  <div className="mt-auto flex flex-col px-5 pb-5 pt-3">
                    <div className="tactile-divider mb-4" />
                    <span className="text-xs font-semibold text-[#5B6270] dark:text-[#949CA9] mb-2.5 block">
                      Surface Theme
                    </span>
                    <div className="tactile-well flex p-1 rounded-2xl gap-1 mb-4">
                      <button
                        onClick={() => state.setTheme('light')}
                        className={`flex-1 flex justify-center items-center py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          state.theme === 'light'
                            ? 'tactile-segment-active'
                            : 'text-[#5B6270] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-white'
                        }`}
                      >
                        <Sun size={13} className="mr-1.5" /> Light
                      </button>
                      <button
                        onClick={() => state.setTheme('dark')}
                        className={`flex-1 flex justify-center items-center py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          state.theme === 'dark'
                            ? 'tactile-segment-active'
                            : 'text-[#5B6270] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-white'
                        }`}
                      >
                        <Moon size={13} className="mr-1.5" /> Dark
                      </button>
                      <button
                        onClick={() => state.setTheme('system')}
                        className={`flex-1 flex justify-center items-center py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          state.theme === 'system'
                            ? 'tactile-segment-active'
                            : 'text-[#5B6270] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-white'
                        }`}
                      >
                        Auto
                      </button>
                    </div>

                    <button
                      onClick={() => setIsShortcutModalOpen(true)}
                      className="tactile-btn flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      <Keyboard size={14} />
                      <span>Keyboard Shortcuts</span>
                    </button>
                  </div>
                </>
              )}

              {sidebarView === 'app-info' && (
                <>
                  <div className="flex items-center gap-3 px-5 pb-4 border-b border-[#E2E7EF] dark:border-[#262B35]">
                    <button
                      onClick={() => setSidebarView('main')}
                      className="tactile-btn p-1.5 rounded-xl cursor-pointer"
                    >
                      <ArrowLeft size={16} />
                    </button>
                    <h2 className="text-base font-bold text-[#111318] dark:text-[#F3F5F9]">App Info</h2>
                  </div>
                  <div className="p-5 flex flex-col gap-5 overflow-y-auto custom-scrollbar">
                    <div className="luminous-folder-shell rounded-[22px] p-[1.5px] overflow-hidden">
                      <div className="px-4 py-2 flex items-center justify-between">
                        <span className="text-[10px] font-mono font-bold tracking-[0.2em] text-[#29170A] dark:text-[#FFC594]">
                          SMOSTORY
                        </span>
                        <span className="text-[10px] font-mono font-semibold tabular-nums text-[#3D200A]/80 dark:text-[#FFD6B0]/80">
                          v{APP_SEMVER}
                        </span>
                      </div>
                      <div className="bg-white dark:bg-[#161920] rounded-[20px] p-5 flex flex-col items-center text-center">
                        <div className="w-16 h-16 rounded-2xl bg-white p-1.5 shadow-md ring-1 ring-slate-900/10 dark:ring-white/15 mb-3 overflow-hidden">
                          <img
                            src="/pwa-192x192.png"
                            alt="SMOSTORY Storyboarder"
                            className="w-full h-full object-contain rounded-xl"
                          />
                        </div>
                        <h3 className="text-lg font-bold tracking-tight text-[#111318] dark:text-[#F3F5F9]">
                          Storyboarder
                        </h3>
                        <p className="text-xs text-[#5B6270] dark:text-[#949CA9] mt-1">
                          Documentary Shot List &amp; Storyboard Studio
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col divide-y divide-[#E2E7EF] dark:divide-[#262B35] border-y border-[#E2E7EF] dark:border-[#262B35]">
                      <div className="py-3 flex items-center justify-between">
                        <span className="text-xs font-medium text-[#5B6270] dark:text-[#949CA9]">Version</span>
                        <span className="text-xs font-mono font-semibold tabular-nums text-[#111318] dark:text-[#F3F5F9]">
                          {APP_SEMVER}
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between">
                        <span className="text-xs font-medium text-[#5B6270] dark:text-[#949CA9]">Build</span>
                        <span className="text-xs font-mono font-semibold tabular-nums text-[#111318] dark:text-[#F3F5F9]">
                          {APP_BUILD_DATE} ({APP_BUILD_CODE})
                        </span>
                      </div>
                      <div className="py-3 flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-[#5B6270] dark:text-[#949CA9] shrink-0">GitHub</span>
                        <a
                          href="https://github.com/SMOSTORY/Storyboard-Smo"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-[#F45E14] dark:text-[#FF7B29] hover:underline inline-flex items-center gap-1 truncate"
                        >
                          <span className="truncate">SMOSTORY/Storyboard-Smo</span>
                          <ExternalLink size={12} className="shrink-0" />
                        </a>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <button
                        onClick={handleForceLatestUpdate}
                        disabled={isUpdatingApp}
                        className="tactile-btn-primary w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw size={14} className={isUpdatingApp ? 'animate-spin' : ''} />
                        <span>{isUpdatingApp ? 'Installing Latest Update...' : 'Force Latest Update'}</span>
                      </button>
                      <p className="text-[11px] text-[#64748B] dark:text-[#848E9F] leading-relaxed">
                        Fetches and installs the newest version immediately—even in installed Mac or iOS web apps. Your saved projects stay untouched.
                      </p>
                    </div>
                  </div>
                </>
              )}

              {sidebarView === 'storyboard-settings' && (
                <div className="flex flex-col h-full">
                  <div className="flex items-center gap-3 px-5 pb-4 border-b border-[#E2E7EF] dark:border-[#262B35] shrink-0">
                    <button
                      onClick={() => setSidebarView('main')}
                      className="tactile-btn p-1.5 rounded-xl cursor-pointer"
                    >
                      <ArrowLeft size={16} />
                    </button>
                    <h2 className="text-base font-bold text-[#111318] dark:text-[#F3F5F9]">Storyboard Settings</h2>
                  </div>
                  <div className="p-5 flex flex-col gap-5 overflow-y-auto custom-scrollbar">
                    <div className="flex flex-col gap-2">
                      <label className="text-xs font-semibold text-[#334155] dark:text-[#DCE2EC]">Font Family</label>
                      <TactileSelect
                        value={state.globalFontFamily || 'Roboto'}
                        onChange={(val) => state.setGlobalFontFamily(val)}
                        ariaLabel="Font Family"
                        fullWidth
                        options={[
                          { value: 'Roboto', label: 'Roboto' },
                          { value: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans' },
                          { value: 'Open Sans', label: 'Open Sans' },
                          { value: 'Lato', label: 'Lato' },
                          { value: 'Montserrat', label: 'Montserrat' },
                        ]}
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-xs font-semibold text-[#334155] dark:text-[#DCE2EC]">Font Size</label>
                      <TactileSelect
                        value={state.globalFontSize || '11px'}
                        onChange={(val) => state.setGlobalFontSize(val)}
                        ariaLabel="Font Size"
                        fullWidth
                        options={[
                          { value: '9px', label: '9px (Small)' },
                          { value: '10px', label: '10px (Normal)' },
                          { value: '11px', label: '11px (Default)' },
                          { value: '12px', label: '12px (Large)' },
                          { value: '13px', label: '13px (Extra Large)' },
                          { value: '14px', label: '14px (Huge)' },
                        ]}
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="text-xs font-semibold text-[#334155] dark:text-[#DCE2EC]">Text Color</label>
                      <div className="tactile-input h-9 flex items-center gap-3 rounded-xl px-3">
                        <input
                          type="color"
                          value={state.globalTextColor || '#bbbbbb'}
                          onChange={(e) => state.setGlobalTextColor(e.target.value)}
                          className="w-6 h-6 p-0 border-0 rounded cursor-pointer bg-transparent shrink-0"
                        />
                        <span className="text-xs font-mono uppercase">{state.globalTextColor || '#BBBBBB'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Export Progress Modal */}
      {exportProgress && (
        <div className="fixed inset-0 z-[150] bg-slate-950/50 dark:bg-black/75 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="tactile-panel rounded-2xl p-7 w-full max-w-sm flex flex-col items-center">
            <div className="tactile-well w-14 h-14 rounded-2xl flex items-center justify-center mb-5">
              <FileDown size={26} className="text-[#F45E14] dark:text-[#FF7B29] animate-bounce" />
            </div>

            <h2 className="text-lg font-bold text-[#111318] dark:text-[#F3F5F9] mb-1.5 text-center">
              Exporting PDF...
            </h2>
            <p className="text-xs text-[#5B6270] dark:text-[#949CA9] mb-6 text-center">
              Please wait while your document is being rendered.
            </p>

            <div className="tactile-well w-full rounded-full h-3 mb-2.5 p-0.5 overflow-hidden">
              <div
                className="bg-gradient-to-r from-[#FF7B29] to-[#F45E14] h-full rounded-full transition-all duration-300 ease-out"
                style={{
                  width: `${exportProgress.total > 0 ? (exportProgress.current / exportProgress.total) * 100 : 0}%`,
                }}
              />
            </div>

            <div className="flex justify-between w-full text-xs font-mono tabular-nums text-[#5B6270] dark:text-[#949CA9]">
              <span>Progress</span>
              <span>
                {exportProgress.current} / {exportProgress.total} pages
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Export Storyboard PDF Modal */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/45 dark:bg-black/65 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="tactile-panel rounded-2xl p-6 w-full max-w-md flex flex-col">
            <h2 className="text-lg font-bold text-[#111318] dark:text-[#F3F5F9] mb-1.5">Export Storyboard PDF</h2>
            <p className="text-sm text-[#5B6270] dark:text-[#949CA9] mb-5 leading-relaxed">
              Choose an export theme. Light mode uses minimal ink and is optimized for printed set copies.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-5">
              <button
                onClick={() => handleExportPdf(true)}
                className="tactile-btn flex flex-col items-center justify-center p-4 rounded-2xl cursor-pointer"
              >
                <div className="w-11 h-11 rounded-full bg-white text-[#111318] border border-[#D5DCE6] flex items-center justify-center mb-2.5 shadow-xs">
                  <Sun size={20} />
                </div>
                <span className="text-sm font-bold text-[#111318] dark:text-[#F3F5F9] mb-0.5">Light (Print)</span>
                <span className="text-[11px] text-[#5B6270] dark:text-[#949CA9] text-center">Clean white paper</span>
              </button>

              <button
                onClick={() => handleExportPdf(false)}
                className="tactile-btn flex flex-col items-center justify-center p-4 rounded-2xl cursor-pointer"
              >
                <div className="w-11 h-11 rounded-full bg-[#12151C] text-[#F3F5F9] border border-[#2C3342] flex items-center justify-center mb-2.5 shadow-xs">
                  <Moon size={20} />
                </div>
                <span className="text-sm font-bold text-[#111318] dark:text-[#F3F5F9] mb-0.5">Dark (Screen)</span>
                <span className="text-[11px] text-[#5B6270] dark:text-[#949CA9] text-center">Ideal for tablets</span>
              </button>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setIsExportModalOpen(false)}
                className="tactile-btn px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save Before New Modal */}
      {isClearModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/45 dark:bg-black/65 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="tactile-panel rounded-2xl p-6 w-full max-w-md flex flex-col">
            <div className="flex items-center gap-3 mb-3.5">
              <div className="w-10 h-10 rounded-xl bg-orange-100/90 dark:bg-orange-500/15 text-[#E54E0B] dark:text-[#FF8538] flex items-center justify-center shrink-0">
                <AlertTriangle size={19} />
              </div>
              <h2 className="text-base font-bold text-[#111318] dark:text-[#F3F5F9]">
                Save current file before starting new?
              </h2>
            </div>
            <p className="text-sm text-[#5B6270] dark:text-[#949CA9] mb-6 leading-relaxed">
              Your current project has unsaved edits. Download a backup file before creating a fresh workspace?
            </p>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                onClick={() => setIsClearModalOpen(false)}
                className="tactile-btn px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  clearState();
                  setIsClearModalOpen(false);
                }}
                className="tactile-btn px-3.5 py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
              >
                Don&apos;t Save
              </button>
              <button
                onClick={() => {
                  handleExportJson();
                  clearState();
                  setIsClearModalOpen(false);
                }}
                className="tactile-btn-primary px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={14} />
                <span>Save &amp; Start New</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unified Import Studio Modal */}
      {isImportModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/45 dark:bg-black/65 flex items-center justify-center p-4 backdrop-blur-xs"
          onClick={() => setIsImportModalOpen(false)}
        >
          <div
            className="tactile-panel rounded-2xl p-6 w-full max-w-xl flex flex-col max-h-[90vh] overflow-y-auto custom-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-[#111318] dark:text-[#F3F5F9] flex items-center gap-2">
                  <Upload size={18} className="text-[#F45E14] dark:text-[#FF7B29]" />
                  Import into Storyboarder
                </h2>
                <p className="text-xs text-[#5B6270] dark:text-[#949CA9] mt-0.5">
                  Choose what you want to bring in — or simply drop any supported file anywhere on the app.
                </p>
              </div>
              <button
                onClick={() => setIsImportModalOpen(false)}
                className="tactile-btn p-1.5 rounded-xl cursor-pointer shrink-0"
              >
                <X size={15} />
              </button>
            </div>

            {/* 3-Way Import Type Selector */}
            <div className="tactile-well p-1 rounded-2xl grid grid-cols-3 gap-1 mb-4">
              {(
                [
                  { id: 'script-doc', label: 'Script Doc', icon: FileText },
                  { id: 'project', label: 'Saved Project', icon: FileJson },
                  { id: 'storyboard-table', label: 'Storyboard Table', icon: LayoutTemplate },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = importMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setImportMode(id);
                      setImportError(null);
                    }}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'tactile-segment-active'
                        : 'text-[#5B6270] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-white'
                    }`}
                  >
                    <Icon size={13} className={active ? 'text-[#F45E14] dark:text-[#FF7B29]' : ''} />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Mode 1: Written Script Document (Word, Apple Pages, PDF, TXT) */}
            {importMode === 'script-doc' && (
              <div className="flex flex-col gap-4">
                <p className="text-xs text-[#475569] dark:text-[#A3ACB9] leading-relaxed">
                  Import a written documentary script from <span className="font-semibold text-[#111318] dark:text-[#F3F5F9]">Word (.docx / .doc), Apple Pages (.pages), PDF, or plain text</span>. It loads directly into the <span className="font-semibold text-[#111318] dark:text-[#F3F5F9]">Shot List</span> studio so you can generate a grouped shot list from it.
                </p>

                <div
                  onClick={() => !isExtractingScriptDoc && scriptFileInputRef.current?.click()}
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
                  className={`tactile-well rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all border-2 border-dashed ${
                    isImportDropActive
                      ? 'border-[#F45E14] scale-[1.01]'
                      : 'border-[#CBD2DE] dark:border-[#343B4A]'
                  }`}
                >
                  <div className="tactile-btn w-12 h-12 rounded-2xl flex items-center justify-center mb-3 text-[#F45E14] dark:text-[#FF7B29]">
                    <FileText size={21} className={isExtractingScriptDoc ? 'animate-pulse' : ''} />
                  </div>
                  <p className="text-sm font-semibold text-[#111318] dark:text-[#F3F5F9] mb-1">
                    {isExtractingScriptDoc
                      ? 'Extracting text from your script...'
                      : 'Drop your Word, Apple Pages, or PDF script here'}
                  </p>
                  <p className="text-xs text-[#5B6270] dark:text-[#949CA9]">
                    Supports .pdf, .docx, .doc, .pages, .rtf, and .txt — or click to browse
                  </p>
                </div>
              </div>
            )}

            {/* Mode 2: Saved Storyboarder Project (.json) */}
            {importMode === 'project' && (
              <div className="flex flex-col gap-4">
                <p className="text-xs text-[#475569] dark:text-[#A3ACB9] leading-relaxed">
                  Restore a saved <span className="font-semibold text-[#111318] dark:text-[#F3F5F9]">Storyboarder project backup (.json)</span> that you previously exported with <span className="font-mono font-semibold">Save &amp; Download (⌘S)</span> — including your Shot List, Storyboard frames, and images.
                </p>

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
                  className={`tactile-well rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all border-2 border-dashed ${
                    isImportDropActive
                      ? 'border-[#F45E14] scale-[1.01]'
                      : 'border-[#CBD2DE] dark:border-[#343B4A]'
                  }`}
                >
                  <div className="tactile-btn w-12 h-12 rounded-2xl flex items-center justify-center mb-3 text-[#F45E14] dark:text-[#FF7B29]">
                    <FileJson size={21} />
                  </div>
                  <p className="text-sm font-semibold text-[#111318] dark:text-[#F3F5F9] mb-1">
                    Drag &amp; drop your exported .json project here
                  </p>
                  <p className="text-xs text-[#5B6270] dark:text-[#949CA9]">
                    or click to choose a saved project file from your device
                  </p>
                </div>
              </div>
            )}

            {/* Mode 3: Structured Storyboard Table (CSV / JSON -> Storyboard Cards) */}
            {importMode === 'storyboard-table' && (
              <div className="flex flex-col gap-3.5">
                <p className="text-xs text-[#475569] dark:text-[#A3ACB9] leading-relaxed">
                  Already have a shot table in a spreadsheet (<span className="font-mono font-semibold">.csv</span>) or formatted by an external AI tool (<span className="font-mono font-semibold">.json</span>)? Use this to <span className="font-semibold text-[#111318] dark:text-[#F3F5F9]">auto-fill Storyboard cards</span> with scenes, descriptions, lenses, and dialogue in one click.
                </p>

                <div className="tactile-well p-3.5 rounded-2xl flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-[#111318] dark:text-[#F3F5F9]">
                        Need a JSON/CSV template for ChatGPT or Gemini?
                      </span>
                      <span className="text-[11px] text-[#5B6270] dark:text-[#949CA9]">
                        Copy this prompt to convert any script into a Storyboarder-ready table.
                      </span>
                    </div>
                    <button
                      onClick={handleCopyGeminiPrompt}
                      className="tactile-btn-ink shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      {promptCopied ? <Check size={13} /> : <Copy size={13} />}
                      <span>{promptCopied ? 'Copied' : 'Copy Prompt'}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPromptPreview(!showPromptPreview)}
                    className="self-start text-[11px] font-semibold text-[#F45E14] dark:text-[#FF7B29] hover:underline cursor-pointer"
                  >
                    {showPromptPreview ? 'Hide prompt template' : 'Preview prompt template'}
                  </button>
                  {showPromptPreview && (
                    <pre className="p-2.5 rounded-xl bg-white dark:bg-[#101319] border border-[#DCE2EC] dark:border-[#262B35] text-[10px] font-mono text-[#334155] dark:text-[#CBD2DF] overflow-x-auto max-h-36 whitespace-pre-wrap custom-scrollbar">
                      {GEMINI_SCRIPT_PROMPT}
                    </pre>
                  )}
                </div>

                <div className="tactile-well flex p-1 rounded-2xl gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStoryboardTableInputTab('file');
                      setImportError(null);
                    }}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      storyboardTableInputTab === 'file'
                        ? 'tactile-segment-active'
                        : 'text-[#5B6270] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-white'
                    }`}
                  >
                    Upload / Drop CSV or JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStoryboardTableInputTab('paste');
                      setImportError(null);
                    }}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      storyboardTableInputTab === 'paste'
                        ? 'tactile-segment-active'
                        : 'text-[#5B6270] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-white'
                    }`}
                  >
                    Paste Table Data
                  </button>
                </div>

                {storyboardTableInputTab === 'file' ? (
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
                    className={`tactile-well rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all border-2 border-dashed ${
                      isImportDropActive
                        ? 'border-[#F45E14] scale-[1.01]'
                        : 'border-[#CBD2DE] dark:border-[#343B4A]'
                    }`}
                  >
                    <div className="tactile-btn w-11 h-11 rounded-xl flex items-center justify-center mb-2.5 text-[#F45E14] dark:text-[#FF7B29]">
                      <Upload size={19} />
                    </div>
                    <p className="text-sm font-semibold text-[#111318] dark:text-[#F3F5F9] mb-1">
                      Drag &amp; drop a .csv or .json shot table
                    </p>
                    <p className="text-xs text-[#5B6270] dark:text-[#949CA9]">
                      or click to browse from your device
                    </p>
                  </div>
                ) : (
                  <textarea
                    rows={6}
                    value={scriptPasteText}
                    onChange={(e) => setScriptPasteText(e.target.value)}
                    onKeyDown={(e) => e.stopPropagation()}
                    placeholder={'Paste your CSV or JSON shot table here...'}
                    className="tactile-input w-full rounded-2xl p-3 text-xs font-mono resize-y"
                  />
                )}
              </div>
            )}

            {importError && (
              <div className="mt-3 px-3.5 py-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs text-red-700 dark:text-red-300">
                {importError}
              </div>
            )}

            <div className="tactile-well mt-4 px-3.5 py-2.5 rounded-xl flex items-start gap-2.5">
              <Info size={14} className="text-[#F45E14] dark:text-[#FF7B29] shrink-0 mt-0.5" />
              <p className="text-xs text-[#5B6270] dark:text-[#949CA9] leading-relaxed">
                <span className="font-semibold text-[#111318] dark:text-[#F3F5F9]">Shortcut:</span> You can drag &amp; drop any script (<span className="font-mono">.pdf, .docx, .doc, .pages, .txt</span>) or project (<span className="font-mono">.json, .csv</span>) anywhere onto the app window—no menu needed.
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="tactile-btn px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              {importMode === 'storyboard-table' && storyboardTableInputTab === 'paste' && (
                <button
                  type="button"
                  onClick={() => importRawText(scriptPasteText, 'import-modal')}
                  disabled={!scriptPasteText.trim()}
                  className="tactile-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
          className="fixed inset-0 z-[160] bg-slate-950/45 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-6 pointer-events-auto"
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
          <div className="tactile-panel border-2 border-dashed border-[#F45E14] rounded-3xl px-10 py-12 max-w-md w-full flex flex-col items-center text-center pointer-events-none">
            <div className="tactile-btn w-14 h-14 rounded-2xl text-[#F45E14] dark:text-[#FF7B29] flex items-center justify-center mb-4">
              <Upload size={28} />
            </div>
            <h2 className="text-lg font-bold text-[#111318] dark:text-[#F3F5F9] mb-1.5">
              Drop to Import
            </h2>
            <p className="text-sm text-[#5B6270] dark:text-[#949CA9] leading-relaxed">
              Drop a script (<span className="font-mono">.pdf, .docx, .doc, .pages, .txt</span>) for Shot List, or a saved project / table (<span className="font-mono">.json, .csv</span>)
            </p>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed safe-toast-bottom left-1/2 -translate-x-1/2 z-[170] pointer-events-none animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div
            className={`tactile-panel px-4 py-2.5 rounded-2xl flex items-center gap-2.5 text-xs font-semibold ${
              toastMessage.type === 'error'
                ? 'border-red-400/70 text-red-700 dark:text-red-300'
                : 'text-[#111318] dark:text-[#F3F5F9]'
            }`}
          >
            {toastMessage.type === 'error' ? (
              <AlertTriangle size={15} className="shrink-0 text-red-600 dark:text-red-400" />
            ) : (
              <CheckCircle2 size={15} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Modal */}
      {isShortcutModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/45 dark:bg-black/65 flex items-center justify-center p-4 backdrop-blur-xs"
          onClick={() => setIsShortcutModalOpen(false)}
        >
          <div
            className="tactile-panel rounded-2xl p-6 w-full max-w-md flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-bold text-[#111318] dark:text-[#F3F5F9] flex items-center gap-2">
                <Keyboard size={18} className="text-[#F45E14] dark:text-[#FF7B29]" />
                Keyboard Shortcuts
              </h2>
              <button
                onClick={() => setIsShortcutModalOpen(false)}
                className="tactile-btn p-1.5 rounded-xl cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {[
                { label: 'Save & Download Project', keys: '⌘S / Ctrl+S' },
                { label: 'Export Current View as PDF', keys: '⌘E / Ctrl+E' },
                { label: 'Toggle View (Shot List / Storyboard)', keys: 'Ctrl+V' },
                { label: 'Preview Storyboard', keys: 'Ctrl+P' },
                { label: 'Show Keyboard Shortcuts', keys: '?' },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-4">
                  <span className="text-xs sm:text-sm text-[#334155] dark:text-[#DCE2EC]">{item.label}</span>
                  <span className="tactile-well text-[11px] font-mono px-2.5 py-1 rounded-lg text-[#1A1E26] dark:text-[#EEF1F6] shrink-0">
                    {item.keys}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setIsShortcutModalOpen(false)}
                className="tactile-btn px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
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
    </>
  );
}
