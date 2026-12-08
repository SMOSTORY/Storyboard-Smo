import React, { useRef, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ImagePlus, GripVertical, ChevronDown, ChevronUp, Trash2, Plus, ChevronRight } from 'lucide-react';
import { Shot, ShotType } from '../types';
import { useStore } from '../store';
import { RichTextEditor } from './RichTextEditor';
import { cn } from '../lib/utils';

interface ShotCardProps {
  key?: string | number;
  shot: Shot;
  index: number;
}

const SHOT_TYPES: ShotType[] = ['ECU', 'CU', 'MS', 'LS', 'ELS'];

export function ShotCard({ shot, index }: ShotCardProps) {
  const { updateShot, deleteShot, addShot, saveHistory } = useStore();
  const [isMetadataExpanded, setIsMetadataExpanded] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: shot.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
    perspective: '1000px'
  };

  const processImageFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1200;
        const MAX_HEIGHT = 1200;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          saveHistory();
          updateShot(shot.id, { image: dataUrl });
        }
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      e.stopPropagation();
      processImageFile(file);
    }
  };

  const handleImageClick = (e: React.MouseEvent) => {
    // Prevent drag from intercepting standard clicks
    fileInputRef.current?.click();
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "relative group/card",
        isDragging && "opacity-50 z-10"
      )}
    >
      <div 
        className="w-full h-full transition-transform duration-500 ease-in-out"
        style={{ 
          transformStyle: 'preserve-3d', 
          transform: isMetadataExpanded ? 'rotateY(180deg)' : 'rotateY(0deg)' 
        }}
      >
        {/* FRONT SIDE */}
        <div 
          className={cn(
            "bg-slate-50/90 dark:bg-[#1E1E1E] border border-slate-200 dark:border-[#333] rounded-sm p-2 flex flex-col w-full h-full",
            isMetadataExpanded && "pointer-events-none"
          )}
          style={{ backfaceVisibility: 'hidden' }}
        >
          {/* Header overlay for dragging action */}
          {!isMetadataExpanded && (
            <>
              <div 
                className={cn(
                  "absolute top-2 right-2 z-20 p-1.5 bg-white dark:bg-[#181818] hover:bg-slate-100 dark:hover:bg-[#2A2A2A] border border-slate-200 dark:border-[#333] hover:border-slate-300 dark:hover:border-[#555] text-slate-500 dark:text-[#888] hover:text-slate-900 dark:hover:text-[#E0E0E0] rounded cursor-grab active:cursor-grabbing shadow-md dark:shadow-lg hide-in-export transition-opacity opacity-0 group-hover/card:opacity-100"
                )}
                {...attributes}
                {...listeners}
              >
                <GripVertical size={13} />
              </div>

              <div className={cn(
                "absolute top-9 right-2 z-20 flex flex-col gap-1 hide-in-export transition-opacity opacity-0 group-hover/card:opacity-100"
              )}>
                <button 
                  onClick={(e) => { e.stopPropagation(); addShot(index + 1); }}
                  className="p-1.5 bg-white dark:bg-[#181818] hover:bg-slate-100 dark:hover:bg-[#2A2A2A] border border-slate-200 dark:border-[#333] hover:border-slate-300 dark:hover:border-[#555] text-slate-500 dark:text-[#888] hover:text-slate-900 dark:hover:text-[#E0E0E0] rounded shadow-md dark:shadow-lg transition-colors pointer-events-auto"
                  title="Add shot after"
                >
                  <Plus size={13} />
                </button>
                <button 
                  onClick={(e) => { e.stopPropagation(); deleteShot(shot.id); }}
                  className="p-1.5 bg-white dark:bg-[#181818] hover:bg-red-50 dark:hover:bg-[#2A2A2A] border border-slate-200 dark:border-[#333] hover:border-red-300 dark:hover:border-[#555] text-slate-500 dark:text-[#888] hover:text-red-600 dark:hover:text-red-400 rounded shadow-md dark:shadow-lg transition-colors pointer-events-auto"
                  title="Delete shot"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </>
          )}

          <div className="flex justify-between items-center mb-1.5">
            <span className="text-[10px] font-mono font-bold tabular-nums bg-slate-200/80 dark:bg-[#222] text-slate-600 dark:text-[#888] px-1.5 rounded text-center inline-block py-0.5 min-w-[60px]">
              SHOT {String(index + 1).padStart(2, '0')}
            </span>
            <input
              type="text"
              placeholder="SCENE LABEL"
              value={shot.sceneNumber}
              onChange={(e) => updateShot(shot.id, { sceneNumber: e.target.value })}
              onFocus={() => saveHistory()}
              onKeyDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className={cn(
                "text-[10px] font-semibold opacity-75 italic text-right bg-transparent border-none focus:outline-none focus:opacity-100 text-slate-800 dark:text-white focus:placeholder-slate-400 dark:focus:placeholder-[#666] w-full ml-2",
                "placeholder-transparent group-hover/card:placeholder-slate-400 dark:group-hover/card:placeholder-[#666]"
              )}
            />
          </div>

          {/* Image Area */}
          <div 
            className={cn(
              "flex-1 md:flex-auto lg:flex-1 aspect-[4/3] sm:aspect-auto min-h-[150px] sm:min-h-[100px] bg-slate-100 dark:bg-[#0F0F0F] rounded mb-1.5 flex flex-col items-center justify-center relative group/image cursor-pointer overflow-hidden",
              shot.image ? "border border-transparent" : "border border-dashed border-slate-300 dark:border-solid dark:border-[#444]"
            )}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={handleImageClick}
          >
            <input 
              type="file" 
              className="hidden" 
              ref={fileInputRef} 
              accept="image/*"
              onChange={handleImageUpload} 
            />
            {shot.image ? (
              <img src={shot.image} alt={`Shot ${index + 1}`} className="absolute inset-0 w-full h-full object-cover" loading="eager" decoding="sync" />
            ) : (
              <div className="text-[10px] text-slate-400 dark:text-[#555] font-medium uppercase text-center leading-tight hide-in-export">
                Drag & Drop Image
              </div>
            )}
            <div className="absolute inset-0 bg-black/0 group-hover/image:bg-black/10 dark:group-hover/image:bg-black/20 transition-colors pointer-events-none" />
          </div>

          <div className="mb-1 flex-1 flex flex-col min-h-[50px] mt-1">
            <RichTextEditor
              value={shot.description}
              onChange={(val) => updateShot(shot.id, { description: val })}
              className="flex-1 text-[9px] leading-tight text-slate-700 dark:text-[#BBB] bg-transparent border-none shadow-none"
            />
          </div>

          {/* Read-only metadata summary */}
          {(shot.metadata.shotType || shot.metadata.focalLength || shot.metadata.cameraMovement || shot.metadata.dialogue) && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 pt-1.5 border-t border-slate-200 dark:border-[#222]">
              {shot.metadata.shotType && <div className="text-[8px] text-slate-700 dark:text-[#A1A1AA]"><span className="text-slate-400 dark:text-[#555] uppercase font-semibold mr-1">Type</span>{shot.metadata.shotType}</div>}
              {shot.metadata.focalLength && <div className="text-[8px] text-slate-700 dark:text-[#A1A1AA]"><span className="text-slate-400 dark:text-[#555] uppercase font-semibold mr-1">Lens</span>{shot.metadata.focalLength}</div>}
              {shot.metadata.cameraMovement && <div className="text-[8px] text-slate-700 dark:text-[#A1A1AA]"><span className="text-slate-400 dark:text-[#555] uppercase font-semibold mr-1">Move</span>{shot.metadata.cameraMovement}</div>}
              {shot.metadata.dialogue && <div className="text-[8px] text-slate-700 dark:text-[#A1A1AA] w-full mt-0.5"><span className="text-slate-400 dark:text-[#555] uppercase font-semibold mr-1">Notes</span><span className="italic">{shot.metadata.dialogue}</span></div>}
            </div>
          )}

          {/* Metadata Toggle */}
          <button 
            onClick={() => setIsMetadataExpanded(true)}
            className={cn(
              "flex items-center justify-center gap-1 text-[9px] text-slate-500 hover:text-slate-800 dark:text-[#666] dark:hover:text-[#999] py-1 mt-auto uppercase tracking-wider font-semibold hide-in-export",
              "opacity-0 group-hover/card:opacity-100"
            )}
          >
            <span>Show Details</span>
            <ChevronRight size={12} />
          </button>
        </div>

        {/* BACK SIDE */}
        <div 
          className={cn(
            "absolute inset-0 bg-slate-50 dark:bg-[#1E1E1E] border border-slate-200 dark:border-[#333] rounded-sm p-3 flex flex-col hide-in-export shadow-xl",
            !isMetadataExpanded && "pointer-events-none"
          )}
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
        >
          <div className="flex justify-between items-center mb-3">
            <span className="text-[10px] font-mono font-bold tabular-nums bg-slate-200/80 dark:bg-[#222] text-slate-600 dark:text-[#888] px-1.5 rounded text-center inline-block py-0.5 min-w-[60px]">
              SHOT {String(index + 1).padStart(2, '0')}
            </span>
            {shot.sceneNumber && (
              <span className="text-[10px] font-semibold opacity-75 italic text-right text-slate-800 dark:text-white ml-2">
                {shot.sceneNumber}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-3 flex-1 overflow-y-auto pr-1 pb-2 custom-scrollbar">
            <div className="flex flex-col">
              <label className="text-[9px] text-slate-500 dark:text-[#888] uppercase font-semibold mb-1 tracking-wider">Shot Type</label>
              <select 
                value={shot.metadata.shotType}
                onChange={(e) => {
                  updateShot(shot.id, { 
                    metadata: { ...shot.metadata, shotType: e.target.value as ShotType } 
                  });
                  saveHistory();
                }}
                onKeyDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="bg-white dark:bg-[#111] border border-slate-300 dark:border-[#333] rounded px-2 py-1.5 text-slate-900 dark:text-[#E0E0E0] outline-none w-full text-[11px] focus:border-slate-500 dark:focus:border-[#555]"
              >
                <option value="">- Select -</option>
                {SHOT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="flex flex-col">
              <label className="text-[9px] text-slate-500 dark:text-[#888] uppercase font-semibold mb-1 tracking-wider">Focal Length</label>
              <input 
                type="text" 
                placeholder="e.g. 50mm"
                value={shot.metadata.focalLength}
                onChange={(e) => updateShot(shot.id, { metadata: { ...shot.metadata, focalLength: e.target.value } })}
                onFocus={() => saveHistory()}
                onKeyDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="bg-white dark:bg-[#111] border border-slate-300 dark:border-[#333] rounded px-2 py-1.5 text-slate-900 dark:text-[#E0E0E0] outline-none w-full text-[11px] focus:border-slate-500 dark:focus:border-[#555] placeholder:text-slate-400 dark:placeholder:text-[#444]"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-[9px] text-slate-500 dark:text-[#888] uppercase font-semibold mb-1 tracking-wider">Camera Movement</label>
              <input 
                type="text" 
                placeholder="e.g. Pan, Tilt, Dolly"
                value={shot.metadata.cameraMovement}
                onChange={(e) => updateShot(shot.id, { metadata: { ...shot.metadata, cameraMovement: e.target.value } })}
                onFocus={() => saveHistory()}
                onKeyDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="bg-white dark:bg-[#111] border border-slate-300 dark:border-[#333] rounded px-2 py-1.5 text-slate-900 dark:text-[#E0E0E0] outline-none w-full text-[11px] focus:border-slate-500 dark:focus:border-[#555] placeholder:text-slate-400 dark:placeholder:text-[#444]"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-[9px] text-slate-500 dark:text-[#888] uppercase font-semibold mb-1 tracking-wider">Dialogue / Notes</label>
              <textarea 
                rows={4}
                placeholder="Actor lines, SFX..."
                value={shot.metadata.dialogue}
                onChange={(e) => updateShot(shot.id, { metadata: { ...shot.metadata, dialogue: e.target.value } })}
                onFocus={() => saveHistory()}
                onKeyDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="bg-white dark:bg-[#111] border border-slate-300 dark:border-[#333] rounded px-2 py-1.5 text-slate-900 dark:text-[#E0E0E0] outline-none w-full text-[11px] focus:border-slate-500 dark:focus:border-[#555] resize-none placeholder:text-slate-400 dark:placeholder:text-[#444]"
              />
            </div>
          </div>

          <button 
            onClick={() => setIsMetadataExpanded(false)}
            className="flex items-center justify-center gap-1 text-[9px] text-slate-500 hover:text-slate-800 dark:text-[#666] dark:hover:text-[#999] py-1 mt-auto uppercase tracking-wider font-semibold border-t border-slate-200 dark:border-[#333] pt-2"
          >
            <ChevronRight size={12} className="rotate-180" />
            <span>Hide Details</span>
          </button>
        </div>
      </div>
    </div>
  );
}

