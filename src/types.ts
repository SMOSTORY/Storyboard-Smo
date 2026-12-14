export type ShotType = 'ECU' | 'CU' | 'MS' | 'LS' | 'ELS' | '';

export interface ShotMetadata {
  shotType: ShotType;
  cameraMovement: string;
  focalLength: string;
  dialogue: string;
}

export interface Shot {
  id: string;
  image: string | null;
  sceneNumber: string;
  description: string;
  metadata: ShotMetadata;
}

export type TimeOfDay = 'morning' | 'midday' | 'golden-hour' | 'evening' | 'night' | 'flexible';

export type FootageType = 'a-roll' | 'b-roll' | 'interview' | 'nat-sound' | 'archival' | 'establishing';

export type ShotPriority = 'must-have' | 'recommended' | 'nice-to-have';

export interface DocumentaryShot {
  id: string;
  shotNumber: string;
  scene: string;
  sceneOrder: number;
  location: string;
  timeOfDay: TimeOfDay;
  timeOfDayReason: string;
  footageType: FootageType;
  shotSize: ShotType;
  focalLength: string;
  cameraMovement: string;
  description: string;
  audioNotes: string;
  lightingNotes: string;
  equipment: string[];
  priority: ShotPriority;
  estimatedMinutes: number;
  scriptExcerpt: string;
  completed: boolean;
}

export interface GearCategory {
  category: string;
  items: string[];
}

export interface ShotListStateData {
  script: string;
  title: string;
  summary: string;
  detectedLanguage: string;
  shots: DocumentaryShot[];
  gearChecklist: GearCategory[];
  checkedGear: Record<string, boolean>;
  productionTips: string[];
  lastGeneratedAt: string | null;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export type ViewMode = 'shotlist' | 'storyboard';

export interface StoryboardState {
  projectName: string;
  projectVersion: string;
  zoomLevel: number;
  headerCenter: string;
  headerRight: string;
  footerLeft: string;
  footerCenter: string;
  globalFontFamily: string;
  globalTextColor: string;
  globalFontSize: string;
  shots: Shot[];
  shotList: ShotListStateData;
  currentView: ViewMode;
  theme: ThemeMode;
}
