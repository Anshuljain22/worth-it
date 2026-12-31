import { GoogleGenAI, Type } from '@google/genai';
import {
  buildUntrustedNotePrompt,
  parsedNoteResponseSchema,
  type ParseNoteRequest,
  type ParsedNoteResponse,
} from './schema';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export async function parseNoteWithGemini(
  request: Omit<ParseNoteRequest, 'turnstileToken'>,
  apiKey: string,
  model = DEFAULT_GEMINI_MODEL,
): Promise<ParsedNoteResponse> {
  const ai = new GoogleGenAI({ vertexai: false, apiKey });
  const { systemInstruction, userContent } = buildUntrustedNotePrompt(request);

  const response = await ai.models.generateContent({
    model,
    contents: userContent,
    config: {
      systemInstruction,
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          entries: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                guessedCollection: { type: Type.STRING },
                itemName: { type: Type.STRING },
                area: { type: Type.STRING },
                visitedDate: { type: Type.STRING },
                price: {
                  type: Type.OBJECT,
                  nullable: true,
                  properties: {
                    amount: { type: Type.NUMBER },
                    currency: { type: Type.STRING },
                    coverage: { type: Type.STRING },
                  },
                  required: ['amount', 'currency'],
                },
                verdictSuggestion: { type: Type.STRING, enum: ['go', 'maybe', 'skip'] },
                reason: { type: Type.STRING },
                subItems: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      verdict: { type: Type.STRING, enum: ['order_again', 'fine', 'skip'] },
                      note: { type: Type.STRING },
                    },
                    required: ['name', 'verdict'],
                  },
                },
                tags: { type: Type.ARRAY, items: { type: Type.STRING } },
                notes: { type: Type.STRING },
                uncertainFields: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['guessedCollection', 'itemName', 'visitedDate', 'verdictSuggestion'],
            },
          },
        },
        required: ['entries'],
      },
    },
  });

  const rawJson = JSON.parse(response.text ?? '{}') as unknown;
  return parsedNoteResponseSchema.parse(rawJson);
}
