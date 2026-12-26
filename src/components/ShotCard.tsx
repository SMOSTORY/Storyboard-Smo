import React, { useRef, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Trash2, Plus, ChevronRight, Play } from 'lucide-react';
import { Shot, ShotType } from '../types';
import { useStore } from '../store';
import { RichTextEditor } from './RichTextEditor';
import { TactileSelect } from './TactileControls';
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
    perspective: '1000px',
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

  const handleImageClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      data-shot-index={index}
      className={cn('relative group/card', isDragging && 'opacity-50 z-10')}
    >
      <div
        className="w-full h-full transition-transform duration-500 ease-in-out"
        style={{
          transformStyle: 'preserve-3d',
          transform: isMetadataExpanded ? 'rotateY(180deg)' : 'rotateY(0deg)',
        }}
      >
        {/* FRONT SIDE */}
        <div
          aria-hidden={isMetadataExpanded}
          className={cn(
            'bg-[#F8FAFC] dark:bg-[#14171E] border border-[#DCE2EC] dark:border-[#282E3A] shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] rounded-xl p-2 flex flex-col w-full h-full transition-[opacity,visibility] duration-150 delay-150',
            isMetadataExpanded ? 'opacity-0 invisible pointer-events-none' : 'opacity-100 visible'
          )}
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(0deg)',
          }}
        >
          {/* Hover Controls */}
          {!isMetadataExpanded && (
            <>
              <div
                className="tactile-btn absolute top-2 right-2 z-20 p-1.5 rounded-lg cursor-grab active:cursor-grabbing hide-in-export transition-opacity opacity-0 group-hover/card:opacity-100"
                {...attributes}
                {...listeners}
              >
                <GripVertical size={12} />
              </div>

              <div className="absolute top-9 right-2 z-20 flex flex-col gap-1 hide-in-export transition-opacity opacity-0 group-hover/card:opacity-100">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    addShot(index + 1);
                  }}
                  className="tactile-btn p-1.5 rounded-lg pointer-events-auto cursor-pointer"
                  title="Add shot after"
                >
                  <Plus size={12} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteShot(shot.id);
                  }}
                  className="tactile-btn p-1.5 rounded-lg hover:text-red-600 dark:hover:text-red-400 pointer-events-auto cursor-pointer"
                  title="Delete shot"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </>
          )}

          <div className="flex justify-between items-center mb-1.5 gap-1">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-mono font-semibold tabular-nums text-[#64748B] dark:text-[#8E96A6]">
                SHOT {String(index + 1).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  window.dispatchEvent(new CustomEvent('smostory:open-preview', { detail: { index } }));
                }}
                onPointerDown={(e) => e.stopPropagation()}
                className="tactile-btn p-1 rounded-md text-[#5B6270] hover:text-[#F45E14] dark:text-[#949CA9] dark:hover:text-[#FF7B29] opacity-80 sm:opacity-0 sm:group-hover/card:opacity-100 focus:opacity-100 transition-opacity hide-in-export cursor-pointer flex items-center justify-center"
                title={`Preview from Shot ${String(index + 1).padStart(2, '0')}`}
                aria-label={`Preview from Shot ${String(index + 1).padStart(2, '0')}`}
              >
                <Play size={10} className="fill-current" />
              </button>
            </div>
            <input
              type="text"
              placeholder="Scene label"
              value={shot.sceneNumber}
              onChange={(e) => updateShot(shot.id, { sceneNumber: e.target.value })}
              onFocus={() => saveHistory()}
              onKeyDown={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className={cn(
                'text-[10px] font-medium italic text-right bg-transparent border-none focus:outline-none text-[#334155] dark:text-[#DCE2EC] focus:placeholder-[#8A93A5] dark:focus:placeholder-[#5E6778] w-full ml-1 truncate',
                'placeholder-transparent group-hover/card:placeholder-[#8A93A5] dark:group-hover/card:placeholder-[#5E6778]'
              )}
            />
          </div>

          {/* Image Well */}
          <div
            className={cn(
              'tactile-well flex-1 md:flex-auto lg:flex-1 aspect-[4/3] sm:aspect-auto min-h-[150px] sm:min-h-[100px] rounded-lg mb-1.5 flex flex-col items-center justify-center relative group/image cursor-pointer overflow-hidden',
              shot.image && 'border-transparent'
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
              <img
                src={shot.image}
                alt={`Shot ${index + 1}`}
                className="absolute inset-0 w-full h-full object-cover"
                loading="eager"
                decoding="sync"
              />
            ) : (
              <div className="text-[10px] text-[#7B8494] dark:text-[#69717E] font-medium text-center leading-tight hide-in-export px-2">
                Drop or click image
              </div>
            )}
            <div className="absolute inset-0 bg-black/0 group-hover/image:bg-black/10 dark:group-hover/image:bg-black/20 transition-colors pointer-events-none" />
          </div>

          <div className="mb-1 flex-1 flex flex-col min-h-[50px] mt-0.5">
            <RichTextEditor
              value={shot.description}
              onChange={(val) => updateShot(shot.id, { description: val })}
              className="flex-1 text-[9px] leading-tight text-[#1E2430] dark:text-[#CBD2DF] bg-transparent border-none shadow-none"
            />
          </div>

          {/* Clean Read-only metadata summary */}
          {(shot.metadata.shotType || shot.metadata.focalLength || shot.metadata.cameraMovement || shot.metadata.dialogue) && (
            <div className="flex flex-wrap gap-x-2 gap-y-0.5 mt-1 pt-1.5 border-t border-[#E2E7EF] dark:border-[#242934] text-[8.5px] text-[#5B6270] dark:text-[#949CA9]">
              {[shot.metadata.shotType, shot.metadata.focalLength, shot.metadata.cameraMovement]
                .filter(Boolean)
                .length > 0 && (
                <div className="font-mono tabular-nums text-[#334155] dark:text-[#CBD2DF]">
                  {[shot.metadata.shotType, shot.metadata.focalLength, shot.metadata.cameraMovement]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}
              {shot.metadata.dialogue && (
                <div className="w-full italic text-[#64748B] dark:text-[#8E96A6] line-clamp-2">
                  {shot.metadata.dialogue}
                </div>
              )}
            </div>
          )}

          {/* Metadata Toggle */}
          <button
            onClick={() => {
              if (document.activeElement instanceof HTMLElement) {
                document.activeElement.blur();
              }
              setIsMetadataExpanded(true);
            }}
            className="flex items-center justify-center gap-1 text-[9px] text-[#64748B] hover:text-[#111318] dark:text-[#848E9F] dark:hover:text-[#F3F5F9] py-1 mt-auto font-semibold hide-in-export opacity-0 group-hover/card:opacity-100 transition-opacity cursor-pointer"
          >
            <span>Shot Details</span>
            <ChevronRight size={11} />
          </button>
        </div>

        {/* BACK SIDE */}
        <div
          aria-hidden={!isMetadataExpanded}
          className={cn(
            'tactile-panel absolute inset-0 rounded-xl p-3 flex flex-col hide-in-export transition-[opacity,visibility] duration-150 delay-150',
            isMetadataExpanded ? 'opacity-100 visible z-10' : 'opacity-0 invisible pointer-events-none'
          )}
          style={{
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            transform: 'rotateY(180deg) translateZ(1px)',
          }}
        >
          <div className="flex justify-between items-center mb-2.5 pb-1.5 border-b border-[#E2E7EF] dark:border-[#262B35]">
            <span className="text-[10px] font-mono font-semibold tabular-nums text-[#64748B] dark:text-[#8E96A6]">
              SHOT {String(index + 1).padStart(2, '0')}
            </span>
            {shot.sceneNumber && (
              <span className="text-[10px] font-medium italic text-right text-[#334155] dark:text-[#DCE2EC] ml-2 truncate">
                {shot.sceneNumber}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-2.5 flex-1 overflow-y-auto pr-1 pb-2 custom-scrollbar">
            <div className="flex flex-col">
              <label className="text-[10px] text-[#5B6270] dark:text-[#949CA9] font-semibold mb-1">Shot Type</label>
              <TactileSelect<ShotType>
                value={shot.metadata.shotType}
                onChange={(val) => {
                  updateShot(shot.id, {
                    metadata: { ...shot.metadata, shotType: val },
                  });
                  saveHistory();
                }}
                ariaLabel="Shot Type"
                size="sm"
                fullWidth
                options={[
                  { value: '', label: '— Select —' },
                  ...SHOT_TYPES.map((t) => ({ value: t, label: t })),
                ]}
              />
            </div>
            <div className="flex flex-col">
              <label className="text-[10px] text-[#5B6270] dark:text-[#949CA9] font-semibold mb-1">Focal Length</label>
              <input
                type="text"
                placeholder="e.g. 50mm"
                value={shot.metadata.focalLength}
                onChange={(e) => updateShot(shot.id, { metadata: { ...shot.metadata, focalLength: e.target.value } })}
                onFocus={() => saveHistory()}
                onKeyDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="tactile-input rounded-lg px-2 py-1 w-full text-[11px]"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-[10px] text-[#5B6270] dark:text-[#949CA9] font-semibold mb-1">Camera Movement</label>
              <input
                type="text"
                placeholder="e.g. Pan, Tilt, Handheld"
                value={shot.metadata.cameraMovement}
                onChange={(e) => updateShot(shot.id, { metadata: { ...shot.metadata, cameraMovement: e.target.value } })}
                onFocus={() => saveHistory()}
                onKeyDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="tactile-input rounded-lg px-2 py-1 w-full text-[11px]"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-[10px] text-[#5B6270] dark:text-[#949CA9] font-semibold mb-1">Dialogue / Audio Notes</label>
              <textarea
                rows={3}
                placeholder="Actor lines, audio notes..."
                value={shot.metadata.dialogue}
                onChange={(e) => updateShot(shot.id, { metadata: { ...shot.metadata, dialogue: e.target.value } })}
                onFocus={() => saveHistory()}
                onKeyDown={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                className="tactile-input rounded-lg px-2 py-1 w-full text-[11px] resize-none"
              />
            </div>
          </div>

          <button
            onClick={() => setIsMetadataExpanded(false)}
            className="flex items-center justify-center gap-1 text-[10px] text-[#5B6270] hover:text-[#111318] dark:text-[#949CA9] dark:hover:text-[#F3F5F9] py-1 mt-auto font-semibold border-t border-[#E2E7EF] dark:border-[#262B35] pt-2 cursor-pointer"
          >
            <ChevronRight size={11} className="rotate-180" />
            <span>Back to Frame</span>
          </button>
        </div>
      </div>
    </div>
  );
}
