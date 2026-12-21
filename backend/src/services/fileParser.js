import crypto from 'crypto';
import mammoth from 'mammoth';
import WordExtractor from 'word-extractor';
import { extractText as extractPdfText } from 'unpdf';
import { sanitizeDocumentText } from './sanitizer.js';

const ALLOWED_EXTENSIONS = new Set(['pdf', 'docx', 'doc']);

export function getFileExtension(filename = '') {
  const parts = String(filename).toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() : '';
}

/**
 * Validates true file signatures (magic bytes) so renamed scripts/executables are rejected.
 */
export function validateFileMagicBytes(buffer, ext) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) {
    return { valid: false, reason: 'File is empty or corrupted.' };
  }

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return { valid: false, reason: 'Only PDF, DOCX, and DOC files are supported.' };
  }

  if (ext === 'pdf') {
    const header = buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      return { valid: false, reason: 'Invalid PDF signature. File header does not match %PDF-.' };
    }
    return { valid: true };
  }

  if (ext === 'docx') {
    const isZip =
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04;
    if (!isZip) {
      return { valid: false, reason: 'Invalid DOCX signature. File is not a valid OOXML archive.' };
    }
    // Check archive central directory / entry names contain word/document.xml
    const containsWordXml = buffer.includes(Buffer.from('word/document.xml'));
    if (!containsWordXml) {
      return { valid: false, reason: 'ZIP archive does not contain a valid DOCX document structure.' };
    }
    return { valid: true };
  }

  if (ext === 'doc') {
    const oleHeader = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
    const matchesOle = oleHeader.every((byte, idx) => buffer[idx] === byte);
    if (!matchesOle) {
      return { valid: false, reason: 'Invalid legacy DOC signature (expected OLE2 Compound File).' };
    }
    return { valid: true };
  }

  return { valid: false, reason: 'Unsupported file format.' };
}

/**
 * Detects true raster image format purely from binary magic bytes (JPEG, PNG, WebP, GIF).
 * Handles mislabeled extensions (e.g., a real WebP/PNG saved as .jpg by browsers/WhatsApp)
 * while strictly blocking SVG, HTML, scripts, and executables.
 */
export function validateImageMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return { valid: false, reason: 'Image file is empty or corrupted.' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { valid: true, mimeType: 'image/jpeg', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (pngSig.every((b, idx) => buffer[idx] === b)) {
    return { valid: true, mimeType: 'image/png', ext: 'png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { valid: true, mimeType: 'image/webp', ext: 'webp' };
  }

  // GIF: GIF87a or GIF89a
  const gifHeader = buffer.subarray(0, 6).toString('ascii');
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
    return { valid: true, mimeType: 'image/gif', ext: 'gif' };
  }

  return {
    valid: false,
    reason: 'Unsupported or unsafe image file. Please upload a real JPG, PNG, WebP, or GIF image (SVG is blocked for security).',
  };
}

export function computeSha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export async function extractRawTextFromBuffer(buffer, ext) {
  if (ext === 'pdf') {
    const { text, totalPages } = await extractPdfText(new Uint8Array(buffer), { mergePages: false });
    const joined = Array.isArray(text) ? text.join('\n\n') : String(text || '');
    return { text: joined, numPages: totalPages || 1 };
  }
  if (ext === 'docx') {
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value || '', numPages: 1 };
  }
  if (ext === 'doc') {
    const extractor = new WordExtractor();
    const doc = await extractor.extract(buffer);
    return { text: doc.getBody() || '', numPages: 1 };
  }
  throw new Error('Unsupported document type');
}

function isLikelyHeading(line = '') {
  const trimmed = line.trim();
  if (trimmed.length < 4 || trimmed.length > 72) return false;
  if (trimmed.startsWith('[REDACTED')) return false;
  if (/[.!?]$/.test(trimmed)) return false;

  // Numbered section like "1. SQL Normalization" or "2.1 Indexing"
  if (/^\d+(\.\d+)*[.):\-\s]+[A-Z][A-Za-z0-9\s&/,()-]{2,60}$/.test(trimmed)) return true;
  // Markdown style "# Topic"
  if (/^#{1,3}\s+/.test(trimmed)) return true;
  // Short ALL CAPS heading
  if (/^[A-Z0-9\s&/,:-]{4,55}$/.test(trimmed) && /[A-Z]{3,}/.test(trimmed)) return true;
  // Short Title-Case line with <= 7 words and no trailing comma
  const words = trimmed.split(/\s+/);
  if (
    words.length >= 2 &&
    words.length <= 7 &&
    !trimmed.endsWith(',') &&
    words.every((w) => /^[A-Z][a-zA-Z0-9()-]*$|^(&|of|in|and|to|for|with|on|the|vs\.?)$/i.test(w)) &&
    /^[A-Z]/.test(words[0])
  ) {
    return true;
  }
  return false;
}

function cleanHeading(raw = '') {
  return raw
    .replace(/^#{1,3}\s+/, '')
    .replace(/^\d+(\.\d+)*[.):\-\s]+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
}

/**
 * Splits sanitized document text into structured, topic-tagged chunks for grounding & coverage analysis.
 */
export function chunkAndExtractTopics(rawText = '', targetWords = 140) {
  const lines = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n');

  const sections = [];
  let currentHeading = 'Core Concepts';
  let currentBuffer = [];

  const flushSection = () => {
    const body = currentBuffer.join('\n').trim();
    if (body.length > 30) {
      sections.push({ heading: currentHeading, body });
    }
    currentBuffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      currentBuffer.push('');
      continue;
    }

    if (isLikelyHeading(line)) {
      flushSection();
      currentHeading = cleanHeading(line) || currentHeading;
    } else {
      currentBuffer.push(line);
    }
  }
  flushSection();

  if (sections.length === 0 && rawText.trim().length > 0) {
    sections.push({ heading: 'Core Concepts', body: rawText.trim() });
  }

  const chunks = [];
  let chunkCounter = 1;
  let totalWords = 0;

  for (let sIdx = 0; sIdx < sections.length; sIdx += 1) {
    const section = sections[sIdx];
    const paragraphs = section.body.split(/\n{2,}/).map((p) => p.replace(/\n/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);

    let bufferWords = [];
    let partIdx = 1;

    const pushChunk = () => {
      const joined = bufferWords.join(' ').trim();
      if (joined.length < 30) return;

      const scan = sanitizeDocumentText(joined);
      const wordCount = scan.cleanedText.split(/\s+/).filter(Boolean).length;
      totalWords += wordCount;

      chunks.push({
        chunkId: `C${chunkCounter}`,
        pageOrSection: `Section ${sIdx + 1}${partIdx > 1 ? `.${partIdx}` : ''}`,
        heading: section.heading,
        topic: section.heading,
        text: scan.cleanedText,
        sanitized: scan.wasSanitized,
        flaggedPatterns: scan.flaggedPatterns,
        _scan: scan,
      });

      chunkCounter += 1;
      partIdx += 1;
      bufferWords = [];
    };

    for (const para of paragraphs) {
      const words = para.split(/\s+/);
      if (bufferWords.length + words.length > targetWords && bufferWords.length >= 45) {
        pushChunk();
      }
      bufferWords.push(...words);
      if (bufferWords.length >= targetWords) {
        pushChunk();
      }
    }
    pushChunk();
  }

  // Build topic index for Topic Coverage Analysis
  const topicMap = new Map();
  let injectionCount = 0;
  let hiddenCharsRemoved = 0;
  let flaggedChunks = 0;
  const securitySnippets = [];
  const allFlaggedPatterns = new Set();

  const storedChunks = chunks.map((ch) => {
    const scan = ch._scan;
    injectionCount += scan.injectionCount;
    hiddenCharsRemoved += scan.hiddenCharsRemoved;
    if (scan.wasSanitized) {
      flaggedChunks += 1;
      scan.flaggedPatterns.forEach((p) => allFlaggedPatterns.add(p));
      scan.snippets.forEach((s) => {
        if (securitySnippets.length < 8) {
          securitySnippets.push({ chunkId: ch.chunkId, snippet: s, patterns: scan.flaggedPatterns });
        }
      });
    }

    if (!topicMap.has(ch.topic)) {
      topicMap.set(ch.topic, { name: ch.topic, chunkIds: [], keywordScore: 0 });
    }
    const entry = topicMap.get(ch.topic);
    entry.chunkIds.push(ch.chunkId);
    entry.keywordScore += 1;

    return {
      chunkId: ch.chunkId,
      pageOrSection: ch.pageOrSection,
      heading: ch.heading,
      topic: ch.topic,
      text: ch.text,
      sanitized: ch.sanitized,
      flaggedPatterns: ch.flaggedPatterns,
    };
  });

  const topics = Array.from(topicMap.values());

  return {
    chunks: storedChunks,
    topics,
    wordCount: totalWords,
    securitySummary: {
      totalChunks: storedChunks.length,
      flaggedChunks,
      injectionCount,
      hiddenCharsRemoved,
      status: flaggedChunks > 0 ? 'sanitized' : 'clean',
    },
    securityFindings: {
      patterns: Array.from(allFlaggedPatterns),
      snippets: securitySnippets,
    },
  };
}
