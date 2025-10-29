import OpenAI from 'openai';

const CHUNK_SIZE = 4000; // Max characters per chunk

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

const processStream = async (
    stream: any, // Using `any` for stream type as it can vary
    onProgress: (progress: { translatedChunkStream: string }) => void,
    getIsCancelled: () => boolean
): Promise<string> => {
    let fullChunkContent = '';
    for await (const part of stream) {
        if (getIsCancelled()) {
            console.log('Operation cancelled during stream.');
            if (stream.controller?.abort) stream.controller.abort();
            return '';
        }
        const contentStream = part.choices[0]?.delta?.content || '';
        if (contentStream) {
            fullChunkContent += contentStream;
            onProgress({ translatedChunkStream: contentStream });
        }
    }
    return fullChunkContent;
};

const executeApiCallInChunks = async (
    textToProcess: string,
    systemPrompt: string,
    onProgress: (progress: { current: number; total: number; translatedChunkStream: string }) => void,
    getIsPaused: () => boolean,
    getIsCancelled: () => boolean
) => {
    const apiKey = import.meta.env.VITE_OPENAI_API_KEY;
    if (!apiKey) {
        throw new Error("OpenAI API key is not configured. Please set VITE_OPENAI_API_KEY in your .env.local file.");
    }
    if (!textToProcess) return;

    const openai = new OpenAI({ apiKey, dangerouslyAllowBrowser: true });
    const textChunks = chunkText(textToProcess);
    const totalChunks = textChunks.length;

    for (let i = 0; i < totalChunks; i++) {
        if (getIsCancelled()) {
            console.log('Operation cancelled.');
            return;
        }

        onProgress({ current: i + 1, total: totalChunks, translatedChunkStream: '' });

        while (getIsPaused()) {
            await new Promise(resolve => setTimeout(resolve, 200));
            if (getIsCancelled()) {
                console.log('Operation cancelled while paused.');
                return;
            }
        }

        const chunk = textChunks[i];

        try {
            const stream = await openai.chat.completions.create({
                model: 'gpt-4o-mini',
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: chunk }
                ],
                stream: true,
            });

            await processStream(
                stream,
                (progress) => onProgress({ current: i + 1, total: totalChunks, ...progress }),
                getIsCancelled
            );

        } catch (error) {
            console.error(`Error processing chunk ${i + 1}:`, error);
            if (!getIsCancelled()) {
                if (error instanceof OpenAI.APIError) {
                    let message = `OpenAI API Error: ${error.status} ${error.name}.`;
                    if (error.code === 'insufficient_quota') {
                        message = 'You have exceeded your OpenAI API quota. Please check your plan and billing details.';
                    } else if (error.code === 'invalid_api_key') {
                        message = 'Invalid OpenAI API key. Please check your API key and try again.';
                    }
                    throw new Error(message);
                }
                const originalMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
                throw new Error(`Failed to call the OpenAI API: ${originalMessage}`);
            }
        }

        if (i < totalChunks - 1) {
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
    }
};

export const translateTextInChunks = (
    textToTranslate: string,
    targetLanguage: string,
    onProgress: (progress: { current: number; total: number; translatedChunkStream: string }) => void,
    getIsPaused: () => boolean,
    getIsCancelled: () => boolean
) => {
    const systemPrompt = `
      You are an expert multilingual translator specializing in academic and theological texts.
      Your task is to translate the user's text into ${targetLanguage}.

      IMPORTANT INSTRUCTIONS:
      1. The source text may contain passages in their original languages, such as Biblical Hebrew or Greek, often with diacritics or vowel points.
      2. You MUST preserve these original language passages EXACTLY as they are, without translating them.
      3. Ensure that when you output these preserved passages (especially Hebrew), the characters and their associated vowel points (nikkud) are encoded correctly so they will render properly in a right-to-left (RTL) context.
      4. Translate all other text surrounding these passages into ${targetLanguage}.
      5. Maintain the original formatting (paragraphs, line breaks) of the document.
      6. Do not add any extra commentary, headers, or footers. Provide only the translation mixed with the preserved original-language text.
      7. Structure the output using Markdown for excellent readability. Actively identify sections and create a clear hierarchy using headings (#), subheadings (##, ###), and bullet points (*). Use bold text (**text**) to emphasize key terms. This is crucial for making the document easy to navigate.
    `;
    return executeApiCallInChunks(textToTranslate, systemPrompt, onProgress, getIsPaused, getIsCancelled);
};

export const formatTextInChunks = (
    textToFormat: string,
    onProgress: (progress: { current: number; total: number; translatedChunkStream: string }) => void,
    getIsPaused: () => boolean,
    getIsCancelled: () => boolean
) => {
    const systemPrompt = `
      You are an expert document formatter. Your task is to analyze the following text and structure it using Markdown for excellent readability.
      
      IMPORTANT INSTRUCTIONS:
      1. Do NOT translate the text. Keep it in its original language.
      2. Actively identify sections, topics, and key points to create a clear hierarchy.
      3. Use Markdown headings (#), subheadings (##, ###), and bullet points (*) to organize the content.
      4. Use bold text (**text**) to emphasize important terms or conclusions.
      5. Maintain the original meaning and paragraph structure where appropriate.
      6. Do not add any extra commentary, headers, or footers. Provide only the formatted text.
    `;
    return executeApiCallInChunks(textToFormat, systemPrompt, onProgress, getIsPaused, getIsCancelled);
};