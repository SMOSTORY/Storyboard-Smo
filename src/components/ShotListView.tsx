import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Upload,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  Clock,
  MapPin,
  Clapperboard,
  Mic,
  Lightbulb,
  Check,
  Plus,
  Trash2,
  Pencil,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileDown,
  LayoutTemplate,
  Briefcase,
  Search,
  AlertCircle,
  FileText,
  X,
  RotateCcw,
} from 'lucide-react';
import { useStore } from '../store';
import {
  DocumentaryShot,
  FootageType,
  ShotPriority,
  ShotType,
  TimeOfDay,
} from '../types';
import {
  exportShotListCsv,
  exportShotListPdf,
  FOOTAGE_TYPE_LABELS,
  PRIORITY_LABELS,
  ShotGroupMode,
  TIME_OF_DAY_META,
} from '../lib/shotListExport';
import { BacklitToggleSwitch, ChromePaperClip, TactileSelect } from './TactileControls';
import {
  extractTextFromScriptFile,
  SCRIPT_DOCUMENT_ACCEPT,
} from '../lib/scriptDocumentImport';

const SAMPLE_DOCUMENTARY_SCRIPT = `Working Title: First Light on the Coast
Format: Short Documentary (Speaker: Jonas — On Camera & Voiceover)

SCENE 1: MORNING ROUTINE (0:00 - 1:10)
[VISUAL / B-ROLL: Early morning mist drifting over the quiet harbor. Fishing boats rocking gently against wooden pilings.]
[AUDIO: Seagulls, gentle water lapping, kettle whistling in a small kitchen.]

JONAS (V.O.):
Before the town wakes up, our day already begins. At 6:30 we make coffee and fry eggs for breakfast while the kids pack their school bags at the kitchen table.

[VISUAL: Close-ups of coffee pouring into chipped mugs, warm toast on the breakfast table, steam rising by a frosted kitchen window.]

SCENE 2: THE MIDDAY RUN (1:10 - 2:30)
[VISUAL: Jonas drives the old pickup truck along the coastal road under bright sun. Stopping at the bustling town market to load crates of fresh produce and hardware supplies.]

JONAS (ON CAMERA — at the market dock):
Around noon the ferry brings everything this peninsula can't produce itself. If you miss the midday shipment, you wait another three days.

[VISUAL: Handheld tracking shots of market vendors weighing fish, hands loading wooden boxes into the truck bed, natural market chatter.]

SCENE 3: GOLDEN HOUR & REFLECTION (2:30 - 3:40)
[VISUAL: Late afternoon golden sunlight stretching across the cliffside trail. Jonas walks slowly with his daughter looking out toward the lighthouse.]

JONAS (V.O.):
People ask if living this far out ever feels lonely. Honestly, some winters test your patience.

SCENE 4: EVENING TABLE (3:40 - 4:30)
[VISUAL: Warm tungsten lamp glowing over the family dining table as evening settles outside. Neighbors arrive carrying a pot of stew for dinner. Laughter, clinking glasses, twilight blue through the window.]

JONAS (ON CAMERA — warm interior):
Then everyone gathers around the table for dinner, the storm rolls past outside, and you remember exactly why you stayed.`;

const TIME_ORDER: TimeOfDay[] = ['morning', 'midday', 'golden-hour', 'evening', 'night', 'flexible'];
const FOOTAGE_TYPES: FootageType[] = ['a-roll', 'b-roll', 'interview', 'nat-sound', 'establishing', 'archival'];
const SHOT_SIZES: ShotType[] = ['ECU', 'CU', 'MS', 'LS', 'ELS'];
const PRIORITIES: ShotPriority[] = ['must-have', 'recommended', 'nice-to-have'];

const TIME_GRADIENT_CLASS: Record<TimeOfDay, string> = {
  morning: 'grad-morning',
  midday: 'grad-midday',
  'golden-hour': 'grad-golden',
  evening: 'grad-evening',
  night: 'grad-night',
  flexible: 'grad-flexible',
};

function TimeIcon({ time, size = 14 }: { time: TimeOfDay; size?: number }) {
  switch (time) {
    case 'morning':
      return <Sunrise size={size} className="text-[#F97316] dark:text-[#FF9847] shrink-0" />;
    case 'midday':
      return <Sun size={size} className="text-[#2563EB] dark:text-[#60A5FA] shrink-0" />;
    case 'golden-hour':
      return <Sunset size={size} className="text-[#EA580C] dark:text-[#FF7B29] shrink-0" />;
    case 'evening':
      return <Moon size={size} className="text-[#6366F1] dark:text-[#A5B4FC] shrink-0" />;
    case 'night':
      return <Moon size={size} className="text-[#475569] dark:text-[#94A3B8] shrink-0" />;
    default:
      return <Clock size={size} className="text-[#64748B] dark:text-[#94A3B8] shrink-0" />;
  }
}

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function ShotListView() {
  const {
    shotList,
    setShotListScript,
    setShotListTitle,
    setGeneratedShotList,
    toggleDocumentaryShotCompleted,
    updateDocumentaryShot,
    addDocumentaryShot,
    deleteDocumentaryShot,
    toggleGearItem,
    clearShotList,
    sendShotListToStoryboard,
  } = useStore();

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStage, setGenerationStage] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isScriptDeckOpen, setIsScriptDeckOpen] = useState(shotList.shots.length === 0);
  const [groupMode, setGroupMode] = useState<ShotGroupMode>('scene');
  const [timeFilter, setTimeFilter] = useState<TimeOfDay | 'all'>('all');
  const [footageFilter, setFootageFilter] = useState<FootageType | 'all'>('all');
  const [unshotOnly, setUnshotOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedShotIds, setExpandedShotIds] = useState<Record<string, boolean>>({});
  const [editingShotId, setEditingShotId] = useState<string | null>(null);
  const [isGearDrawerOpen, setIsGearDrawerOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isExtractingFile, setIsExtractingFile] = useState(false);

  const scriptFileInputRef = useRef<HTMLInputElement>(null);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  useEffect(() => {
    const handleGlobalScriptImported = (e: Event) => {
      const custom = e as CustomEvent<{ fileName?: string }>;
      setIsScriptDeckOpen(true);
      setErrorMessage(null);
      if (custom.detail?.fileName) {
        showNotice(`Loaded script from "${custom.detail.fileName}". Ready to generate shot list.`);
      }
    };
    window.addEventListener('smostory:script-imported', handleGlobalScriptImported);
    return () => window.removeEventListener('smostory:script-imported', handleGlobalScriptImported);
  }, []);

  const handleScriptFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsExtractingFile(true);
    setErrorMessage(null);
    try {
      const content = await extractTextFromScriptFile(file);
      setShotListScript(content);
      showNotice(`Loaded script from "${file.name}".`);
    } catch (err: any) {
      setErrorMessage(err?.message || `Could not read "${file.name}".`);
    } finally {
      setIsExtractingFile(false);
    }
  };

  const handleGenerate = async () => {
    if (!shotList.script.trim() || isGenerating) return;
    setIsGenerating(true);
    setErrorMessage(null);
    setGenerationStage(0);

    const stageTimer1 = window.setTimeout(() => setGenerationStage(1), 2200);
    const stageTimer2 = window.setTimeout(() => setGenerationStage(2), 5200);

    try {
      const response = await fetch('/api/shotlist/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: shotList.script,
          projectTitle: shotList.title || undefined,
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || `Server returned status ${response.status}.`);
      }

      setGeneratedShotList({
        title: data.projectTitle || shotList.title || 'Documentary Shot List',
        summary: data.summary || '',
        detectedLanguage: data.detectedLanguage || 'en',
        shots: data.shots || [],
        gearChecklist: data.gearChecklist || [],
        productionTips: data.productionTips || [],
      });

      setIsScriptDeckOpen(false);
      setTimeFilter('all');
      setFootageFilter('all');
      setUnshotOnly(false);
      setSearchQuery('');
      showNotice(`Generated ${data.shots?.length || 0} documentary shots.`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not generate shot list. Please try again.');
    } finally {
      window.clearTimeout(stageTimer1);
      window.clearTimeout(stageTimer2);
      setIsGenerating(false);
    }
  };

  const stats = useMemo(() => {
    const all = shotList.shots || [];
    const captured = all.filter((s) => s.completed).length;
    const scenes = new Set(all.map((s) => s.scene.trim()).filter(Boolean)).size;
    const locations = new Set(all.map((s) => s.location.trim()).filter(Boolean)).size;
    const totalMinutes = all.reduce((acc, s) => acc + (Number(s.estimatedMinutes) || 0), 0);
    const timeCounts: Record<TimeOfDay, number> = {
      morning: 0,
      midday: 0,
      'golden-hour': 0,
      evening: 0,
      night: 0,
      flexible: 0,
    };
    all.forEach((s) => {
      if (timeCounts[s.timeOfDay] !== undefined) {
        timeCounts[s.timeOfDay] += 1;
      }
    });
    return { total: all.length, captured, scenes, locations, totalMinutes, timeCounts };
  }, [shotList.shots]);

  const filteredShots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (shotList.shots || []).filter((s) => {
      if (timeFilter !== 'all' && s.timeOfDay !== timeFilter) return false;
      if (footageFilter !== 'all' && s.footageType !== footageFilter) return false;
      if (unshotOnly && s.completed) return false;
      if (q) {
        const haystack = [
          s.shotNumber,
          s.scene,
          s.location,
          s.description,
          s.timeOfDayReason,
          s.audioNotes,
          s.lightingNotes,
          s.scriptExcerpt,
          ...(s.equipment || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [shotList.shots, timeFilter, footageFilter, unshotOnly, searchQuery]);

  const groupedShots = useMemo(() => {
    const map = new Map<string, { key: string; label: string; order: number; shots: DocumentaryShot[] }>();

    filteredShots.forEach((shot) => {
      let key = '';
      let label = '';
      let order = 0;

      if (groupMode === 'scene') {
        key = shot.scene || 'Untitled Scene';
        label = key;
        order = shot.sceneOrder || 999;
      } else if (groupMode === 'location') {
        key = shot.location || 'Location TBD';
        label = key;
        order = 0;
      } else {
        key = shot.timeOfDay;
        const meta = TIME_OF_DAY_META[shot.timeOfDay];
        label = `${meta.label} (${meta.window})`;
        order = meta.order;
      }

      const existing = map.get(key);
      if (existing) {
        existing.shots.push(shot);
      } else {
        map.set(key, { key, label, order, shots: [shot] });
      }
    });

    const groups = Array.from(map.values());
    if (groupMode === 'scene' || groupMode === 'time') {
      groups.sort((a, b) => a.order - b.order);
    } else {
      groups.sort((a, b) => b.shots.length - a.shots.length || a.label.localeCompare(b.label));
    }

    return groups.map((g) => {
      const done = g.shots.filter((s) => s.completed).length;
      const mins = g.shots.reduce((acc, s) => acc + (Number(s.estimatedMinutes) || 0), 0);
      const timeSummary = Array.from(new Set(g.shots.map((s) => TIME_OF_DAY_META[s.timeOfDay].label))).join(', ');
      const subtitle =
        groupMode === 'location'
          ? `${done}/${g.shots.length} captured · ${timeSummary} · ${formatDuration(mins)}`
          : `${done}/${g.shots.length} captured · ${formatDuration(mins)}`;
      return { ...g, subtitle, mins, done };
    });
  }, [filteredShots, groupMode]);

  const toggleExpand = (id: string) => {
    setExpandedShotIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSendToStoryboard = () => {
    const count = sendShotListToStoryboard();
    if (count > 0) {
      showNotice(`Transferred ${count} shots to Storyboard.`);
    }
  };

  const generationStages = [
    'Reading scenes & dialogue cues…',
    'Grouping locations & inferring morning / midday / evening light…',
    'Adding audio, lenses, priority & field gear checklist…',
  ];

  const hasShots = stats.total > 0;
  const progressPct = stats.total > 0 ? Math.round((stats.captured / stats.total) * 100) : 0;

  return (
    <div className="flex-1 overflow-y-auto tactile-desk custom-scrollbar relative">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 flex flex-col gap-7">
        {/* Status Notice */}
        {statusNotice && (
          <div className="tactile-panel rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-sm text-[#111318] dark:text-[#F3F5F9]">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.55)] shrink-0" />
              <span className="font-semibold text-xs sm:text-sm">{statusNotice}</span>
            </div>
            <button
              onClick={() => setStatusNotice(null)}
              className="text-[#64748B] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-white cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* SCRIPT INPUT DECK — Clipped Cold-Pressed Paper Sheet (Ref #1) */}
        {(isScriptDeckOpen || !hasShots) && (
          <div className="pt-6">
            <section className="tactile-paper-sheet rounded-[24px] px-5 pb-6 pt-3 sm:px-8 sm:pb-7 flex flex-col gap-5">
              {/* Realistic Brushed-Chrome Paper Clip */}
              <ChromePaperClip className="-mt-11 mb-0.5" />

              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111318] dark:text-[#F3F5F9]">
                    Script to Documentary Shot List
                  </h1>
                  <p className="text-sm text-[#5B6270] dark:text-[#949CA9] mt-1 max-w-2xl leading-relaxed">
                    Paste your documentary script in any language. Shots are grouped by scene and location with automatic morning, midday, golden hour, and evening light cues.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShotListScript(SAMPLE_DOCUMENTARY_SCRIPT);
                      setErrorMessage(null);
                    }}
                    className="tactile-btn px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileText size={14} />
                    <span>Load Sample</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => scriptFileInputRef.current?.click()}
                    disabled={isExtractingFile}
                    className="tactile-btn px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    title="Import script from Word (.docx/.doc), Apple Pages (.pages), PDF, or text"
                  >
                    <Upload size={14} className={isExtractingFile ? 'animate-pulse' : ''} />
                    <span>{isExtractingFile ? 'Reading...' : 'Import Script'}</span>
                  </button>
                  <input
                    ref={scriptFileInputRef}
                    type="file"
                    accept={SCRIPT_DOCUMENT_ACCEPT}
                    className="hidden"
                    onChange={handleScriptFileUpload}
                  />
                  {hasShots && (
                    <button
                      type="button"
                      onClick={() => setIsScriptDeckOpen(false)}
                      className="tactile-btn p-1.5 rounded-xl cursor-pointer"
                      title="Collapse script editor"
                    >
                      <ChevronUp size={16} />
                    </button>
                  )}
                </div>
              </div>

              {/* Ruled Stationery Paper Well */}
              <div className="tactile-well rounded-2xl p-1.5">
                <textarea
                  rows={hasShots ? 8 : 11}
                  value={shotList.script}
                  onChange={(e) => setShotListScript(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="Paste your documentary script here, or drag & drop a Word (.docx/.doc), Apple Pages (.pages), or PDF file anywhere on the app...&#10;&#10;Tip: Mention routines, meals, lighting, or locations (e.g. breakfast at the kitchen table, midday market run, sunset over the ridge, dinner with neighbors) to infer optimal shooting windows."
                  className="tactile-lined-paper w-full rounded-xl px-4 py-3 text-sm text-[#111318] dark:text-[#EEF1F6] placeholder:text-[#8A93A5] dark:placeholder:text-[#5B6475] focus:outline-none resize-y font-sans custom-scrollbar border border-[#E2E7EF] dark:border-[#242934]"
                />
              </div>

              {errorMessage && (
                <div className="rounded-xl px-4 py-3 bg-red-50/90 dark:bg-red-950/40 border border-red-300/80 dark:border-red-800/60 text-sm text-red-800 dark:text-red-300 flex items-start gap-2.5">
                  <AlertCircle size={17} className="shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="text-xs font-mono tabular-nums text-[#64748B] dark:text-[#848E9F]">
                  {shotList.script.trim()
                    ? `${shotList.script.trim().split(/\s+/).length} words · ${shotList.script.length.toLocaleString()} chars`
                    : 'Supports PDF, Word (.docx/.doc), Apple Pages (.pages) & drag-and-drop anywhere'}
                </div>

                <div className="flex items-center gap-2.5">
                  {shotList.script.trim() && !isGenerating && (
                    <button
                      type="button"
                      onClick={() => setShotListScript('')}
                      className="tactile-btn px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Clear Text
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={isGenerating || shotList.script.trim().length < 20}
                    className="tactile-btn-primary px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <Sparkles size={16} className={isGenerating ? 'animate-spin' : ''} />
                    <span>
                      {isGenerating
                        ? generationStages[generationStage]
                        : hasShots
                        ? 'Regenerate Shot List'
                        : 'Generate Shot List'}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* POPULATED PRODUCTION WORKSPACE */}
        {hasShots && (
          <>
            {/* Luminous Modern Gradient Folder Card (Inspired by Ref #4) */}
            <section className="luminous-folder-shell rounded-[26px] p-[2px] overflow-hidden">
              {/* Radiant Folder Crown Header */}
              <div className="px-5 sm:px-7 pt-3.5 pb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col">
                  <span className="text-[13px] font-bold tracking-tight text-[#1E130A] dark:text-[#FFF4EB]">
                    Production Folder
                  </span>
                  <span className="text-[11px] font-mono tabular-nums font-medium text-[#47250B]/85 dark:text-[#FFBA82]/85">
                    {stats.scenes} scenes · {stats.locations} locations · {formatDuration(stats.totalMinutes)} field time
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isScriptDeckOpen && (
                    <button
                      type="button"
                      onClick={() => setIsScriptDeckOpen(true)}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer bg-white/30 hover:bg-white/45 dark:bg-white/10 dark:hover:bg-white/18 text-[#1E130A] dark:text-[#FFF4EB] border border-white/40 dark:border-white/15 backdrop-blur-md transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]"
                    >
                      <FileText size={13} />
                      <span>Edit Script</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsGearDrawerOpen((v) => !v)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer backdrop-blur-md transition-all border ${
                      isGearDrawerOpen
                        ? 'bg-[#111318] text-white border-[#111318] dark:bg-[#FF7B29] dark:border-[#FFA366] shadow-sm'
                        : 'bg-white/30 hover:bg-white/45 dark:bg-white/10 dark:hover:bg-white/18 text-[#1E130A] dark:text-[#FFF4EB] border-white/40 dark:border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]'
                    }`}
                  >
                    <Briefcase size={13} />
                    <span>Gear &amp; Tips</span>
                  </button>
                </div>
              </div>

              {/* Nested Crisp Paper Body Card */}
              <div className="bg-white dark:bg-[#161920] rounded-[24px] p-5 sm:p-6 flex flex-col gap-5 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] dark:shadow-[0_-8px_28px_rgba(0,0,0,0.45)]">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <input
                      type="text"
                      value={shotList.title}
                      onChange={(e) => setShotListTitle(e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder="Documentary Title"
                      className="w-full bg-transparent text-xl sm:text-2xl font-bold tracking-tight text-[#111318] dark:text-[#F3F5F9] focus:outline-none border-b border-transparent focus:border-[#F45E14] pb-0.5"
                    />
                    {shotList.summary && (
                      <p className="text-sm text-[#5B6270] dark:text-[#949CA9] mt-1.5 leading-relaxed max-w-3xl">
                        {shotList.summary}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => exportShotListCsv(shotList.title, shotList.shots)}
                      className="tactile-btn px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      title="Export Shot List as CSV spreadsheet"
                    >
                      <FileSpreadsheet size={14} />
                      <span>CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        exportShotListPdf(
                          shotList.title,
                          shotList.summary,
                          groupedShots,
                          groupMode,
                          shotList.gearChecklist
                        )
                      }
                      className="tactile-btn px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      title="Export printable A4 field checklist PDF"
                    >
                      <FileDown size={14} />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSendToStoryboard}
                      className="tactile-btn-primary px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      title="Convert this shot list into Storyboard frames"
                    >
                      <LayoutTemplate size={14} />
                      <span>Send to Storyboard</span>
                    </button>
                  </div>
                </div>

                <div className="tactile-divider" />

                {/* Clean Unboxed Production Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 items-center">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs font-medium text-[#5B6270] dark:text-[#949CA9]">Captured</span>
                      <span className="text-sm font-mono font-semibold tabular-nums text-[#111318] dark:text-[#F3F5F9]">
                        {stats.captured} / {stats.total}
                      </span>
                    </div>
                    <div className="tactile-well h-2.5 rounded-full p-0.5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#FF7B29] via-[#F96815] to-[#10B981] transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col">
                    <span className="text-xs font-medium text-[#5B6270] dark:text-[#949CA9]">Scenes</span>
                    <span className="text-lg font-mono font-semibold tabular-nums text-[#111318] dark:text-[#F3F5F9]">
                      {stats.scenes}
                    </span>
                  </div>

                  <div className="flex flex-col">
                    <span className="text-xs font-medium text-[#5B6270] dark:text-[#949CA9]">Locations</span>
                    <span className="text-lg font-mono font-semibold tabular-nums text-[#111318] dark:text-[#F3F5F9]">
                      {stats.locations}
                    </span>
                  </div>

                  <div className="flex flex-col">
                    <span className="text-xs font-medium text-[#5B6270] dark:text-[#949CA9]">Est. Field Time</span>
                    <span className="text-lg font-mono font-semibold tabular-nums text-[#111318] dark:text-[#F3F5F9]">
                      {formatDuration(stats.totalMinutes)}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Collapsible Field Gear & Logistics Drawer */}
            {isGearDrawerOpen && (
              <section className="tactile-paper-sheet rounded-[22px] p-5 sm:p-6 flex flex-col gap-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Briefcase size={17} className="text-[#F45E14] dark:text-[#FF7B29]" />
                    <h2 className="text-base font-bold text-[#111318] dark:text-[#F3F5F9]">
                      Field Gear Checklist &amp; Shoot-Day Logistics
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsGearDrawerOpen(false)}
                    className="tactile-btn p-1.5 rounded-xl cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                </div>

                {shotList.gearChecklist.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                    {shotList.gearChecklist.map((group) => (
                      <div key={group.category} className="flex flex-col gap-2">
                        <h3 className="text-xs font-semibold text-[#5B6270] dark:text-[#949CA9] pb-1.5 border-b border-[#E2E7EF] dark:border-[#262B35]">
                          {group.category}
                        </h3>
                        <ul className="flex flex-col gap-1.5">
                          {group.items.map((item) => {
                            const key = `${group.category}::${item}`;
                            const checked = !!shotList.checkedGear[key];
                            return (
                              <li key={key}>
                                <button
                                  type="button"
                                  onClick={() => toggleGearItem(key)}
                                  className="w-full text-left flex items-start gap-2.5 py-0.5 text-xs text-[#1E2430] dark:text-[#DCE2EC] cursor-pointer group"
                                >
                                  <span
                                    className={`mt-0.5 w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                                      checked ? 'tactile-check-checked' : 'tactile-check'
                                    }`}
                                  >
                                    {checked && <Check size={10} strokeWidth={3} />}
                                  </span>
                                  <span className={checked ? 'line-through opacity-50' : ''}>{item}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}

                {shotList.productionTips.length > 0 && (
                  <div className="pt-2">
                    <div className="tactile-divider mb-4" />
                    <h3 className="text-xs font-semibold text-[#5B6270] dark:text-[#949CA9] mb-2.5">
                      Shoot-Day Scheduling Recommendations
                    </h3>
                    <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs text-[#2E3545] dark:text-[#CBD2DF] leading-relaxed">
                      {shotList.productionTips.map((tip, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="font-mono text-[11px] font-semibold text-[#F45E14] dark:text-[#FF7B29] mt-0.5 tabular-nums">
                            0{idx + 1}
                          </span>
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {/* Grouping & Filtering Control Bar */}
            <section className="flex flex-col gap-3.5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* Mechanical 3-way Group Selector */}
                <div className="tactile-well p-1 rounded-2xl inline-flex items-center gap-1 self-start">
                  {(
                    [
                      { id: 'scene', label: 'By Scene', icon: Clapperboard },
                      { id: 'location', label: 'By Location', icon: MapPin },
                      { id: 'time', label: 'By Time of Day', icon: Sunrise },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => {
                    const active = groupMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setGroupMode(id)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                          active
                            ? 'tactile-segment-active'
                            : 'text-[#5B6270] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-[#F3F5F9]'
                        }`}
                      >
                        <Icon size={13} className={active ? 'text-[#F45E14] dark:text-[#FF7B29]' : ''} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Search + Footage Filter + Backlit Unshot Switch + Circular Add Button */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative flex-1 sm:flex-initial min-w-[190px]">
                    <Search
                      size={14}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7B8494] dark:text-[#69717E] pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder="Filter shots, audio, location..."
                      className="tactile-input w-full h-9 pl-9 pr-3.5 rounded-xl text-xs"
                    />
                  </div>

                  <TactileSelect<FootageType | 'all'>
                    value={footageFilter}
                    onChange={(val) => setFootageFilter(val)}
                    ariaLabel="Filter by footage type"
                    options={[
                      { value: 'all', label: 'All Footage' },
                      ...FOOTAGE_TYPES.map((ft) => ({
                        value: ft,
                        label: FOOTAGE_TYPE_LABELS[ft],
                      })),
                    ]}
                  />

                  <div className="px-1">
                    <BacklitToggleSwitch
                      checked={unshotOnly}
                      onChange={() => setUnshotOnly((v) => !v)}
                      label="Unshot only"
                      onText="ON"
                      offText="ALL"
                      ariaLabel="Toggle unshot shots only"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => addDocumentaryShot()}
                    className="tactile-btn w-9 h-9 rounded-full flex items-center justify-center cursor-pointer text-[#111318] dark:text-[#F3F5F9]"
                    title="Add new shot"
                    aria-label="Add new shot"
                  >
                    <Plus size={16} strokeWidth={2.2} />
                  </button>
                </div>
              </div>

              {/* Time-of-Day Filter Strip */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTimeFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    timeFilter === 'all'
                      ? 'tactile-btn-ink'
                      : 'tactile-btn text-[#5B6270] dark:text-[#949CA9]'
                  }`}
                >
                  All Times <span className="font-mono tabular-nums ml-1 opacity-75">{stats.total}</span>
                </button>
                {TIME_ORDER.filter((t) => stats.timeCounts[t] > 0).map((timeKey) => {
                  const active = timeFilter === timeKey;
                  return (
                    <button
                      key={timeKey}
                      type="button"
                      onClick={() => setTimeFilter(active ? 'all' : timeKey)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                        active ? 'tactile-btn-ink' : 'tactile-btn'
                      }`}
                    >
                      <TimeIcon time={timeKey} size={13} />
                      <span>{TIME_OF_DAY_META[timeKey].label}</span>
                      <span className="font-mono tabular-nums opacity-70">{stats.timeCounts[timeKey]}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Grouped Shot Production Paper Sheets */}
            {groupedShots.length === 0 ? (
              <div className="tactile-paper-sheet rounded-[22px] p-10 text-center flex flex-col items-center gap-3">
                <p className="text-sm font-semibold text-[#111318] dark:text-[#F3F5F9]">
                  No shots match your current filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTimeFilter('all');
                    setFootageFilter('all');
                    setUnshotOnly(false);
                    setSearchQuery('');
                  }}
                  className="tactile-btn px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>Reset Filters</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-6 pb-8">
                {groupedShots.map((group) => {
                  const topBarClass =
                    groupMode === 'time'
                      ? TIME_GRADIENT_CLASS[group.key as TimeOfDay] || 'grad-flexible'
                      : groupMode === 'location'
                      ? 'bg-gradient-to-r from-[#3B82F6] via-[#60A5FA] to-[#93C5FD]/40'
                      : 'bg-gradient-to-r from-[#FF6A1A] via-[#FF9940] to-[#FFD26B]/40';

                  return (
                    <section key={group.key} className="tactile-paper-sheet rounded-[22px] overflow-hidden">
                      {/* Sleek Atmospheric Top Edge Strip */}
                      <div className={`h-[3px] w-full ${topBarClass}`} />

                      {/* Crisp Paper Sheet Header */}
                      <div className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 bg-[#F8FAFC]/90 dark:bg-[#1B1F28]/90 border-b border-[#E2E7EF] dark:border-[#262B35]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {groupMode === 'location' && (
                            <MapPin size={15} className="text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                          )}
                          {groupMode === 'scene' && (
                            <Clapperboard size={15} className="text-[#F45E14] dark:text-[#FF7B29] shrink-0" />
                          )}
                          {groupMode === 'time' && <TimeIcon time={group.key as TimeOfDay} size={15} />}
                          <h2 className="text-sm sm:text-base font-bold text-[#111318] dark:text-[#F3F5F9] truncate">
                            {group.label}
                          </h2>
                        </div>
                        <span className="text-xs font-mono tabular-nums text-[#64748B] dark:text-[#949CA9] shrink-0">
                          {group.subtitle}
                        </span>
                      </div>

                      {/* Ruled Paper Shot Rows */}
                      <div className="divide-y divide-[#E6EBF2] dark:divide-[#242934]">
                        {group.shots.map((shot) => {
                          const isExpanded = !!expandedShotIds[shot.id];
                          const isEditing = editingShotId === shot.id;

                          return (
                            <div
                              key={shot.id}
                              className={`px-4 sm:px-5 py-4 transition-colors ${
                                shot.completed
                                  ? 'bg-[#F5F7FA]/75 dark:bg-[#13161D]/65'
                                  : 'hover:bg-[#F8FAFC]/70 dark:hover:bg-white/[0.02]'
                              }`}
                            >
                              {isEditing ? (
                                <ShotInlineEditor
                                  shot={shot}
                                  onSave={(updates) => {
                                    updateDocumentaryShot(shot.id, updates);
                                    setEditingShotId(null);
                                  }}
                                  onCancel={() => setEditingShotId(null)}
                                />
                              ) : (
                                <div className="flex items-start gap-3.5">
                                  {/* Circular Tactile Check Button (Ref #4 & #3) */}
                                  <button
                                    type="button"
                                    onClick={() => toggleDocumentaryShotCompleted(shot.id)}
                                    className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
                                      shot.completed ? 'tactile-check-checked' : 'tactile-check'
                                    }`}
                                    title={shot.completed ? 'Mark as not yet shot' : 'Mark shot as captured'}
                                    aria-label={`Mark shot ${shot.shotNumber} captured`}
                                  >
                                    {shot.completed && <Check size={13} strokeWidth={3} />}
                                  </button>

                                  {/* Shot Number */}
                                  <span className="mt-1 font-mono text-xs font-semibold tabular-nums text-[#7B8494] dark:text-[#7F8899] w-7 shrink-0">
                                    #{shot.shotNumber}
                                  </span>

                                  {/* Main Shot Content */}
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between gap-3">
                                      <p
                                        className={`text-sm font-semibold leading-snug ${
                                          shot.completed
                                            ? 'line-through text-[#8A93A5] dark:text-[#667080]'
                                            : 'text-[#111318] dark:text-[#F3F5F9]'
                                        }`}
                                      >
                                        {shot.description}
                                      </p>

                                      <div className="flex items-center gap-1 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => toggleExpand(shot.id)}
                                          className="tactile-btn p-1.5 rounded-lg cursor-pointer"
                                          title={
                                            isExpanded
                                              ? 'Hide audio & lighting details'
                                              : 'Show audio, lighting & script cue'
                                          }
                                        >
                                          {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setEditingShotId(shot.id)}
                                          className="tactile-btn p-1.5 rounded-lg cursor-pointer"
                                          title="Edit shot"
                                        >
                                          <Pencil size={13} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => deleteDocumentaryShot(shot.id)}
                                          className="tactile-btn p-1.5 rounded-lg hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                                          title="Delete shot"
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      </div>
                                    </div>

                                    {/* Clean Typographic Metadata Line */}
                                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5B6270] dark:text-[#949CA9]">
                                      <span className="inline-flex items-center gap-1 font-medium text-[#1E2430] dark:text-[#E2E8F0]">
                                        <TimeIcon time={shot.timeOfDay} size={13} />
                                        <span>{TIME_OF_DAY_META[shot.timeOfDay].label}</span>
                                        {shot.timeOfDayReason && (
                                          <span className="font-normal text-[#64748B] dark:text-[#848E9F]">
                                            ({shot.timeOfDayReason})
                                          </span>
                                        )}
                                      </span>

                                      <span className="opacity-35">·</span>

                                      {groupMode !== 'location' && (
                                        <>
                                          <span className="inline-flex items-center gap-1">
                                            <MapPin size={12} className="opacity-70 shrink-0" />
                                            <span>{shot.location}</span>
                                          </span>
                                          <span className="opacity-35">·</span>
                                        </>
                                      )}

                                      {groupMode !== 'scene' && (
                                        <>
                                          <span>{shot.scene}</span>
                                          <span className="opacity-35">·</span>
                                        </>
                                      )}

                                      <span className="font-medium text-[#1E2430] dark:text-[#DCE2EC]">
                                        {FOOTAGE_TYPE_LABELS[shot.footageType] || shot.footageType}
                                      </span>

                                      <span className="opacity-35">·</span>

                                      <span className="font-mono text-[11px] tabular-nums">
                                        {[shot.shotSize, shot.focalLength, shot.cameraMovement]
                                          .filter(Boolean)
                                          .join(' / ')}
                                      </span>

                                      <span className="opacity-35">·</span>

                                      <span
                                        className={`font-semibold ${
                                          shot.priority === 'must-have'
                                            ? 'text-[#E54E0B] dark:text-[#FF8538]'
                                            : 'text-[#64748B] dark:text-[#8E96A6]'
                                        }`}
                                      >
                                        {PRIORITY_LABELS[shot.priority]}
                                      </span>

                                      <span className="opacity-35">·</span>

                                      <span className="font-mono text-[11px] tabular-nums">
                                        {shot.estimatedMinutes}m
                                      </span>
                                    </div>

                                    {/* Compact Audio Line Always Scannable + Full Details When Expanded */}
                                    {!isExpanded && shot.audioNotes && (
                                      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#8B93A3]">
                                        <Mic size={12} className="shrink-0 opacity-75" />
                                        <span className="truncate">{shot.audioNotes}</span>
                                      </div>
                                    )}

                                    {isExpanded && (
                                      <div className="mt-3 pt-3 border-t border-[#E6EBF2] dark:border-[#262B35] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                        <div className="flex items-start gap-2 text-[#334155] dark:text-[#CBD2DF]">
                                          <Mic
                                            size={13}
                                            className="mt-0.5 text-[#F45E14] dark:text-[#FF7B29] shrink-0"
                                          />
                                          <div>
                                            <span className="font-semibold text-[#111318] dark:text-[#F3F5F9]">
                                              Audio:{' '}
                                            </span>
                                            <span>{shot.audioNotes || 'Natural ambient sound'}</span>
                                          </div>
                                        </div>

                                        <div className="flex items-start gap-2 text-[#334155] dark:text-[#CBD2DF]">
                                          <Lightbulb
                                            size={13}
                                            className="mt-0.5 text-[#F45E14] dark:text-[#FF7B29] shrink-0"
                                          />
                                          <div>
                                            <span className="font-semibold text-[#111318] dark:text-[#F3F5F9]">
                                              Lighting:{' '}
                                            </span>
                                            <span>{shot.lightingNotes || 'Available natural light'}</span>
                                          </div>
                                        </div>

                                        {shot.equipment && shot.equipment.length > 0 && (
                                          <div className="sm:col-span-2 text-[#475569] dark:text-[#A3ACB9]">
                                            <span className="font-semibold text-[#111318] dark:text-[#F3F5F9]">
                                              Gear:{' '}
                                            </span>
                                            <span>{shot.equipment.join(' · ')}</span>
                                          </div>
                                        )}

                                        {shot.scriptExcerpt && (
                                          <div className="sm:col-span-2 italic text-[#64748B] dark:text-[#8E96A6]">
                                            “{shot.scriptExcerpt}”
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}

                {/* Subtle Reset Shot List Footer */}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      clearShotList();
                      setIsScriptDeckOpen(true);
                    }}
                    className="tactile-btn px-3.5 py-1.5 rounded-xl text-xs font-medium text-[#5B6270] dark:text-[#949CA9] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                  >
                    Clear Shot List
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ShotInlineEditor({
  shot,
  onSave,
  onCancel,
}: {
  shot: DocumentaryShot;
  onSave: (updates: Partial<DocumentaryShot>) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState({
    scene: shot.scene,
    location: shot.location,
    timeOfDay: shot.timeOfDay,
    timeOfDayReason: shot.timeOfDayReason,
    footageType: shot.footageType,
    shotSize: shot.shotSize,
    focalLength: shot.focalLength,
    cameraMovement: shot.cameraMovement,
    priority: shot.priority,
    estimatedMinutes: shot.estimatedMinutes,
    description: shot.description,
    audioNotes: shot.audioNotes,
    lightingNotes: shot.lightingNotes,
    equipmentText: (shot.equipment || []).join(', '),
  });

  return (
    <div className="flex flex-col gap-3" onKeyDown={(e) => e.stopPropagation()}>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Scene</label>
          <input
            type="text"
            value={draft.scene}
            onChange={(e) => setDraft({ ...draft, scene: e.target.value })}
            className="tactile-input h-9 px-3 rounded-xl text-xs"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Location</label>
          <input
            type="text"
            value={draft.location}
            onChange={(e) => setDraft({ ...draft, location: e.target.value })}
            className="tactile-input h-9 px-3 rounded-xl text-xs"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Time of Day</label>
          <TactileSelect<TimeOfDay>
            value={draft.timeOfDay}
            onChange={(val) => setDraft({ ...draft, timeOfDay: val })}
            ariaLabel="Time of Day"
            fullWidth
            options={TIME_ORDER.map((t) => ({
              value: t,
              label: TIME_OF_DAY_META[t].label,
            }))}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Time Cue</label>
          <input
            type="text"
            value={draft.timeOfDayReason}
            onChange={(e) => setDraft({ ...draft, timeOfDayReason: e.target.value })}
            placeholder="e.g. Mentions breakfast"
            className="tactile-input h-9 px-3 rounded-xl text-xs"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Visual Description</label>
        <textarea
          rows={2}
          value={draft.description}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          className="tactile-input px-3 py-2 rounded-xl text-xs resize-y"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Footage</label>
          <TactileSelect<FootageType>
            value={draft.footageType}
            onChange={(val) => setDraft({ ...draft, footageType: val })}
            ariaLabel="Footage type"
            fullWidth
            options={FOOTAGE_TYPES.map((ft) => ({
              value: ft,
              label: FOOTAGE_TYPE_LABELS[ft],
            }))}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Shot Size</label>
          <TactileSelect<ShotType>
            value={draft.shotSize}
            onChange={(val) => setDraft({ ...draft, shotSize: val })}
            ariaLabel="Shot size"
            fullWidth
            options={SHOT_SIZES.map((sz) => ({
              value: sz,
              label: sz,
            }))}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Lens</label>
          <input
            type="text"
            value={draft.focalLength}
            onChange={(e) => setDraft({ ...draft, focalLength: e.target.value })}
            className="tactile-input h-9 px-2.5 rounded-xl text-xs"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Movement</label>
          <input
            type="text"
            value={draft.cameraMovement}
            onChange={(e) => setDraft({ ...draft, cameraMovement: e.target.value })}
            className="tactile-input h-9 px-2.5 rounded-xl text-xs"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Priority</label>
          <TactileSelect<ShotPriority>
            value={draft.priority}
            onChange={(val) => setDraft({ ...draft, priority: val })}
            ariaLabel="Shot priority"
            fullWidth
            options={PRIORITIES.map((p) => ({
              value: p,
              label: PRIORITY_LABELS[p],
            }))}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Est. Min</label>
          <input
            type="number"
            min={1}
            max={240}
            value={draft.estimatedMinutes}
            onChange={(e) => setDraft({ ...draft, estimatedMinutes: Math.max(1, Number(e.target.value) || 5) })}
            className="tactile-input h-9 px-2.5 rounded-xl text-xs font-mono tabular-nums"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Audio Notes</label>
          <input
            type="text"
            value={draft.audioNotes}
            onChange={(e) => setDraft({ ...draft, audioNotes: e.target.value })}
            className="tactile-input h-9 px-3 rounded-xl text-xs"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Lighting Notes</label>
          <input
            type="text"
            value={draft.lightingNotes}
            onChange={(e) => setDraft({ ...draft, lightingNotes: e.target.value })}
            className="tactile-input h-9 px-3 rounded-xl text-xs"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-[#5B6270] dark:text-[#949CA9]">Gear (comma separated)</label>
          <input
            type="text"
            value={draft.equipmentText}
            onChange={(e) => setDraft({ ...draft, equipmentText: e.target.value })}
            className="tactile-input h-9 px-3 rounded-xl text-xs"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="tactile-btn px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() =>
            onSave({
              scene: draft.scene.trim() || 'Scene 1',
              location: draft.location.trim() || 'Location TBD',
              timeOfDay: draft.timeOfDay,
              timeOfDayReason: draft.timeOfDayReason.trim(),
              footageType: draft.footageType,
              shotSize: draft.shotSize,
              focalLength: draft.focalLength.trim(),
              cameraMovement: draft.cameraMovement.trim(),
              priority: draft.priority,
              estimatedMinutes: draft.estimatedMinutes,
              description: draft.description.trim(),
              audioNotes: draft.audioNotes.trim(),
              lightingNotes: draft.lightingNotes.trim(),
              equipment: draft.equipmentText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          className="tactile-btn-primary px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
        >
          Save Shot
        </button>
      </div>
    </div>
  );
}
