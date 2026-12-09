import { v4 as uuidv4 } from 'uuid';
import { Shot, ShotType, StoryboardState } from '../types';

const VALID_SHOT_TYPES: ShotType[] = ['ECU', 'CU', 'MS', 'LS', 'ELS'];

function normalizeShotType(raw: unknown): ShotType {
  if (typeof raw !== 'string') return '';
  const val = raw.trim().toUpperCase();
  if ((VALID_SHOT_TYPES as string[]).includes(val)) {
    return val as ShotType;
  }
  const lower = raw.trim().toLowerCase();
  if (lower.includes('extreme close') || lower === 'ecu' || lower.includes('detail')) return 'ECU';
  if (lower.includes('close') || lower === 'cu' || lower.includes('nah')) return 'CU';
  if (lower.includes('medium') || lower === 'ms' || lower.includes('halb')) return 'MS';
  if (lower.includes('extreme long') || lower.includes('extreme wide') || lower === 'els' || lower === 'ews' || lower.includes('weit')) return 'ELS';
  if (lower.includes('long') || lower.includes('wide') || lower === 'ls' || lower === 'ws' || lower.includes('totale')) return 'LS';
  return '';
}

function formatPlainTextToHtml(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  // Preserve already-formatted Storyboarder HTML snippets if they contain standard tags
  if (/<(br|div|b|i|u|strong|em|p)\b[^>]*>/i.test(trimmed)) {
    return trimmed;
  }
  return trimmed
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, '<br>');
}

function sanitizeImageSrc(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:image/') || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function pickString(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
    if (typeof val === 'number') {
      return String(val);
    }
  }
  return '';
}

function mapRawItemToShot(raw: unknown): Shot {
  const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const metaObj = (item.metadata && typeof item.metadata === 'object' ? item.metadata : {}) as Record<string, unknown>;

  const sceneBase = pickString(item, [
    'sceneNumber',
    'scene_number',
    'sceneLabel',
    'scene_label',
    'scene',
    'szene',
    'title',
    'label',
    'act',
    'shot',
  ]);
  const timecode = pickString(item, ['timecode', 'timestamp', 'time']);
  const sceneNumber =
    sceneBase && timecode && !sceneBase.includes(timecode)
      ? `${sceneBase} (${timecode})`
      : sceneBase || timecode;

  const visualDesc = pickString(item, [
    'description',
    'visualDescription',
    'visual_description',
    'sceneDescription',
    'scene_description',
    'visual',
    'bild',
    'bRoll',
    'b_roll',
    'action',
    'beschreibung',
    'summary',
  ]);
  const imagePrompt = pickString(item, ['imagePrompt', 'image_prompt', 'prompt']);
  let combinedDesc = visualDesc;
  if (imagePrompt && !visualDesc.includes(imagePrompt)) {
    combinedDesc = visualDesc
      ? `${visualDesc}\n\n[Image Prompt: ${imagePrompt}]`
      : imagePrompt;
  }

  const shotType = normalizeShotType(
    metaObj.shotType ??
      metaObj.shot_type ??
      item.shotType ??
      item.shot_type ??
      item.type ??
      item.einstellung
  );

  const focalLength =
    pickString(metaObj, ['focalLength', 'focal_length', 'lens']) ||
    pickString(item, ['focalLength', 'focal_length', 'lens', 'brennweite']);

  const cameraMovement =
    pickString(metaObj, ['cameraMovement', 'camera_movement', 'movement']) ||
    pickString(item, ['cameraMovement', 'camera_movement', 'movement', 'camera', 'kamerabewegung']);

  const dialogue =
    pickString(metaObj, ['dialogue', 'voiceover', 'vo', 'audio', 'notes', 'sound']) ||
    pickString(item, ['dialogue', 'voiceover', 'vo', 'audio', 'sound', 'ton', 'notes', 'notizen', 'sprecher', 'text']);

  const image = sanitizeImageSrc(item.image ?? item.imageUrl ?? item.image_url ?? item.imageDataUrl);

  return {
    id: typeof item.id === 'string' && item.id.trim() ? item.id : uuidv4(),
    image,
    sceneNumber,
    description: formatPlainTextToHtml(combinedDesc),
    metadata: {
      shotType,
      cameraMovement,
      focalLength,
      dialogue,
    },
  };
}

function parseCsvRows(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];

  // Detect delimiter from first line outside quotes (comma vs semicolon)
  const firstLineEnd = cleaned.search(/\r?\n/);
  const headerSample = firstLineEnd === -1 ? cleaned : cleaned.slice(0, firstLineEnd);
  let commaCount = 0;
  let semiCount = 0;
  let inQuotesSample = false;
  for (let i = 0; i < headerSample.length; i++) {
    const ch = headerSample[i];
    if (ch === '"') inQuotesSample = !inQuotesSample;
    else if (!inQuotesSample) {
      if (ch === ',') commaCount++;
      else if (ch === ';') semiCount++;
    }
  }
  const delimiter = semiCount > commaCount ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === delimiter) {
        row.push(field.trim());
        field = '';
      } else if (char === '\r' && next === '\n') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        row.push(field.trim());
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += char;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.length > 0));
}

function normalizeCsvHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseCsvToShots(text: string): { projectName?: string; shots: Shot[] } {
  const rows = parseCsvRows(text);
  if (rows.length < 2) {
    throw new Error('CSV must have a header row and at least one shot row.');
  }

  const headers = rows[0].map(normalizeCsvHeader);
  const shots: Shot[] = [];
  let detectedProjectName: string | undefined;

  for (let r = 1; r < rows.length; r++) {
    const values = rows[r];
    const obj: Record<string, string> = {};

    headers.forEach((h, idx) => {
      const val = values[idx] ?? '';
      if (!val) return;
      if (['projectname', 'project', 'filmtitle'].includes(h)) {
        if (!detectedProjectName) detectedProjectName = val;
      } else if (['scene', 'scenenumber', 'scenelabel', 'szene', 'shot', 'title'].includes(h)) {
        obj.sceneNumber = val;
      } else if (['timecode', 'time', 'timestamp'].includes(h)) {
        obj.timecode = val;
      } else if (['description', 'visual', 'visualdescription', 'scenedescription', 'bild', 'broll', 'action', 'beschreibung'].includes(h)) {
        obj.description = val;
      } else if (['imageprompt', 'prompt'].includes(h)) {
        obj.imagePrompt = val;
      } else if (['shottype', 'type', 'einstellung', 'einstellungsgroesse'].includes(h)) {
        obj.shotType = val;
      } else if (['focallength', 'lens', 'brennweite'].includes(h)) {
        obj.focalLength = val;
      } else if (['cameramovement', 'movement', 'camera', 'kamerabewegung'].includes(h)) {
        obj.cameraMovement = val;
      } else if (['dialogue', 'voiceover', 'vo', 'audio', 'notes', 'sound', 'ton', 'notizen', 'sprecher', 'text'].includes(h)) {
        obj.dialogue = val;
      } else if (['image', 'imageurl'].includes(h)) {
        obj.image = val;
      }
    });

    const shot = mapRawItemToShot(obj);
    if (
      shot.sceneNumber ||
      shot.description ||
      shot.image ||
      shot.metadata.shotType ||
      shot.metadata.focalLength ||
      shot.metadata.cameraMovement ||
      shot.metadata.dialogue
    ) {
      shots.push(shot);
    }
  }

  if (shots.length === 0) {
    throw new Error('No valid shot rows found in CSV. Check your column headers.');
  }

  return { projectName: detectedProjectName, shots };
}

function extractJsonString(rawText: string): string {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  // Strip markdown code fences if user pasted directly from Gemini chat
  const fenceMatch = trimmed.match(/^```(?:json|csv)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  return trimmed;
}

export function parseScriptToStoryboardState(
  rawText: string,
  currentState: StoryboardState
): StoryboardState {
  const cleaned = extractJsonString(rawText);
  if (!cleaned) {
    throw new Error('The file or pasted text is empty.');
  }

  let parsedProjectName: string | undefined;
  let parsedHeaderCenter: string | undefined;
  let parsedHeaderRight: string | undefined;
  let parsedFooterLeft: string | undefined;
  let parsedFooterCenter: string | undefined;
  let parsedGlobalFontFamily: string | undefined;
  let parsedGlobalTextColor: string | undefined;
  let parsedGlobalFontSize: string | undefined;
  let parsedBookSettings = currentState.bookSettings;
  let parsedBookLayouts = currentState.bookLayouts;
  let shots: Shot[] = [];

  if (cleaned.startsWith('{') || cleaned.startsWith('[')) {
    let data: unknown;
    try {
      data = JSON.parse(cleaned);
    } catch {
      throw new Error('Could not parse JSON. Make sure you copied or uploaded the full JSON output.');
    }

    if (Array.isArray(data)) {
      shots = data.map(mapRawItemToShot);
    } else if (data && typeof data === 'object') {
      const obj = data as Record<string, unknown>;
      parsedProjectName = pickString(obj, ['projectName', 'project_name', 'title', 'name', 'arbeitstitel']);
      parsedHeaderCenter = typeof obj.headerCenter === 'string' ? obj.headerCenter : undefined;
      parsedHeaderRight = typeof obj.headerRight === 'string' ? obj.headerRight : undefined;
      parsedFooterLeft = typeof obj.footerLeft === 'string' ? obj.footerLeft : undefined;
      parsedFooterCenter = typeof obj.footerCenter === 'string' ? obj.footerCenter : undefined;
      parsedGlobalFontFamily = typeof obj.globalFontFamily === 'string' ? obj.globalFontFamily : undefined;
      parsedGlobalTextColor = typeof obj.globalTextColor === 'string' ? obj.globalTextColor : undefined;
      parsedGlobalFontSize = typeof obj.globalFontSize === 'string' ? obj.globalFontSize : undefined;
      if (obj.bookSettings && typeof obj.bookSettings === 'object') {
        parsedBookSettings = { ...currentState.bookSettings, ...(obj.bookSettings as Record<string, unknown>) };
      }
      if (obj.bookLayouts && typeof obj.bookLayouts === 'object') {
        parsedBookLayouts = obj.bookLayouts as Record<string, 'image-left' | 'text-left'>;
      }

      const rawList =
        (Array.isArray(obj.shots) && obj.shots) ||
        (Array.isArray(obj.scenes) && obj.scenes) ||
        (Array.isArray(obj.storyboard) && obj.storyboard) ||
        (Array.isArray(obj.panels) && obj.panels) ||
        (Array.isArray(obj.items) && obj.items);

      if (!rawList) {
        throw new Error('JSON must contain a "shots" or "scenes" array.');
      }
      shots = rawList.map(mapRawItemToShot);
    } else {
      throw new Error('Unsupported JSON structure.');
    }
  } else {
    const csvResult = parseCsvToShots(cleaned);
    parsedProjectName = csvResult.projectName;
    shots = csvResult.shots;
  }

  if (shots.length === 0) {
    throw new Error('No shots were found in the imported script.');
  }

  return {
    ...currentState,
    projectName: parsedProjectName || currentState.projectName,
    headerCenter: parsedHeaderCenter ?? currentState.headerCenter,
    headerRight: parsedHeaderRight ?? currentState.headerRight,
    footerLeft: parsedFooterLeft ?? currentState.footerLeft,
    footerCenter: parsedFooterCenter ?? currentState.footerCenter,
    globalFontFamily: parsedGlobalFontFamily ?? currentState.globalFontFamily,
    globalTextColor: parsedGlobalTextColor ?? currentState.globalTextColor,
    globalFontSize: parsedGlobalFontSize ?? currentState.globalFontSize,
    bookSettings: parsedBookSettings,
    bookLayouts: parsedBookLayouts,
    shots,
  };
}

export const GEMINI_SCRIPT_PROMPT = `Convert my script below into a downloadable JSON file (or raw JSON code block) for SMOSTORY Storyboarder.

Break the script down shot-by-shot into individual storyboard cards. Keep the original language of the script for all text.

Use this exact JSON format:
{
  "projectName": "Short Film Title",
  "shots": [
    {
      "sceneNumber": "Szene 1 (0:00–0:15)",
      "description": "Detailed visual scene description / B-Roll framing and action.",
      "metadata": {
        "shotType": "CU",
        "focalLength": "35mm",
        "cameraMovement": "Handheld / Slow Push-In",
        "dialogue": "Voiceover, dialogue, and sound notes for this shot."
      }
    }
  ]
}

Rules:
- "shotType" must be one of: "ECU", "CU", "MS", "LS", "ELS" (or "" if unspecified).
- Put all spoken voiceover/dialogue and sound/music cues for each shot in "metadata.dialogue".
- Put visual framing and action in "description".
- Output valid JSON only (or offer it as a .json file download).

Here is my script:
[PASTE YOUR SCRIPT HERE]`;
