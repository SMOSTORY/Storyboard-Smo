import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import mammoth from 'mammoth';
import JSZip from 'jszip';
import WordExtractor from 'word-extractor';
import { extractText as extractPdfText } from 'unpdf';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const shotListSchema = {
  type: Type.OBJECT,
  properties: {
    projectTitle: {
      type: Type.STRING,
      description: 'Concise working title of the documentary inferred from the script, in the script language.',
    },
    detectedLanguage: {
      type: Type.STRING,
      description: 'ISO 639-1 language code of the script, e.g. "en" or "de".',
    },
    summary: {
      type: Type.STRING,
      description: '1-2 sentence documentary production overview in the same language as the script.',
    },
    gearChecklist: {
      type: Type.ARRAY,
      description: 'Consolidated field production gear checklist grouped by department.',
      items: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            description: 'Department name, e.g. Camera & Lenses, Audio, Lighting & Grip, Field & Weather.',
          },
          items: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ['category', 'items'],
      },
    },
    productionTips: {
      type: Type.ARRAY,
      description: '3 to 5 practical documentary shoot-day scheduling and logistics notes tailored to the script.',
      items: { type: Type.STRING },
    },
    shots: {
      type: Type.ARRAY,
      description: 'Ordered, comprehensive documentary shot list broken down from the script.',
      items: {
        type: Type.OBJECT,
        properties: {
          shotNumber: {
            type: Type.STRING,
            description: 'Zero-padded shot number string like "01", "02", "03".',
          },
          scene: {
            type: Type.STRING,
            description: 'Scene or act heading in the script language, kept consistent across all shots belonging to that scene.',
          },
          sceneOrder: {
            type: Type.INTEGER,
            description: '1-based numeric order of the scene in the script.',
          },
          location: {
            type: Type.STRING,
            description: 'Specific, normalized filming location name in the script language (use exact same spelling for shots at the same location so grouping works cleanly).',
          },
          timeOfDay: {
            type: Type.STRING,
            enum: ['morning', 'midday', 'golden-hour', 'evening', 'night', 'flexible'],
            description: 'Best or required time of day to capture this shot based on script cues (e.g. breakfast/mist/waking -> morning; lunch/errands/bright daylight -> midday; sunset/warm low sun -> golden-hour; dinner/dusk/lamps -> evening; darkness/stars -> night; controlled interior/archival -> flexible).',
          },
          timeOfDayReason: {
            type: Type.STRING,
            description: 'Short, concrete reason (3-8 words) explaining why this time of day was chosen, referencing the script cue or lighting logic.',
          },
          footageType: {
            type: Type.STRING,
            enum: ['a-roll', 'b-roll', 'interview', 'nat-sound', 'archival', 'establishing'],
            description: 'Documentary footage classification.',
          },
          shotSize: {
            type: Type.STRING,
            enum: ['ECU', 'CU', 'MS', 'LS', 'ELS'],
            description: 'Standard shot size: ECU, CU, MS, LS, or ELS.',
          },
          focalLength: {
            type: Type.STRING,
            description: 'Suggested focal length such as "24mm", "35mm", "50mm", "85mm", "70-200mm", or "Drone 24mm".',
          },
          cameraMovement: {
            type: Type.STRING,
            description: 'Concise camera rig or movement note such as "Handheld", "Tripod Static", "Slow Gimbal Push", "Drone Reveal", "Pan".',
          },
          description: {
            type: Type.STRING,
            description: 'Actionable, visual shot description for the cinematographer in the script language.',
          },
          audioNotes: {
            type: Type.STRING,
            description: 'Practical audio capture instructions (e.g. Lav + Boom, wild nat sound, room tone, voiceover cue).',
          },
          lightingNotes: {
            type: Type.STRING,
            description: 'Practical natural or minimal documentary lighting note (e.g. window side-light, overcast soft light, practical warm lamp, ND filter).',
          },
          equipment: {
            type: Type.ARRAY,
            description: 'Specific gear or props needed for this shot (2-4 short items).',
            items: { type: Type.STRING },
          },
          priority: {
            type: Type.STRING,
            enum: ['must-have', 'recommended', 'nice-to-have'],
            description: 'Editorial priority on shoot day.',
          },
          estimatedMinutes: {
            type: Type.INTEGER,
            description: 'Estimated minutes on location to capture this shot (typically 5 to 45).',
          },
          scriptExcerpt: {
            type: Type.STRING,
            description: 'Short quote or cue from the script (max 140 chars) that prompted this shot.',
          },
        },
        required: [
          'shotNumber',
          'scene',
          'sceneOrder',
          'location',
          'timeOfDay',
          'timeOfDayReason',
          'footageType',
          'shotSize',
          'focalLength',
          'cameraMovement',
          'description',
          'audioNotes',
          'lightingNotes',
          'equipment',
          'priority',
          'estimatedMinutes',
          'scriptExcerpt',
        ],
      },
    },
  },
  required: ['projectTitle', 'detectedLanguage', 'summary', 'gearChecklist', 'productionTips', 'shots'],
};

const SYSTEM_INSTRUCTION = `You are a veteran documentary director of photography and line producer.
Your job is to convert a documentary script, treatment, or voiceover draft into a thorough, field-ready documentary shot list.

Rules:
1. Language fidelity: Write all human-readable text fields (projectTitle, summary, scene, location, timeOfDayReason, description, audioNotes, lightingNotes, equipment, gearChecklist, productionTips, scriptExcerpt) in the EXACT SAME LANGUAGE as the user's script (e.g. German if the script is German, English if English). Keep enum values strictly in their canonical English enum format.
2. Scene & Location grouping:
   - Keep scene titles clean and consistent across every shot in that scene.
   - Normalize location names so shots filmed in the same physical place share the exact same location string (making location-based shoot scheduling accurate).
3. Intelligent Time-of-Day inference:
   - Carefully read temporal, behavioral, and atmospheric cues:
     * "breakfast", "coffee", "waking up", "morning mist", "school morning", "sunrise" -> "morning"
     * "lunch", "supermarket", "midday sun", "errands", "daytime work", "afternoon heat" -> "midday"
     * "sunset", "golden light", "late afternoon", "warm light over mountains" -> "golden-hour"
     * "dinner", "dusk", "lamps on", "sitting together in warm light", "winding down" -> "evening"
     * "night", "darkness", "stars", "headlights", "midnight" -> "night"
     * "archival photos", "video call indoors", "controlled indoor detail" -> "flexible"
   - Always explain the reasoning concisely in timeOfDayReason.
4. Professional documentary completeness:
   - Break down both explicit visual cues (e.g. [BILD / B-ROLL]) AND implied visual coverage needed under voiceover or dialogue.
   - Classify each shot accurately as a-roll, b-roll, interview, nat-sound, archival, or establishing.
   - Include practical documentary audio capture notes (lav, boom, wild nat sound, room tone), realistic lightweight lighting notes, specific lens/movement suggestions, shoot priority (must-have vs recommended vs nice-to-have), and realistic capture time in minutes.
   - Produce a concise, genuinely useful gearChecklist and 3-5 field scheduling productionTips (e.g. batching morning mountain shots together, capturing room tone at every interview location, weather contingency).`;

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastError = err;
      const status = err?.status || err?.statusCode || 0;
      const msg = String(err?.message || '');
      const isTransient = status === 429 || status === 503 || msg.includes('429') || msg.includes('503') || msg.includes('overloaded');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 800 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function stripRtf(rtf: string): string {
  return rtf
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\tab/g, '\t')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\{\\\*[^{}]*\}/g, '')
    .replace(/\\[a-zA-Z]+-?\d*\s?/g, '')
    .replace(/[{}]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function extractPdfBufferText(buffer: Buffer): Promise<string> {
  try {
    const result = await extractPdfText(new Uint8Array(buffer), { mergePages: true });
    const rawText = result.text as string | string[] | undefined;
    const text = typeof rawText === 'string' ? rawText.trim() : Array.isArray(rawText) ? rawText.join('\n\n').trim() : '';
    if (text.length >= 15) {
      return text;
    }
  } catch (err) {
    console.warn('[extractPdfBufferText] unpdf fallback:', err);
  }

  // Fallback for scanned PDFs or unusual PDF encodings using Gemini multimodal PDF reading
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    const response = await generateWithRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: buffer.toString('base64'),
            },
          },
          'Extract and transcribe all readable script text from this PDF document verbatim, preserving headings, scene numbers, speaker names, and visual/audio cues. Output only the plain script text without commentary or markdown fences.',
        ],
      })
    );
    const extracted = response.text?.trim() || '';
    if (extracted) return extracted;
  }

  return '';
}

async function extractPagesBufferText(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const files = Object.keys(zip.files);

  // 1. Modern Apple Pages files include a QuickLook PDF preview with full selectable text
  const previewPdfKey = files.find(
    (name) => !zip.files[name].dir && /(^|\/)(quicklook\/)?preview\.pdf$/i.test(name)
  ) || files.find((name) => !zip.files[name].dir && name.toLowerCase().endsWith('.pdf'));

  if (previewPdfKey) {
    const pdfBuf = await zip.files[previewPdfKey].async('nodebuffer');
    const pdfText = await extractPdfBufferText(pdfBuf);
    if (pdfText.trim()) {
      return pdfText.trim();
    }
  }

  // 2. Older Apple Pages '09 XML format
  const xmlKey = files.find((name) => !zip.files[name].dir && name.toLowerCase().endsWith('index.xml'));
  if (xmlKey) {
    const xml = await zip.files[xmlKey].async('string');
    const cleaned = xml
      .replace(/<\/sf:p>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+\n/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
    if (cleaned.length >= 10) {
      return cleaned;
    }
  }

  // 3. Fallback: try preview images via Gemini if a Pages file was saved without Preview.pdf
  const previewImgKey = files.find(
    (name) => !zip.files[name].dir && /preview\.(jpg|jpeg|png)$/i.test(name)
  );
  if (previewImgKey) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
      const imgBuf = await zip.files[previewImgKey].async('nodebuffer');
      const mimeType = previewImgKey.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [
            { inlineData: { mimeType, data: imgBuf.toString('base64') } },
            'Transcribe all readable script text from this document preview verbatim. Output only the plain text.',
          ],
        })
      );
      if (response.text?.trim()) return response.text.trim();
    }
  }

  throw new Error(
    'This Apple Pages file was saved without an embedded text preview. In Apple Pages, choose File → Export To → PDF or Word (.docx) and drop it here.'
  );
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/script/extract', async (req, res) => {
    try {
      const { fileName, base64Data } = req.body ?? {};
      if (typeof fileName !== 'string' || typeof base64Data !== 'string' || !base64Data) {
        return res.status(400).json({ error: 'Missing document file data.' });
      }

      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length > 15 * 1024 * 1024) {
        return res.status(400).json({ error: 'Document is too large (max 15 MB).' });
      }

      const ext = path.extname(fileName).toLowerCase();
      let extractedText = '';

      if (ext === '.pdf') {
        extractedText = await extractPdfBufferText(buffer);
      } else if (ext === '.docx') {
        const result = await mammoth.extractRawText({ buffer });
        extractedText = (result.value || '').trim();
      } else if (ext === '.doc') {
        const extractor = new WordExtractor();
        const doc = await extractor.extract(buffer);
        extractedText = (doc.getBody() || '').trim();
      } else if (ext === '.pages') {
        extractedText = await extractPagesBufferText(buffer);
      } else if (ext === '.rtf') {
        extractedText = stripRtf(buffer.toString('utf8'));
      } else if (ext === '.txt' || ext === '.md' || ext === '.fountain') {
        extractedText = buffer.toString('utf8').trim();
      } else {
        return res.status(400).json({
          error: `Unsupported script document type (${ext || 'unknown'}). Use PDF, Word (.docx/.doc), Apple Pages (.pages), or text.`,
        });
      }

      const normalized = extractedText
        .replace(/\r\n/g, '\n')
        .replace(/\n{4,}/g, '\n\n\n')
        .trim();

      if (!normalized) {
        return res.status(422).json({
          error: 'Could not find readable text inside this document. Try exporting it as PDF or Word (.docx).',
        });
      }

      return res.json({
        text: normalized,
        fileName,
      });
    } catch (error: any) {
      console.error('[api/script/extract] Error:', error);
      return res.status(422).json({
        error: error?.message || 'Could not read this document. Try saving it as .pdf or .docx and dropping it again.',
      });
    }
  });

  app.post('/api/shotlist/generate', async (req, res) => {
    try {
      const { script, projectTitle } = req.body ?? {};
      if (typeof script !== 'string' || script.trim().length < 20) {
        return res.status(400).json({
          error: 'Please paste a documentary script with at least a couple of sentences before generating a shot list.',
        });
      }

      if (script.length > 120_000) {
        return res.status(400).json({
          error: 'Script is too long (max 120,000 characters). Try splitting it by act or episode.',
        });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        return res.status(500).json({
          error: 'GEMINI_API_KEY is not configured on the server.',
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const userPrompt = [
        projectTitle && typeof projectTitle === 'string' && projectTitle.trim()
          ? `Working Project Title: ${projectTitle.trim()}\n`
          : '',
        'Convert the following documentary script into a structured, production-ready shot list grouped by scenes and normalized locations, with time-of-day inference and professional documentary coverage details:\n\n',
        script.trim(),
      ].join('');

      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: userPrompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: shotListSchema,
          },
        })
      );

      const rawText = response.text;
      if (!rawText) {
        return res.status(502).json({
          error: 'The AI returned an empty response. Please try again.',
        });
      }

      const parsed = JSON.parse(rawText);
      if (!parsed || !Array.isArray(parsed.shots) || parsed.shots.length === 0) {
        return res.status(502).json({
          error: 'Could not extract any shots from this script. Try adding more visual or scene details.',
        });
      }

      return res.json(parsed);
    } catch (error: any) {
      console.error('[api/shotlist/generate] Error:', error);
      const status = typeof error?.status === 'number' && error.status >= 400 && error.status < 600
        ? error.status
        : 500;
      const message =
        error instanceof SyntaxError
          ? 'The AI response could not be parsed cleanly. Please try generating again.'
          : error?.message || 'Failed to generate shot list.';
      return res.status(status).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Storyboarder server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
