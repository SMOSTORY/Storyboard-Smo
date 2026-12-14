/**
 * Client-side helper for classifying and extracting text from documentary script files:
 * PDF, Microsoft Word (.docx / .doc), Apple Pages (.pages), RTF, and plain text (.txt / .md / .fountain).
 */

export const SCRIPT_DOCUMENT_ACCEPT =
  '.pdf,.docx,.doc,.pages,.rtf,.txt,.md,.fountain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,application/vnd.apple.pages,text/plain,text/markdown,application/rtf';

const PLAIN_TEXT_EXTENSIONS = ['.txt', '.md', '.fountain'];
const DOCUMENT_EXTENSIONS = ['.pdf', '.docx', '.doc', '.pages', '.rtf'];

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
}

export function isScriptDocumentFile(file: File): boolean {
  const ext = getFileExtension(file.name);
  if (PLAIN_TEXT_EXTENSIONS.includes(ext) || DOCUMENT_EXTENSIONS.includes(ext)) {
    return true;
  }
  const type = (file.type || '').toLowerCase();
  return (
    type === 'application/pdf' ||
    type === 'application/msword' ||
    type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    type === 'application/vnd.apple.pages' ||
    type === 'application/rtf' ||
    type === 'text/plain' ||
    type === 'text/markdown'
  );
}

export function isStructuredProjectFile(file: File): boolean {
  const ext = getFileExtension(file.name);
  const type = (file.type || '').toLowerCase();
  return (
    ext === '.json' ||
    ext === '.csv' ||
    type === 'application/json' ||
    type === 'text/json' ||
    type === 'text/csv' ||
    type === 'application/csv' ||
    type === 'application/vnd.ms-excel'
  );
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsText(file);
  });
}

export async function extractTextFromScriptFile(file: File): Promise<string> {
  const ext = getFileExtension(file.name);

  if (PLAIN_TEXT_EXTENSIONS.includes(ext) || file.type === 'text/plain' || file.type === 'text/markdown') {
    const text = (await readFileAsText(file)).trim();
    if (!text) {
      throw new Error('This file appears to be empty.');
    }
    return text;
  }

  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Document is too large (max 15 MB).');
  }

  const base64Data = await readFileAsBase64(file);
  const response = await fetch('/api/script/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: file.name,
      base64Data,
    }),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `Could not extract text from ${file.name}.`);
  }

  const text = String(data?.text || '').trim();
  if (!text) {
    throw new Error(`No readable text was found inside ${file.name}.`);
  }
  return text;
}
