import OpenAI from 'openai';

const CHUNK_SIZE = 4000;

export const chunkText = (text: string): string[] => {
  if (!text) return [];
  const chunks: string[] = [];
  let i = 0;
  while (i < text.length) {
    let endIndex = i + CHUNK_SIZE;
    if (endIndex < text.length) {
      const lastParagraphBreak = text.lastIndexOf('\n\n', endIndex);
      if (lastParagraphBreak > i + (CHUNK_SIZE / 2)) {
        endIndex = lastParagraphBreak;
      }
    }
    chunks.push(text.substring(i, endIndex));
    i = endIndex;
  }
  return chunks;
};

const processStream = async (
    stream: any,
    onProgress: (progress: { translatedChunkStream: string }) => void,
    getIsCancelled: () => boolean
): Promise<string> => {
    let fullChunkContent = '';
    for await (const part of stream) {
        if (getIsCancelled()) {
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
    onChunkComplete: (chunk: { chunkNumber: number; content: string }) => void,
    getIsPaused: () => boolean,
    getIsCancelled: () => boolean,
    startFromChunk: number
) => {
    const apiKey = import.meta.env.VITE_OPENAI_API_KEY;
    if (!apiKey) {
        throw new Error("OpenAI API key is not configured. Please set VITE_OPENAI_API_KEY in your .env.local file.");
    }
    if (!textToProcess) return;

    const openai = new OpenAI({ apiKey, dangerouslyAllowBrowser: true });
    const textChunks = chunkText(textToProcess);
    const totalChunks = textChunks.length;

    for (let i = startFromChunk - 1; i < totalChunks; i++) {
        if (getIsCancelled()) return;

        onProgress({ current: i + 1, total: totalChunks, translatedChunkStream: '' });

        while (getIsPaused()) {
            await new Promise(resolve => setTimeout(resolve, 200));
            if (getIsCancelled()) return;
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

            const fullTranslatedChunk = await processStream(
                stream,
                (progress) => onProgress({ current: i + 1, total: totalChunks, ...progress }),
                getIsCancelled
            );

            if (fullTranslatedChunk) {
                onChunkComplete({ chunkNumber: i + 1, content: fullTranslatedChunk });
            }

        } catch (error) {
            console.error(`Error processing chunk ${i + 1}:`, error);
            if (!getIsCancelled()) {
                if (error instanceof OpenAI.APIError) {
                    let message = `OpenAI API Error: ${error.status} ${error.name}.`;
                    if (error.code === 'insufficient_quota') {
                        message = 'Você excedeu sua cota de API da OpenAI. Verifique seu plano e detalhes de faturamento.';
                    } else if (error.code === 'invalid_api_key') {
                        message = 'Chave de API da OpenAI inválida. Verifique sua chave e tente novamente.';
                    }
                    throw new Error(message);
                }
                const originalMessage = error instanceof Error ? error.message : 'Ocorreu um erro desconhecido.';
                throw new Error(`Falha ao chamar a API da OpenAI: ${originalMessage}`);
            }
        }
    }
};

export const translateTextInChunks = (
    textToTranslate: string,
    targetLanguage: string,
    onProgress: (progress: { current: number; total: number; translatedChunkStream: string }) => void,
    onChunkComplete: (chunk: { chunkNumber: number; content: string }) => void,
    getIsPaused: () => boolean,
    getIsCancelled: () => boolean,
    startFromChunk: number
) => {
    const systemPrompt = `You are a professional translator. Your task is to translate the following text into ${targetLanguage}.
The text is a chunk from a larger document. Maintain the original formatting, including markdown elements like headers, lists, and bold text.
Translate the content accurately and naturally, preserving the context and tone of the original document.
Do not add any comments, introductions, or summaries. Only provide the translated text.`;
    return executeApiCallInChunks(textToTranslate, systemPrompt, onProgress, onChunkComplete, getIsPaused, getIsCancelled, startFromChunk);
};

export const formatTextInChunks = (
    textToFormat: string,
    onProgress: (progress: { current: number; total: number; translatedChunkStream: string }) => void,
    onChunkComplete: (chunk: { chunkNumber: number; content: string }) => void,
    getIsPaused: () => boolean,
    getIsCancelled: () => boolean,
    startFromChunk: number
) => {
    const systemPrompt = `You are an expert document formatter. Your task is to analyze the following text chunk and reformat it using Markdown for better readability and structure.
- Identify headings, subheadings, lists (bulleted or numbered), and key phrases.
- Use Markdown syntax (e.g., # for H1, ## for H2, * or - for list items, ** for bold) to structure the content.
- Correct any obvious OCR errors or formatting inconsistencies.
- Ensure paragraphs are well-defined.
- Do not alter the original language or content of the text.
- Do not add any comments, introductions, or summaries. Only provide the reformatted text as a Markdown string.`;
    return executeApiCallInChunks(textToFormat, systemPrompt, onProgress, onChunkComplete, getIsPaused, getIsCancelled, startFromChunk);
};