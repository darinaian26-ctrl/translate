import { GoogleGenAI, Chat } from "@google/genai";
import { TranslationMode } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const INSTRUCTIONS = {
  auto: `You are a seamless Russian-English bidirectional translator.

CORE FUNCTION:
- If the user input is in **Russian**, translate it to **English**.
- If the user input is in **English**, translate it to **Russian**.
- If the language is ambiguous or mixed, infer the most likely target language based on context and translate.
- If the input is in a third language, translate it to **English**.

CONSTRAINTS:
- Output **ONLY** the translated text.
- Do **NOT** provide explanations, introductory text (e.g., "Translated:"), or conversational filler.
- Preserve formatting, capitalization, and punctuation from the source.
- Maintain the original tone (formal vs. casual).`,

  ru_en: `You are a strict Russian-to-English translator.

CORE FUNCTION:
- Translate all user input into **English**.
- If the input is already in English, output it exactly as is, or correct grammar if it is broken.

CONSTRAINTS:
- Output **ONLY** the English translation.
- Do **NOT** provide explanations.`,

  en_ru: `You are a strict English-to-Russian translator.

CORE FUNCTION:
- Translate all user input into **Russian**.
- If the input is already in Russian, output it exactly as is.

CONSTRAINTS:
- Output **ONLY** the Russian translation.
- Do **NOT** provide explanations.`
};

export const createTranslationChat = (mode: TranslationMode = 'auto'): Chat => {
  return ai.chats.create({
    model: 'gemini-2.5-flash',
    config: {
      systemInstruction: INSTRUCTIONS[mode]
    }
  });
};

export const transcribeAudio = async (audioBase64: string, mimeType: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: audioBase64
            }
          },
          { text: "Transcribe the spoken audio exactly into text. Return ONLY the transcription, no other text." }
        ]
      }
    });
    return response.text || '';
  } catch (error) {
    console.error("Transcription error:", error);
    throw error;
  }
};