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
    projectName,
    setProjectName,
    headerCenter,
    setHeaderCenter,
    headerRight,
    setHeaderRight,
    footerLeft,
    setFooterLeft,
    footerCenter,
    setFooterCenter,
    saveHistory,
    addPage,
    deletePage,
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

    return result;
  }, [shots]);

  return (
    <>
      <div className="flex flex-col items-center py-8 sm:py-10 px-4 flex-1 tactile-desk overflow-y-auto w-full relative z-0 custom-scrollbar">
        <div
          className="w-full flex flex-col items-center gap-12"
          style={{ zoom: `${zoomLevel}%` } as React.CSSProperties}
        >
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={shots.map((s) => s.id)} strategy={rectSortingStrategy}>
              {pages.map((pageShots, pageIndex) => (
                <div
                  key={`page-${pageIndex}`}
                  className="board-page tactile-paper group rounded-2xl w-full max-w-[1122px] md:aspect-[1.414] shrink-0 flex flex-col p-4 md:p-6 relative sm:overflow-hidden h-auto md:h-auto gap-4 md:gap-0"
                >
                  {/* DELETE PAGE BUTTON */}
                  <button
                    onClick={() => setPageToDelete(pageIndex)}
                    className="tactile-btn absolute top-4 right-4 z-50 p-2 hover:text-red-600 dark:hover:text-red-400 rounded-xl opacity-0 group-hover:opacity-100 transition-all hide-in-export cursor-pointer pointer-events-auto"
                    title="Delete Page"
                  >
                    <Trash2 size={15} />
                  </button>

                  {/* PAGE HEADER */}
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pb-2 mb-1 shrink-0 border-b border-[#E2E7EF] dark:border-[#262B35]">
                    <div className="col-span-2 md:col-span-1">
                      <input
                        type="text"
                        value={projectName}
                        onChange={(e) => setProjectName(e.target.value)}
                        onFocus={() => saveHistory()}
                        onKeyDown={(e) => e.stopPropagation()}
                        onPointerDown={(e) => e.stopPropagation()}
                        placeholder="Project Name"
                        className="bg-transparent border-none text-sm font-bold text-[#111318] dark:text-[#F3F5F9] focus:outline-none w-full placeholder:text-[#8A93A5] dark:placeholder:text-[#5E6778]"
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
                        className="bg-transparent border-none text-sm text-center font-semibold text-[#334155] dark:text-[#DCE2EC] focus:outline-none w-full opacity-85 placeholder-transparent group-hover:placeholder-[#8A93A5] focus:placeholder-[#8A93A5] dark:group-hover:placeholder-[#5E6778] dark:focus:placeholder-[#5E6778]"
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
                        className="bg-transparent border-none text-sm text-left md:text-right font-semibold text-[#334155] dark:text-[#DCE2EC] focus:outline-none w-full opacity-85 placeholder-transparent group-hover:placeholder-[#8A93A5] focus:placeholder-[#8A93A5] dark:group-hover:placeholder-[#5E6778] dark:focus:placeholder-[#5E6778]"
                      />
                    </div>
                  </div>

                  {/* GRID */}
                  <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 grid-rows-none lg:grid-rows-2 gap-3 py-2 lg:pb-1">
                    {pageShots.map((shot) => {
                      const globalIndex = shots.findIndex((s) => s.id === shot.id);
                      return <ShotCard key={shot.id} shot={shot} index={globalIndex} />;
                    })}

                    {/* Empty placeholders */}
                    {Array.from({ length: 8 - pageShots.length }).map((_, i) => (
                      <button
                        key={`empty-${i}`}
                        onClick={() => {
                          const newIndex = pageIndex * 8 + pageShots.length + i;
                          useStore.getState().addShot(newIndex);
                        }}
                        className="tactile-well opacity-75 hover:opacity-100 rounded-xl p-2 flex flex-col transition-all cursor-pointer text-left"
                      >
                        <div className="text-[10px] font-mono text-[#7B8494] dark:text-[#69717E]">SHOT --</div>
                        <div className="flex-1 flex items-center justify-center text-[24px] text-[#8A93A5] hover:text-[#111318] dark:text-[#5E6778] dark:hover:text-[#F3F5F9] transition-colors">
                          +
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* PAGE FOOTER */}
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pt-1.5 mt-1 shrink-0 border-t border-[#E6EBF2] dark:border-[#242934]">
                    <div className="flex items-center col-span-2 md:col-span-1">
                      <input
                        type="text"
                        value={footerLeft}
                        onChange={(e) => setFooterLeft(e.target.value)}
                        onFocus={() => saveHistory()}
                        placeholder="Footer Left"
                        className="bg-transparent border-none text-[10px] font-medium text-[#5B6270] dark:text-[#949CA9] focus:outline-none outline-none placeholder-transparent group-hover:placeholder-[#8A93A5] focus:placeholder-[#8A93A5] dark:group-hover:placeholder-[#5E6778] dark:focus:placeholder-[#5E6778] w-full"
                      />
                    </div>
                    <div className="hidden md:flex text-center items-center justify-center">
                      <input
                        type="text"
                        value={footerCenter}
                        onChange={(e) => setFooterCenter(e.target.value)}
                        onFocus={() => saveHistory()}
                        placeholder="Footer Center"
                        className="bg-transparent border-none text-[10px] text-center font-medium text-[#5B6270] dark:text-[#949CA9] focus:outline-none outline-none placeholder-transparent group-hover:placeholder-[#8A93A5] focus:placeholder-[#8A93A5] dark:group-hover:placeholder-[#5E6778] dark:focus:placeholder-[#5E6778] w-full max-w-[150px]"
                      />
                    </div>
                    <div className="text-left md:text-right col-span-2 md:col-span-1">
                      <span className="text-[10px] font-mono font-semibold tabular-nums text-[#64748B] dark:text-[#848E9F]">
                        Page {pageIndex + 1} / {pages.length}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </SortableContext>
          </DndContext>

          <button
            onClick={addPage}
            className="tactile-btn mb-10 px-8 py-3 rounded-2xl text-sm font-semibold hide-in-export cursor-pointer"
          >
            + Add Page
          </button>
        </div>
      </div>

      {/* Delete Page Modal */}
      {pageToDelete !== null && (
        <div className="fixed inset-0 z-[200] bg-slate-950/45 dark:bg-black/65 flex items-center justify-center p-4 backdrop-blur-xs hide-in-export">
          <div className="tactile-panel rounded-2xl p-6 w-full max-w-sm flex flex-col pointer-events-auto">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 mb-3.5">
              <div className="p-2 bg-red-100/80 dark:bg-red-500/15 rounded-xl">
                <AlertTriangle size={19} />
              </div>
              <h2 className="text-base font-bold text-[#111318] dark:text-[#F3F5F9]">Delete Page?</h2>
            </div>
            <p className="text-[#5B6270] dark:text-[#949CA9] text-sm mb-6 leading-relaxed">
              Are you sure you want to delete this page? All shots on this page will be permanently removed.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                onClick={() => setPageToDelete(null)}
                className="tactile-btn px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  deletePage(pageToDelete);
                  setPageToDelete(null);
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-sm"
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
