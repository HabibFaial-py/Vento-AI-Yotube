import { createRequire } from 'node:module';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const require = createRequire(import.meta.url);
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;

type UploadPdfResponse =
  | { success: true; text: string; method: 'pdf-parse' | 'fallback' }
  | { success: false; error: string };

type PdfParseTextResult = {
  text?: string;
};

type PdfParseInstance = {
  getText: (params?: {
    lineEnforce?: boolean;
    pageJoiner?: string;
  }) => Promise<PdfParseTextResult>;
  destroy?: () => Promise<void>;
};

type PdfParseModule = {
  PDFParse?: new (options: { data: Uint8Array }) => PdfParseInstance;
  default?: unknown;
};

type LegacyPdfParse = (data: Buffer) => Promise<PdfParseTextResult>;

function jsonResponse(body: UploadPdfResponse, status = 200) {
  return NextResponse.json(body, { status });
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Unknown error';
}

function cleanExtractedText(value: string) {
  return value
    .replace(/\u0000/g, '')
    .replace(/[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function looksLikePdf(buffer: Buffer) {
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

function decodePdfLiteralString(value: string) {
  let output = '';

  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];

    if (char !== '\\') {
      output += char;
      continue;
    }

    const next = value[index + 1];
    if (!next) break;

    if (next === '\r' || next === '\n') {
      index += next === '\r' && value[index + 2] === '\n' ? 2 : 1;
      continue;
    }

    if (/[0-7]/.test(next)) {
      const octal = value.slice(index + 1, index + 4).match(/^[0-7]{1,3}/)?.[0] ?? '';
      output += String.fromCharCode(parseInt(octal, 8));
      index += octal.length;
      continue;
    }

    const escapeMap: Record<string, string> = {
      n: '\n',
      r: '\r',
      t: '\t',
      b: '\b',
      f: '\f',
      '(': '(',
      ')': ')',
      '\\': '\\',
    };

    output += escapeMap[next] ?? next;
    index += 1;
  }

  return output;
}

function extractLiteralStrings(pdfSource: string) {
  const strings: string[] = [];
  let start = -1;
  let depth = 0;
  let escaped = false;

  for (let index = 0; index < pdfSource.length; index += 1) {
    const char = pdfSource[index];

    if (start === -1) {
      if (char === '(') {
        start = index + 1;
        depth = 1;
      }
      continue;
    }

    if (escaped) {
      escaped = false;
      continue;
    }

    if (char === '\\') {
      escaped = true;
      continue;
    }

    if (char === '(') {
      depth += 1;
      continue;
    }

    if (char === ')') {
      depth -= 1;

      if (depth === 0) {
        strings.push(decodePdfLiteralString(pdfSource.slice(start, index)));
        start = -1;
      }
    }
  }

  return strings;
}

function decodeHexPdfString(hexValue: string) {
  const normalizedHex = hexValue.replace(/\s+/g, '');
  if (normalizedHex.length < 4) return '';

  const evenHex =
    normalizedHex.length % 2 === 0 ? normalizedHex : `${normalizedHex}0`;
  const bytes = Buffer.from(evenHex, 'hex');

  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let output = '';
    for (let index = 2; index + 1 < bytes.length; index += 2) {
      output += String.fromCharCode(bytes.readUInt16BE(index));
    }
    return output;
  }

  const likelyUtf16Be =
    bytes.length >= 4 &&
    bytes.filter((byte, index) => index % 2 === 0 && byte === 0).length >=
      Math.floor(bytes.length / 4);

  if (likelyUtf16Be) {
    let output = '';
    for (let index = 0; index + 1 < bytes.length; index += 2) {
      output += String.fromCharCode(bytes.readUInt16BE(index));
    }
    return output;
  }

  return bytes.toString('utf8');
}

function extractHexStrings(pdfSource: string) {
  const strings: string[] = [];
  const hexStringPattern = /(^|[^<])<([0-9a-fA-F\s]{4,})>(?!>)/g;

  for (const match of pdfSource.matchAll(hexStringPattern)) {
    const decoded = decodeHexPdfString(match[2]);
    if (decoded) strings.push(decoded);
  }

  return strings;
}

function hasReadableText(value: string) {
  const lettersOrNumbers = value.match(/[A-Za-z0-9]/g)?.length ?? 0;
  return value.length >= 2 && lettersOrNumbers / value.length >= 0.25;
}

function fallbackExtractText(buffer: Buffer) {
  const pdfSource = buffer.toString('latin1');
  const extracted = [
    ...extractLiteralStrings(pdfSource),
    ...extractHexStrings(pdfSource),
  ]
    .map(cleanExtractedText)
    .filter(hasReadableText);

  return cleanExtractedText(extracted.join('\n'));
}

async function extractWithPdfParse(buffer: Buffer) {
  const pdfParseModule = require('pdf-parse') as PdfParseModule | LegacyPdfParse;

  if (typeof pdfParseModule === 'function') {
    const result = await pdfParseModule(buffer);
    return cleanExtractedText(result.text ?? '');
  }

  const legacyDefault = pdfParseModule.default;
  if (typeof legacyDefault === 'function') {
    const result = await (legacyDefault as LegacyPdfParse)(buffer);
    return cleanExtractedText(result.text ?? '');
  }

  if (typeof pdfParseModule.PDFParse === 'function') {
    const data = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    const parser = new pdfParseModule.PDFParse({ data });

    try {
      const result = await parser.getText({
        lineEnforce: true,
        pageJoiner: '\n\n',
      });
      return cleanExtractedText(result.text ?? '');
    } finally {
      await parser.destroy?.();
    }
  }

  throw new Error('The installed pdf-parse package did not expose a usable parser.');
}

function friendlyPdfError(error: unknown) {
  const message = getErrorMessage(error).toLowerCase();

  if (message.includes('password')) {
    return 'This PDF is password-protected. Please upload an unlocked PDF.';
  }

  if (message.includes('invalid') || message.includes('malformed')) {
    return 'This file looks like a PDF, but it appears to be damaged or malformed.';
  }

  return 'Could not extract readable text from this PDF. It may be image-only, encrypted, or malformed.';
}

export async function POST(req: Request) {
  let formData: FormData;

  try {
    formData = await req.formData();
  } catch (error) {
    console.error('PDF upload formData error:', error);
    return jsonResponse(
      { success: false, error: 'Invalid upload request. Please send a multipart form with a PDF file.' },
      400,
    );
  }

  try {
    const uploadedFile = formData.get('file');

    if (!(uploadedFile instanceof File)) {
      return jsonResponse({ success: false, error: 'No PDF file was uploaded.' }, 400);
    }

    const fileName = uploadedFile.name.toLowerCase();
    const declaredPdf =
      uploadedFile.type === 'application/pdf' ||
      uploadedFile.type === 'application/x-pdf' ||
      fileName.endsWith('.pdf');

    if (!declaredPdf) {
      return jsonResponse({ success: false, error: 'Please upload a valid PDF file.' }, 400);
    }

    if (uploadedFile.size <= 0) {
      return jsonResponse({ success: false, error: 'The uploaded PDF is empty.' }, 400);
    }

    if (uploadedFile.size > MAX_FILE_SIZE_BYTES) {
      return jsonResponse(
        { success: false, error: 'The PDF is too large. Please upload a file under 25 MB.' },
        413,
      );
    }

    const arrayBuffer = await uploadedFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!looksLikePdf(buffer)) {
      return jsonResponse({ success: false, error: 'The uploaded file is not a valid PDF.' }, 400);
    }

    let parserError: unknown = null;

    try {
      const text = await extractWithPdfParse(buffer);
      if (text) {
        return jsonResponse({ success: true, text, method: 'pdf-parse' });
      }
    } catch (error) {
      parserError = error;
      console.warn('pdf-parse extraction failed, trying fallback extractor:', error);
    }

    const fallbackText = fallbackExtractText(buffer);
    if (fallbackText) {
      return jsonResponse({ success: true, text: fallbackText, method: 'fallback' });
    }

    return jsonResponse(
      {
        success: false,
        error: friendlyPdfError(parserError),
      },
      422,
    );
  } catch (error) {
    console.error('PDF upload route error:', error);
    return jsonResponse(
      { success: false, error: 'Failed to process PDF file. Please try a different PDF.' },
      500,
    );
  }
}
