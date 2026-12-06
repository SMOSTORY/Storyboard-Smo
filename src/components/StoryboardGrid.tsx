import React, { useMemo, useState } from 'react';
import { useStore } from '../store';
import { ShotCard } from './ShotCard';
import { Trash2, AlertTriangle } from 'lucide-react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  rectSortingStrategy,
} from '@dnd-kit/sortable';
import { Shot } from '../types';

export function StoryboardGrid() {
  const { 
    shots, 
    zoomLevel,
    reorderShots, 
    projectName, setProjectName,
    headerCenter, setHeaderCenter,
    headerRight, setHeaderRight,
    footerLeft, setFooterLeft,
    footerCenter, setFooterCenter,
    saveHistory,
    addPage,
    deletePage
  } = useStore();

  const [pageToDelete, setPageToDelete] = useState<number | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      const oldIndex = shots.findIndex((s) => s.id === active.id);
      const newIndex = shots.findIndex((s) => s.id === over.id);
      reorderShots(oldIndex, newIndex);
    }
  };

  const pages = useMemo(() => {
    const SHOTS_PER_PAGE = 8;
    const pageCount = Math.max(1, Math.ceil(shots.length / SHOTS_PER_PAGE));
    const result: Shot[][] = [];
    
    for (let i = 0; i < pageCount; i++) {
        result.push(shots.slice(i * SHOTS_PER_PAGE, (i + 1) * SHOTS_PER_PAGE));
    }
    
    // Ensure last page has enough space or is just rendered as-is
    return result;
  }, [shots]);

  return (
    <>
      <div className="flex flex-col items-center py-10 px-4 flex-1 bg-bg-main overflow-y-auto w-full relative z-0">
      <div 
        className="w-full flex flex-col items-center gap-12"
        style={{ zoom: `${zoomLevel}%` } as React.CSSProperties}
      >
        <DndContext 
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext 
            items={shots.map(s => s.id)}
            strategy={rectSortingStrategy}
          >
            {pages.map((pageShots, pageIndex) => (
              <div 
                key={`page-${pageIndex}`}
                className="board-page group bg-white dark:bg-[#252525] shadow-[0_10px_30px_rgba(15,23,42,0.08)] dark:shadow-2xl border border-slate-200/90 dark:border-[#333] w-full max-w-[1122px] md:aspect-[1.414] shrink-0 flex flex-col p-4 md:p-6 relative sm:overflow-hidden h-auto md:h-auto gap-4 md:gap-0"
                // DIN A4 width/height: 297mm x 210mm. Aspect is 1.414.
              >
              {/* DELETE PAGE BUTTON */}
              <button
                onClick={() => setPageToDelete(pageIndex)}
                className="absolute top-4 right-4 z-50 p-2 bg-white dark:bg-[#181818] hover:bg-red-50 dark:hover:bg-red-500/20 border border-slate-200 dark:border-[#333] hover:border-red-300 dark:hover:border-red-500/50 text-slate-500 dark:text-[#888] hover:text-red-600 dark:hover:text-red-400 rounded-lg opacity-0 group-hover:opacity-100 transition-all hide-in-export shadow-md dark:shadow-lg cursor-pointer pointer-events-auto"
                title="Delete Page"
              >
                <Trash2 size={16} />
              </button>

              {/* PAGE HEADER */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pb-1 mb-1 shrink-0">
                <div className="col-span-2 md:col-span-1">
                  <input 
                    type="text" 
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    onFocus={() => saveHistory()}
                    onKeyDown={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    placeholder="Project Name"
                    className="bg-transparent border-none text-sm font-semibold text-slate-900 dark:text-white focus:outline-none w-full underline decoration-slate-300 dark:decoration-[#444] placeholder:text-slate-400 dark:placeholder:text-[#666]"
                  />
                </div>
                <div className="hidden md:block text-center">
                  <input 
                    type="text" 
                    value={headerCenter}
                    onChange={(e) => setHeaderCenter(e.target.value)}
                    onFocus={() => saveHistory()}
                    onKeyDown={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    placeholder="Header Center"
                    className="bg-transparent border-none text-sm text-center font-semibold text-slate-800 dark:text-white focus:outline-none w-full opacity-80 placeholder-transparent group-hover:placeholder-slate-400 focus:placeholder-slate-400 dark:group-hover:placeholder-[#666] dark:focus:placeholder-[#666]"
                  />
                </div>
                <div className="col-span-2 md:col-span-1 text-left md:text-right">
                  <input 
                    type="text" 
                    value={headerRight}
                    onChange={(e) => setHeaderRight(e.target.value)}
                    onFocus={() => saveHistory()}
                    onKeyDown={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    placeholder="Header Right"
                    className="bg-transparent border-none text-sm text-left md:text-right font-semibold text-slate-800 dark:text-white focus:outline-none w-full opacity-80 placeholder-transparent group-hover:placeholder-slate-400 focus:placeholder-slate-400 dark:group-hover:placeholder-[#666] dark:focus:placeholder-[#666]"
                  />
                </div>
              </div>

              {/* GRID */}
              <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 grid-rows-none lg:grid-rows-2 gap-3 pb-4 lg:pb-0">
                {pageShots.map((shot) => {
                  const globalIndex = shots.findIndex(s => s.id === shot.id);
                  return (
                    <ShotCard
                      key={shot.id}
                      shot={shot}
                      index={globalIndex}
                    />
                  );
                })}
                
                {/* Empty placeholders for the rest of the page if incomplete */}
                {Array.from({ length: 8 - pageShots.length }).map((_, i) => (
                  <button 
                    key={`empty-${i}`} 
                    onClick={() => {
                      const newIndex = (pageIndex * 8) + pageShots.length + i;
                      useStore.getState().addShot(newIndex);
                    }}
                    className="bg-slate-50/70 dark:bg-[#1E1E1E] border border-dashed border-slate-300 dark:border-solid dark:border-[#333] hover:border-slate-400 dark:hover:border-[#555] hover:bg-slate-100/80 dark:hover:bg-[#1E1E1E] opacity-70 dark:opacity-40 hover:opacity-100 rounded-sm p-2 flex flex-col transition-all cursor-pointer text-left"
                  >
                     <div className="text-[10px] font-mono text-slate-500 dark:text-[#888]">SHOT --</div>
                     <div className="flex-1 flex items-center justify-center text-[24px] text-slate-400 hover:text-slate-700 dark:text-[#555] dark:hover:text-[#E0E0E0] transition-colors">+</div>
                  </button>
                ))}
              </div>

              {/* PAGE FOOTER */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pt-1 mt-1 shrink-0">
                <div className="flex items-center col-span-2 md:col-span-1">
                  <input 
                    type="text" 
                    value={footerLeft}
                    onChange={(e) => setFooterLeft(e.target.value)}
                    onFocus={() => saveHistory()}
                    placeholder="Footer Left"
                    className="bg-transparent border-none text-[9px] font-semibold text-slate-700 dark:text-white focus:outline-none outline-none placeholder-transparent group-hover:placeholder-slate-400 focus:placeholder-slate-400 dark:group-hover:placeholder-[#666] dark:focus:placeholder-[#666] w-full"
                  />
                </div>
                <div className="hidden md:flex text-center items-center justify-center">
                  <input 
                    type="text" 
                    value={footerCenter}
                    onChange={(e) => setFooterCenter(e.target.value)}
                    onFocus={() => saveHistory()}
                    placeholder="Footer Center"
                    className="bg-transparent border-none text-[9px] text-center font-semibold text-slate-700 dark:text-white focus:outline-none outline-none placeholder-transparent group-hover:placeholder-slate-400 focus:placeholder-slate-400 dark:group-hover:placeholder-[#666] dark:focus:placeholder-[#666] w-full max-w-[150px]"
                  />
                </div>
                <div className="text-left md:text-right col-span-2 md:col-span-1 hidden md:block">
                  <span className="text-[10px] font-mono font-bold tabular-nums text-slate-500 dark:text-[#888] uppercase">PAGE {pageIndex + 1} / {pages.length}</span>
                </div>
                <div className="text-left md:text-right col-span-2 md:hidden">
                  <span className="text-[10px] font-mono font-bold tabular-nums text-slate-500 dark:text-[#888] uppercase">PAGE {pageIndex + 1} / {pages.length}</span>
                </div>
              </div>
            </div>
          ))}
        </SortableContext>
      </DndContext>
      
      <button 
        onClick={addPage}
        className="mb-10 px-8 py-3 bg-white hover:bg-slate-50 dark:bg-[#222] dark:hover:bg-[#333] border border-slate-300 dark:border-[#444] rounded-lg text-sm font-bold text-slate-800 dark:text-white transition-colors hide-in-export shadow-sm dark:shadow-lg"
      >
        + Add Page
      </button>
      </div>
      </div>

      {/* Delete Page Modal */}
      {pageToDelete !== null && (
        <div className="fixed inset-0 z-[200] bg-black/40 dark:bg-black/60 flex items-center justify-center p-4 backdrop-blur-sm hide-in-export">
          <div className="bg-white dark:bg-[#181818] border border-slate-200 dark:border-[#333] rounded-lg shadow-2xl p-6 w-full max-w-sm flex flex-col pointer-events-auto">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 mb-4">
              <div className="p-2 bg-red-50 dark:bg-red-500/10 rounded-full">
                <AlertTriangle size={20} />
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Delete Page?</h2>
            </div>
            <p className="text-slate-600 dark:text-[#AAA] text-sm mb-6 leading-relaxed">
              Are you sure you want to delete this page? All shots on this page will be permanently removed. This action cannot be undone.
            </p>
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setPageToDelete(null)}
                className="px-4 py-2 hover:bg-slate-100 dark:hover:bg-[#222] text-slate-600 dark:text-[#AAA] hover:text-slate-900 dark:hover:text-white rounded text-sm font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  deletePage(pageToDelete);
                  setPageToDelete(null);
                }}
                className="px-4 py-2 bg-red-50 hover:bg-red-100 dark:bg-red-500/20 dark:hover:bg-red-500/30 text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 rounded text-sm font-bold transition-colors border border-red-200 dark:border-red-500/30"
              >
                Delete Page
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
