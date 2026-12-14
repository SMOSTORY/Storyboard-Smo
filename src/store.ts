import { create } from 'zustand';
import { persist, StateStorage, createJSONStorage } from 'zustand/middleware';
import { get, set, del } from 'idb-keyval';
import { v4 as uuidv4 } from 'uuid';
import {
  DocumentaryShot,
  GearCategory,
  Shot,
  ShotListStateData,
  StoryboardState,
  ThemeMode,
  ViewMode,
} from './types';

// Custom storage object for idb-keyval
const storage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    return (await get(name)) || null;
  },
  setItem: async (name: string, value: string): Promise<void> => {
    await set(name, value);
  },
  removeItem: async (name: string): Promise<void> => {
    await del(name);
  },
};

interface State extends StoryboardState {
  past: StoryboardState[];
  future: StoryboardState[];
}

export interface StoryboardActions {
  saveHistory: () => void;
  setProjectName: (name: string) => void;
  setProjectVersion: (version: string) => void;
  setZoomLevel: (zoom: number) => void;
  setTheme: (theme: ThemeMode) => void;
  setHeaderCenter: (text: string) => void;
  setHeaderRight: (text: string) => void;
  setFooterLeft: (text: string) => void;
  setFooterCenter: (text: string) => void;
  setGlobalFontFamily: (font: string) => void;
  setGlobalTextColor: (color: string) => void;
  setGlobalFontSize: (size: string) => void;

  setCurrentView: (view: ViewMode) => void;

  addShot: (index: number) => void;
  addPage: () => void;
  deletePage: (pageIndex: number) => void;
  updateShot: (id: string, updates: Partial<Shot>) => void;
  deleteShot: (id: string) => void;
  reorderShots: (startIndex: number, endIndex: number) => void;

  // Documentary Shot List Actions
  setShotListScript: (script: string) => void;
  setShotListTitle: (title: string) => void;
  setGeneratedShotList: (payload: {
    title: string;
    summary: string;
    detectedLanguage: string;
    shots: Omit<DocumentaryShot, 'id' | 'completed'>[];
    gearChecklist: GearCategory[];
    productionTips: string[];
  }) => void;
  toggleDocumentaryShotCompleted: (id: string) => void;
  updateDocumentaryShot: (id: string, updates: Partial<DocumentaryShot>) => void;
  addDocumentaryShot: (shot?: Partial<DocumentaryShot>) => void;
  deleteDocumentaryShot: (id: string) => void;
  toggleGearItem: (key: string) => void;
  clearShotList: () => void;
  sendShotListToStoryboard: () => number;

  importState: (state: StoryboardState) => void;
  clearState: () => void;

  undo: () => void;
  redo: () => void;
}

type Store = State & StoryboardActions;

export const createEmptyShot = (): Shot => ({
  id: uuidv4(),
  image: null,
  sceneNumber: '',
  description: '',
  metadata: {
    shotType: '',
    cameraMovement: '',
    focalLength: '',
    dialogue: '',
  },
});

export const createEmptyShotList = (): ShotListStateData => ({
  script: '',
  title: '',
  summary: '',
  detectedLanguage: 'en',
  shots: [],
  gearChecklist: [],
  checkedGear: {},
  productionTips: [],
  lastGeneratedAt: null,
});

declare const __APP_SEMVER__: string;
declare const __APP_BUILD_DATE__: string;
declare const __APP_BUILD_CODE__: string;

export const APP_SEMVER = typeof __APP_SEMVER__ !== 'undefined' ? __APP_SEMVER__ : '2.1.0';
export const APP_BUILD_DATE = typeof __APP_BUILD_DATE__ !== 'undefined' ? __APP_BUILD_DATE__ : '2026.12.14';
export const APP_BUILD_CODE = typeof __APP_BUILD_CODE__ !== 'undefined' ? __APP_BUILD_CODE__ : '0000';
export const APP_VERSION = `${APP_SEMVER}+${APP_BUILD_DATE}`;

const defaultState: StoryboardState = {
  projectName: 'Project Name',
  projectVersion: APP_VERSION,
  zoomLevel: 100,
  headerCenter: '',
  headerRight: '',
  footerLeft: '',
  footerCenter: '',
  globalFontFamily: 'Roboto',
  globalTextColor: '#BBBBBB',
  globalFontSize: '11px',
  shots: Array.from({ length: 8 }).map(createEmptyShot),
  shotList: createEmptyShotList(),
  currentView: 'shotlist',
  theme: 'system',
};

const extractState = (state: State): StoryboardState => ({
  projectName: state.projectName,
  projectVersion: state.projectVersion,
  zoomLevel: state.zoomLevel,
  headerCenter: state.headerCenter,
  headerRight: state.headerRight,
  footerLeft: state.footerLeft,
  footerCenter: state.footerCenter,
  globalFontFamily: state.globalFontFamily,
  globalTextColor: state.globalTextColor,
  globalFontSize: state.globalFontSize,
  shots: state.shots,
  shotList: state.shotList || createEmptyShotList(),
  currentView: state.currentView,
  theme: state.theme,
});

const TIME_LABELS: Record<string, string> = {
  morning: 'Morning',
  midday: 'Midday',
  'golden-hour': 'Golden Hour',
  evening: 'Evening',
  night: 'Night',
  flexible: 'Flexible',
};

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...defaultState,
      past: [],
      future: [],

      saveHistory: () => {
        const current = extractState(get());
        set((state) => {
          if (state.past.length > 0) {
            const lastPast = state.past[state.past.length - 1];
            if (JSON.stringify(lastPast) === JSON.stringify(current)) {
              return {};
            }
          }
          return {
            past: [...state.past.slice(-49), current],
            future: [],
          };
        });
      },

      setProjectName: (projectName) => set({ projectName }),
      setProjectVersion: (projectVersion) => set({ projectVersion }),
      setZoomLevel: (zoomLevel) => set({ zoomLevel }),
      setTheme: (theme) => set({ theme }),
      setHeaderCenter: (headerCenter) => set({ headerCenter }),
      setHeaderRight: (headerRight) => set({ headerRight }),
      setFooterLeft: (footerLeft) => set({ footerLeft }),
      setFooterCenter: (footerCenter) => set({ footerCenter }),
      setGlobalFontFamily: (globalFontFamily) => set({ globalFontFamily }),
      setGlobalTextColor: (globalTextColor) => set({ globalTextColor }),
      setGlobalFontSize: (globalFontSize) => set({ globalFontSize }),

      setCurrentView: (currentView) => set({ currentView }),

      addShot: (index) => {
        get().saveHistory();
        set((state) => {
          const newShots = [...state.shots];
          newShots.splice(index, 0, createEmptyShot());
          return { shots: newShots };
        });
      },

      addPage: () => {
        get().saveHistory();
        set((state) => {
          const newShots = [...state.shots, ...Array.from({ length: 8 }).map(createEmptyShot)];
          return { shots: newShots };
        });
      },

      deletePage: (pageIndex) => {
        get().saveHistory();
        set((state) => {
          const newShots = [...state.shots];
          newShots.splice(pageIndex * 8, 8);
          if (newShots.length === 0) {
            newShots.push(...Array.from({ length: 8 }).map(createEmptyShot));
          }
          return { shots: newShots };
        });
      },

      updateShot: (id, updates) => {
        set((state) => ({
          shots: state.shots.map((shot) => (shot.id === id ? { ...shot, ...updates } : shot)),
        }));
      },

      deleteShot: (id) => {
        get().saveHistory();
        set((state) => ({
          shots: state.shots.filter((shot) => shot.id !== id),
        }));
      },

      reorderShots: (startIndex, endIndex) => {
        get().saveHistory();
        set((state) => {
          const result = Array.from(state.shots);
          const [removed] = result.splice(startIndex, 1);
          result.splice(endIndex, 0, removed);
          return { shots: result };
        });
      },

      setShotListScript: (script) =>
        set((state) => ({
          shotList: { ...(state.shotList || createEmptyShotList()), script },
        })),

      setShotListTitle: (title) =>
        set((state) => ({
          shotList: { ...(state.shotList || createEmptyShotList()), title },
        })),

      setGeneratedShotList: (payload) => {
        get().saveHistory();
        const mappedShots: DocumentaryShot[] = payload.shots.map((s, idx) => ({
          ...s,
          id: uuidv4(),
          shotNumber: s.shotNumber || String(idx + 1).padStart(2, '0'),
          equipment: Array.isArray(s.equipment) ? s.equipment : [],
          estimatedMinutes: Number(s.estimatedMinutes) > 0 ? Number(s.estimatedMinutes) : 15,
          completed: false,
        }));
        set((state) => {
          const currentProjectName = state.projectName;
          const shouldUpdateProjectName =
            (!currentProjectName || currentProjectName === 'Project Name') && payload.title?.trim();
          return {
            projectName: shouldUpdateProjectName ? payload.title.trim() : currentProjectName,
            shotList: {
              ...(state.shotList || createEmptyShotList()),
              title: payload.title || state.shotList?.title || 'Documentary Shot List',
              summary: payload.summary || '',
              detectedLanguage: payload.detectedLanguage || 'en',
              shots: mappedShots,
              gearChecklist: payload.gearChecklist || [],
              checkedGear: {},
              productionTips: payload.productionTips || [],
              lastGeneratedAt: new Date().toISOString(),
            },
          };
        });
      },

      toggleDocumentaryShotCompleted: (id) =>
        set((state) => ({
          shotList: {
            ...(state.shotList || createEmptyShotList()),
            shots: (state.shotList?.shots || []).map((s) =>
              s.id === id ? { ...s, completed: !s.completed } : s
            ),
          },
        })),

      updateDocumentaryShot: (id, updates) =>
        set((state) => ({
          shotList: {
            ...(state.shotList || createEmptyShotList()),
            shots: (state.shotList?.shots || []).map((s) =>
              s.id === id ? { ...s, ...updates } : s
            ),
          },
        })),

      addDocumentaryShot: (partial) => {
        get().saveHistory();
        set((state) => {
          const currentList = state.shotList || createEmptyShotList();
          const nextNum = String(currentList.shots.length + 1).padStart(2, '0');
          const lastShot = currentList.shots[currentList.shots.length - 1];
          const newShot: DocumentaryShot = {
            id: uuidv4(),
            shotNumber: nextNum,
            scene: partial?.scene || lastShot?.scene || 'Scene 1',
            sceneOrder: partial?.sceneOrder ?? lastShot?.sceneOrder ?? 1,
            location: partial?.location || lastShot?.location || 'Location TBD',
            timeOfDay: partial?.timeOfDay || 'flexible',
            timeOfDayReason: partial?.timeOfDayReason || 'Manual entry',
            footageType: partial?.footageType || 'b-roll',
            shotSize: partial?.shotSize || 'MS',
            focalLength: partial?.focalLength || '35mm',
            cameraMovement: partial?.cameraMovement || 'Handheld',
            description: partial?.description || 'Describe visual action and framing...',
            audioNotes: partial?.audioNotes || 'Natural ambient sound',
            lightingNotes: partial?.lightingNotes || 'Natural available light',
            equipment: partial?.equipment || [],
            priority: partial?.priority || 'recommended',
            estimatedMinutes: partial?.estimatedMinutes ?? 15,
            scriptExcerpt: partial?.scriptExcerpt || '',
            completed: false,
          };
          return {
            shotList: {
              ...currentList,
              shots: [...currentList.shots, newShot],
            },
          };
        });
      },

      deleteDocumentaryShot: (id) => {
        get().saveHistory();
        set((state) => {
          const currentList = state.shotList || createEmptyShotList();
          const remaining = currentList.shots
            .filter((s) => s.id !== id)
            .map((s, idx) => ({ ...s, shotNumber: String(idx + 1).padStart(2, '0') }));
          return {
            shotList: {
              ...currentList,
              shots: remaining,
            },
          };
        });
      },

      toggleGearItem: (key) =>
        set((state) => {
          const currentList = state.shotList || createEmptyShotList();
          const checkedGear = { ...(currentList.checkedGear || {}) };
          checkedGear[key] = !checkedGear[key];
          return {
            shotList: {
              ...currentList,
              checkedGear,
            },
          };
        }),

      clearShotList: () => {
        get().saveHistory();
        set({ shotList: createEmptyShotList() });
      },

      sendShotListToStoryboard: () => {
        const state = get();
        const docShots = state.shotList?.shots || [];
        if (docShots.length === 0) return 0;

        get().saveHistory();
        const converted: Shot[] = docShots.map((d) => {
          const timeTag = TIME_LABELS[d.timeOfDay] || d.timeOfDay;
          const sceneHeader = `${d.scene} · ${d.location} (${timeTag})`;
          const notesParts = [
            d.audioNotes ? `Audio: ${d.audioNotes}` : '',
            d.lightingNotes ? `Light: ${d.lightingNotes}` : '',
            d.scriptExcerpt ? `"${d.scriptExcerpt}"` : '',
          ].filter(Boolean);

          return {
            id: uuidv4(),
            image: null,
            sceneNumber: sceneHeader,
            description: d.description,
            metadata: {
              shotType: d.shotSize || '',
              cameraMovement: d.cameraMovement || '',
              focalLength: d.focalLength || '',
              dialogue: notesParts.join(' | '),
            },
          };
        });

        const paddedLength = Math.max(8, Math.ceil(converted.length / 8) * 8);
        while (converted.length < paddedLength) {
          converted.push(createEmptyShot());
        }

        set({
          projectName: state.shotList.title?.trim() || state.projectName,
          shots: converted,
          currentView: 'storyboard',
        });
        return docShots.length;
      },

      importState: (newState) => {
        get().saveHistory();
        set({
          ...newState,
          shotList: newState.shotList || get().shotList || createEmptyShotList(),
          projectVersion: APP_VERSION,
        });
      },

      clearState: () => {
        const { theme, currentView } = get();
        get().saveHistory();
        set({
          ...defaultState,
          theme,
          currentView,
          shots: Array.from({ length: 8 }).map(createEmptyShot),
          shotList: createEmptyShotList(),
        });
      },

      undo: () => {
        const state = get();
        if (state.past.length === 0) return;

        const previous = state.past[state.past.length - 1];
        const newPast = state.past.slice(0, -1);
        const current = extractState(state);

        set({
          ...previous,
          past: newPast,
          future: [current, ...state.future],
        });
      },

      redo: () => {
        const state = get();
        if (state.future.length === 0) return;

        const next = state.future[0];
        const newFuture = state.future.slice(1);
        const current = extractState(state);

        set({
          ...next,
          past: [...state.past, current],
          future: newFuture,
        });
      },
    }),
    {
      name: 'storyboard-storage',
      storage: createJSONStorage(() => storage),
      partialize: (state) => {
        const { projectVersion, ...rest } = extractState(state);
        return rest;
      },
      merge: (persistedState: any, currentState: Store) => {
        if (!persistedState) return currentState;
        const safeView: ViewMode =
          persistedState.currentView === 'storyboard' ? 'storyboard' : 'shotlist';
        return {
          ...currentState,
          ...persistedState,
          currentView: safeView,
          shotList: {
            ...createEmptyShotList(),
            ...(persistedState.shotList || {}),
          },
          projectVersion: APP_VERSION,
        };
      },
    }
  )
);

export const isStoryboardUntouched = (state: StoryboardState): boolean => {
  const isDefaultMeta =
    (state.projectName === 'Project Name' || state.projectName.trim() === '') &&
    !state.headerCenter.trim() &&
    !state.headerRight.trim() &&
    !state.footerLeft.trim() &&
    !state.footerCenter.trim();

  const areShotsEmpty =
    state.shots.length === 8 &&
    state.shots.every((shot) => {
      const plainDesc = (shot.description || '').replace(/<[^>]*>?/gm, '').trim();
      return (
        !shot.image &&
        !shot.sceneNumber.trim() &&
        !plainDesc &&
        !shot.metadata.shotType &&
        !shot.metadata.cameraMovement &&
        !shot.metadata.focalLength &&
        !shot.metadata.dialogue
      );
    });

  const isShotListEmpty =
    !state.shotList?.script?.trim() && (!state.shotList?.shots || state.shotList.shots.length === 0);

  const isDefaultTypography =
    state.globalFontFamily === 'Roboto' &&
    state.globalTextColor.toUpperCase() === '#BBBBBB' &&
    state.globalFontSize === '11px';

  return isDefaultMeta && areShotsEmpty && isShotListEmpty && isDefaultTypography;
};
