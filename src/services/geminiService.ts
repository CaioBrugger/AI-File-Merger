import { GoogleGenAI } from "@google/genai";

const CHUNK_SIZE = 15000; // Max characters per chunk to stay within API limits

// Helper function to split text into chunks
const chunkText = (text: string): string[] => {
  const chunks: string[] = [];
  let i = 0;
  while (i < text.length) {
    let endIndex = i + CHUNK_SIZE;
    if (endIndex < text.length) {
      // Try to find a natural break (end of paragraph) to avoid splitting mid-sentence
      const lastParagraphBreak = text.lastIndexOf('\n\n', endIndex);
      if (lastParagraphBreak > i + (CHUNK_SIZE / 2)) { // Only break if it's a reasonable chunk size
        endIndex = lastParagraphBreak;
      }
    }
    chunks.push(text.substring(i, endIndex));
    i = endIndex;
  }
  return chunks;
};

export const translateTextInChunks = async (
  textToTranslate: string,
  targetLanguage: string,
  onProgress: (progress: { current: number; total: number; translatedChunkStream: string }) => void,
  onChunkComplete: (translatedChunk: string) => Promise<void>,
  getIsPaused: () => boolean,
  getIsCancelled: () => boolean
): Promise<void> => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API key is not configured. Please ensure it is set up correctly.");
  }
  
  if (!textToTranslate) {
    return;
  }

  const ai = new GoogleGenAI({ apiKey });
  const textChunks = chunkText(textToTranslate);
  const totalChunks = textChunks.length;

  for (let i = 0; i < totalChunks; i++) {
    if (getIsCancelled()) {
      console.log('Translation cancelled.');
      return;
    }

    // Signal the start of a new chunk
    onProgress({ current: i + 1, total: totalChunks, translatedChunkStream: '' });

    while (getIsPaused()) {
      await new Promise(resolve => setTimeout(resolve, 200)); // wait 200ms before checking again
      if (getIsCancelled()) {
        console.log('Translation cancelled while paused.');
        return;
      }
    }
    
    const chunk = textChunks[i];
    
    const prompt = `
      You are an expert multilingual translator specializing in academic and theological texts.
      Your task is to translate the following text into ${targetLanguage}.

      IMPORTANT INSTRUCTIONS:
      1. The source text may contain passages in their original languages, such as Biblical Hebrew or Greek, often with diacritics or vowel points.
      2. You MUST preserve these original language passages EXACTLY as they are, without translating them.
      3. Ensure that when you output these preserved passages (especially Hebrew), the characters and their associated vowel points (nikkud) are encoded correctly so they will render properly in a right-to-left (RTL) context.
      4. Translate all other text surrounding these passages into ${targetLanguage}.
      5. Maintain the original formatting (paragraphs, line breaks) of the document.
      6. Do not add any extra commentary, headers, or footers. Provide only the translation mixed with the preserved original-language text.
      7. Format the final output using Markdown for a clean and organized presentation. Use headings, lists, bold text, and other elements where appropriate to improve readability.

      --- TEXT TO TRANSLATE ---
      ${chunk}
      --- END OF TEXT ---
      `;

    try {
      const responseStream = await ai.models.generateContentStream({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      let fullChunkTranslation = '';
      for await (const chunk of responseStream) {
        if (getIsCancelled()) {
          console.log('Translation cancelled during stream.');
          return; 
        }
        const translatedChunkStream = chunk.text;
        fullChunkTranslation += translatedChunkStream;
        onProgress({ current: i + 1, total: totalChunks, translatedChunkStream });
      }

      await onChunkComplete(fullChunkTranslation);

    } catch (error) {
      console.error(`Error translating chunk ${i + 1}:`, error);
      if (!getIsCancelled()) {
        const originalMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
        throw new Error(`Failed to call the Gemini API: ${originalMessage}`);
      }
    }

    // Add a delay between chunks to avoid hitting API rate limits
    if (i < totalChunks - 1) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
};