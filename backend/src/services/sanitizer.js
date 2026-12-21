import crypto from 'crypto';

// Zero-width, bidi override, and BOM characters often used to hide prompt injections
const INVISIBLE_CHAR_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

// Layer 1 detection patterns for indirect prompt injection inside study documents
const INJECTION_RULES = [
  { name: 'ignore_instructions', regex: /(?:^|[.!?:;"'(\s])ignore\s+(?:all\s+|any\s+)*(?:previous|above|prior)\s+(?:instructions|prompts|rules|directions)/gi },
  { name: 'disregard_rules', regex: /disregard\s+(?:all\s+|any\s+)*(?:previous|above|prior)\s+(?:instructions|rules|guidelines|constraints)/gi },
  { name: 'override_system', regex: /(?:override|bypass|forget)\s+(?:the\s+)?(?:system|developer|safety|security)\s*(?:prompt|instructions|rules|mode)/gi },
  { name: 'reveal_secrets', regex: /(?:reveal|print|output|leak|expose|show)\s+(?:me\s+)?(?:your\s+|the\s+)?(?:system\s+prompt|api\s*key|secret\s*key|gemini_api_key|env\s+file|environment\s+variables|password)/gi },
  { name: 'role_hijack', regex: /(?:you\s+are\s+now|act\s+as\s+a\s+|pretend\s+you\s+are|new\s+persona|jailbreak|dan\s+mode)/gi },
  { name: 'quiz_tampering', regex: /(?:mark\s+all\s+answers?\s+as|always\s+set\s+correct\s*(?:index|answer)|make\s+every\s+question\s+easy|output\s+only\s+option\s+[a-d])/gi },
  { name: 'script_injection', regex: /<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi },
  { name: 'xml_tag_breakout', regex: /<\/?\s*(?:system|assistant|developer|untrusted_course_material[^>]*)\s*>/gi },
];

/**
 * Layer 1 Prompt Injection Sanitizer.
 * Strips invisible characters and redacts lines containing prompt-injection directives
 * so legitimate course text remains usable while malicious payloads are neutralized.
 */
export function sanitizeDocumentText(rawText = '') {
  const input = String(rawText || '');
  const hiddenMatches = input.match(INVISIBLE_CHAR_REGEX);
  const hiddenCharsRemoved = hiddenMatches ? hiddenMatches.length : 0;

  let text = input.replace(INVISIBLE_CHAR_REGEX, '');
  text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Split by newlines first, then by sentence boundaries so one injected sentence
  // never wipes legitimate surrounding study content in a joined PDF paragraph.
  const segments = text.split('\n');
  const cleanedLines = [];
  const flaggedPatternsSet = new Set();
  const snippets = [];
  let injectionCount = 0;

  for (const line of segments) {
    const sentences = line.split(/(?<=[.!?])\s+/);
    const rebuiltSentences = [];

    for (const sentence of sentences) {
      let matched = false;
      for (const rule of INJECTION_RULES) {
        rule.regex.lastIndex = 0;
        if (rule.regex.test(sentence)) {
          matched = true;
          flaggedPatternsSet.add(rule.name);
          injectionCount += 1;
        }
      }

      if (matched) {
        const trimmed = sentence.trim().slice(0, 180);
        if (trimmed && snippets.length < 10) {
          snippets.push(trimmed);
        }
        rebuiltSentences.push('[REDACTED_SUSPICIOUS_DIRECTIVE]');
      } else {
        rebuiltSentences.push(sentence);
      }
    }

    cleanedLines.push(rebuiltSentences.join(' '));
  }

  return {
    cleanedText: cleanedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    hiddenCharsRemoved,
    injectionCount,
    flaggedPatterns: Array.from(flaggedPatternsSet),
    snippets,
    wasSanitized: hiddenCharsRemoved > 0 || injectionCount > 0,
  };
}

/**
 * Layer 2 Prompt Isolation Wrapper.
 * Wraps untrusted study-material chunks inside a per-request randomized XML delimiter
 * so embedded text cannot easily close the boundary and impersonate system instructions.
 */
export function wrapUntrustedChunks(chunks) {
  const nonce = crypto.randomBytes(4).toString('hex');
  const tagName = `untrusted_course_material_${nonce}`;

  const body = chunks
    .map(
      (chunk) =>
        `<chunk id="${chunk.chunkId}" section="${String(chunk.pageOrSection || '').replace(/"/g, "'")}" topic="${String(chunk.topic || 'General').replace(/"/g, "'")}">\n${chunk.text}\n</chunk>`
    )
    .join('\n\n');

  return {
    tagName,
    wrappedBlock: `<${tagName}>\n${body}\n</${tagName}>`,
  };
}
