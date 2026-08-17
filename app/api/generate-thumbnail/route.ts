import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 120;

type ThumbnailResponse =
  | { success: true; imageUrl: string; model: string; contentType: string }
  | { success: false; error: string; attempts?: ModelAttempt[] };

type GenerateThumbnailBody = {
  prompt?: unknown;
};

type ImageModelConfig = {
  id: string;
  steps: number;
  guidanceScale?: number;
};

type ModelAttempt = {
  model: string;
  status?: number;
  error: string;
};

const HUGGING_FACE_MODEL_URL = 'https://api-inference.huggingface.co/models';
const REQUEST_TIMEOUT_MS = 70_000;
const MAX_PROMPT_LENGTH = 1_500;

const IMAGE_MODELS: ImageModelConfig[] = [
  { id: 'Qwen/Qwen-Image', steps: 28, guidanceScale: 4 },
  { id: 'black-forest-labs/FLUX.1-schnell', steps: 4 },
  { id: 'stabilityai/stable-diffusion-xl-base-1.0', steps: 30, guidanceScale: 7 },
];

const NEGATIVE_PROMPT = [
  'blurry',
  'low resolution',
  'bad quality',
  'cropped',
  'distorted face',
  'extra fingers',
  'watermark',
  'logo',
  'random text',
  'text artifacts',
].join(', ');

function jsonResponse(body: ThumbnailResponse, status = 200) {
  return NextResponse.json(body, { status });
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'Unknown error';
}

async function readRequestBody(req: Request) {
  try {
    return (await req.json()) as GenerateThumbnailBody;
  } catch {
    return null;
  }
}

function buildThumbnailPrompt(prompt: string) {
  return [
    prompt,
    'YouTube thumbnail artwork, 16:9 composition, strong subject separation, high contrast, cinematic lighting, sharp details, clickable editorial style, no readable text unless explicitly requested',
  ].join('. ');
}

function getModelUrl(modelId: string) {
  return `${HUGGING_FACE_MODEL_URL}/${modelId
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')}`;
}

async function readHuggingFaceError(response: Response) {
  const contentType = response.headers.get('content-type') ?? '';

  try {
    if (contentType.includes('application/json')) {
      const data = (await response.json()) as {
        error?: unknown;
        estimated_time?: unknown;
        message?: unknown;
      };
      const parts = [
        typeof data.error === 'string' ? data.error : '',
        typeof data.message === 'string' ? data.message : '',
        typeof data.estimated_time === 'number'
          ? `Estimated warmup: ${Math.ceil(data.estimated_time)}s`
          : '',
      ].filter(Boolean);
      return parts.join(' ') || response.statusText || 'Hugging Face returned an error.';
    }

    const text = await response.text();
    return text || response.statusText || 'Hugging Face returned an error.';
  } catch {
    return response.statusText || 'Hugging Face returned an unreadable error.';
  }
}

async function callHuggingFaceModel({
  model,
  prompt,
  hfToken,
}: {
  model: ImageModelConfig;
  prompt: string;
  hfToken: string;
}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(
      getModelUrl(model.id),
      {
        method: 'POST',
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${hfToken}`,
          Accept: 'image/png,image/jpeg,image/webp,application/json',
          'Content-Type': 'application/json',
          'x-use-cache': 'false',
        },
        body: JSON.stringify({
          inputs: buildThumbnailPrompt(prompt),
          options: {
            use_cache: false,
            wait_for_model: false,
          },
          parameters: {
            width: 1280,
            height: 720,
            num_inference_steps: model.steps,
            negative_prompt: NEGATIVE_PROMPT,
            ...(model.guidanceScale
              ? { guidance_scale: model.guidanceScale }
              : {}),
          },
        }),
      },
    );

    const contentType =
      response.headers.get('content-type')?.split(';')[0]?.trim() ||
      'application/octet-stream';

    if (!response.ok) {
      return {
        ok: false as const,
        status: response.status,
        error: await readHuggingFaceError(response),
      };
    }

    if (!contentType.startsWith('image/')) {
      return {
        ok: false as const,
        status: response.status,
        error: `Expected an image response, but Hugging Face returned ${contentType}.`,
      };
    }

    const arrayBuffer = await response.arrayBuffer();
    const imageBuffer = Buffer.from(arrayBuffer);

    if (imageBuffer.length === 0) {
      return {
        ok: false as const,
        status: response.status,
        error: 'Hugging Face returned an empty image response.',
      };
    }

    return {
      ok: true as const,
      imageUrl: `data:${contentType};base64,${imageBuffer.toString('base64')}`,
      contentType,
    };
  } catch (error) {
    return {
      ok: false as const,
      error:
        error instanceof DOMException && error.name === 'AbortError'
          ? `Timed out after ${Math.round(REQUEST_TIMEOUT_MS / 1000)} seconds.`
          : getErrorMessage(error),
    };
  } finally {
    clearTimeout(timeout);
  }
}

function shouldStopRetrying(attempt: ModelAttempt) {
  return attempt.status === 401 || attempt.status === 403;
}

function buildFinalError(attempts: ModelAttempt[]) {
  const authFailure = attempts.find((attempt) => shouldStopRetrying(attempt));
  if (authFailure) {
    return 'Hugging Face rejected the request. Check that HF_TOKEN is valid and has Inference permissions.';
  }

  const coldStart = attempts.every((attempt) => attempt.status === 503);
  if (coldStart) {
    return 'All thumbnail models are warming up on Hugging Face. Please try again shortly.';
  }

  return 'Thumbnail generation failed across all fallback models. Please simplify the prompt and try again.';
}

export async function POST(req: Request) {
  try {
    const body = await readRequestBody(req);
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';

    if (!prompt) {
      return jsonResponse(
        { success: false, error: 'Prompt is required to generate a thumbnail.' },
        400,
      );
    }

    if (prompt.length > MAX_PROMPT_LENGTH) {
      return jsonResponse(
        {
          success: false,
          error: `Prompt is too long. Please keep it under ${MAX_PROMPT_LENGTH} characters.`,
        },
        400,
      );
    }

    const hfToken = process.env.HF_TOKEN?.trim();
    if (!hfToken) {
      return jsonResponse(
        {
          success: false,
          error:
            'HF_TOKEN is missing. Add it to .env.local and restart the Next.js dev server.',
        },
        500,
      );
    }

    const attempts: ModelAttempt[] = [];

    for (const model of IMAGE_MODELS) {
      const result = await callHuggingFaceModel({ model, prompt, hfToken });

      if (result.ok) {
        return jsonResponse({
          success: true,
          imageUrl: result.imageUrl,
          model: model.id,
          contentType: result.contentType,
        });
      }

      attempts.push({
        model: model.id,
        status: result.status,
        error: result.error,
      });

      console.warn('Thumbnail model attempt failed:', attempts.at(-1));

      if (shouldStopRetrying(attempts.at(-1)!)) {
        break;
      }
    }

    return jsonResponse(
      {
        success: false,
        error: buildFinalError(attempts),
        attempts,
      },
      502,
    );
  } catch (error) {
    console.error('Thumbnail route server error:', error);
    return jsonResponse(
      {
        success: false,
        error: 'Failed to process thumbnail generation request.',
      },
      500,
    );
  }
}
