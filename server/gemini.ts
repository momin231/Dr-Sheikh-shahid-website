import { GoogleGenAI } from '@google/genai';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please attach a billing-enabled API key in Settings > Secrets to use Studio Media Generation.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function generateStudioImage(params: {
  prompt: string;
  imageSize: '1K' | '2K' | '4K';
  aspectRatio: '1:1' | '3:4' | '4:3' | '16:9';
}): Promise<{ dataUrl: string; notes: string; model: string }> {
  const ai = getGeminiClient();
  const model = 'gemini-3-pro-image-preview';

  const response = await ai.models.generateContent({
    model,
    contents: {
      parts: [{ text: params.prompt }],
    },
    config: {
      imageConfig: {
        aspectRatio: params.aspectRatio,
        imageSize: params.imageSize,
      },
    },
  });

  let dataUrl = '';
  const textParts: string[] = [];

  for (const part of response.candidates?.[0]?.content?.parts ?? []) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType ?? 'image/png';
      dataUrl = `data:${mime};base64,${part.inlineData.data}`;
    } else if (part.text) {
      textParts.push(part.text);
    }
  }

  if (!dataUrl) {
    throw new Error('No image was returned by gemini-3-pro-image-preview. Try refining the prompt.');
  }

  return {
    dataUrl,
    notes: textParts.join('\n').trim(),
    model,
  };
}

export async function generateClinicMusic(params: {
  prompt: string;
  mode: 'clip' | 'full';
}): Promise<{ dataUrl: string; notes: string; model: string }> {
  const ai = getGeminiClient();
  const model = params.mode === 'full' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';

  const response = await ai.models.generateContentStream({
    model,
    contents: params.prompt,
  });

  const audioChunks: Buffer[] = [];
  let notes = '';
  let mimeType = 'audio/mpeg';

  for await (const chunk of response) {
    const parts = chunk.candidates?.[0]?.content?.parts;
    if (!parts) continue;
    for (const part of parts) {
      if (part.inlineData?.data) {
        if (audioChunks.length === 0 && part.inlineData.mimeType) {
          mimeType = part.inlineData.mimeType;
        }
        audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
      }
      if (part.text) {
        notes += part.text;
      }
    }
  }

  if (audioChunks.length === 0) {
    throw new Error(`No audio stream was returned by ${model}.`);
  }

  const audioBase64 = Buffer.concat(audioChunks).toString('base64');
  return {
    dataUrl: `data:${mimeType};base64,${audioBase64}`,
    notes: notes.trim(),
    model,
  };
}
