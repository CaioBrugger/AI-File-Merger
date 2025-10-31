import React, { useState, useRef, useMemo } from 'react';
import { LanguageSelector } from './components/LanguageSelector';
import { FileUpload } from './components/FileUpload';
import { Loader } from './components/Loader';
import { ErrorAlert } from './components/ErrorAlert';
import { ChunkDownloader } from './components/ChunkDownloader';
import { ResumeFromChunkInput } from './components/ResumeFromChunkInput';
import { TranslateIcon, PauseIcon, PlayIcon, SparklesIcon } from './components/icons';
import { useFileParser } from './hooks/useFileParser';
import { translateTextInChunks, formatTextInChunks, chunkText } from './services/openAiService';
import { LANGUAGES } from './constants';

interface TranslationProgress {
  current: number;
  total: number;
}

interface CompletedChunk {
  chunkNumber: number;
  content: string;
}

type Operation = 'translate' | 'format' | null;

const MAX_RETRIES = 3;
const RETRY_DELAY = 5000; // 5 seconds

const App: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [targetLanguage, setTargetLanguage] = useState<string>(LANGUAGES[0].value);
  const [startChunk, setStartChunk] = useState<number>(1);
  const [activeOperation, setActiveOperation] = useState<Operation>(null);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<TranslationProgress | null>(null);
  const [completedChunks, setCompletedChunks] = useState<CompletedChunk[]>([]);
  const isCancelledRef = useRef(false);

  const { extractedText, isParsing, parsingError } = useFileParser(file);

  const totalChunks = useMemo(() => {
    return chunkText(extractedText).length;
  }, [extractedText]);

  const handleFileChange = (newFile: File | null) => {
    if (activeOperation) {
      isCancelledRef.current = true;
    }
    setActiveOperation(null);
    setIsPaused(false);
    setFile(newFile);
    setError(null);
    setProgress(null);
    setCompletedChunks([]);
    setStartChunk(1);
  };
  
  const handlePauseResume = () => {
    setIsPaused(prev => !prev);
  }

  const handleChunkDownloaded = (chunkNumber: number) => {
    setCompletedChunks(prevChunks => prevChunks.filter(chunk => chunk.chunkNumber !== chunkNumber));
  };

  const handleAllChunksDownloaded = () => {
    setCompletedChunks([]);
  };

  const startOperation = async (operation: 'translate' | 'format') => {
    if (!extractedText) {
      setError('Nenhum texto extraído do arquivo.');
      return;
    }
    
    isCancelledRef.current = false;
    setActiveOperation(operation);
    setIsPaused(false);
    setError(null);
    setProgress({ current: 0, total: 0 });
    
    // Only clear completed chunks if we are starting a fresh job from chunk 1
    if (startChunk === 1) {
      setCompletedChunks([]);
    }

    const onProgress = (p: { current: number; total: number; translatedChunkStream: string }) => {
      setProgress({ current: p.current, total: p.total });
    };

    const onChunkComplete = (chunk: CompletedChunk) => {
      setCompletedChunks(prev => {
        // Avoid duplicates
        if (prev.some(c => c.chunkNumber === chunk.chunkNumber)) {
          return prev;
        }
        return [...prev, chunk].sort((a, b) => a.chunkNumber - b.chunkNumber)
      });
    };

    let retries = 0;
    let success = false;
    let chunkToProcessFrom = startChunk;

    while (retries < MAX_RETRIES && !success && !isCancelledRef.current) {
      try {
        const operationFn = operation === 'translate' ? translateTextInChunks : formatTextInChunks;
        const args: [string, any, any, any, () => boolean, () => boolean, number] = 
          operation === 'translate' 
          ? [extractedText, targetLanguage, onProgress, onChunkComplete, () => isPaused, () => isCancelledRef.current, chunkToProcessFrom]
          : [extractedText, onProgress, onChunkComplete, () => isPaused, () => isCancelledRef.current, chunkToProcessFrom];
        
        await operationFn(...args);
        success = true;

      } catch (e: unknown) {
        if (isCancelledRef.current) break;

        retries++;
        const failedChunk = progress?.current || chunkToProcessFrom;
        chunkToProcessFrom = failedChunk; // Set the next attempt to start from the failed chunk

        if (retries < MAX_RETRIES) {
          const errorMessage = `Falha no chunk ${failedChunk}. Tentando novamente em ${RETRY_DELAY / 1000} segundos... (Tentativa ${retries}/${MAX_RETRIES})`;
          setError(errorMessage);
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
        } else {
          let finalErrorMessage = e instanceof Error ? e.message : 'Ocorreu um erro desconhecido.';
          if (finalErrorMessage.toLowerCase().includes('quota')) {
              finalErrorMessage = 'Você excedeu sua cota de API. Verifique sua conta OpenAI para detalhes de faturamento.';
          }
          setError(`Falha após ${MAX_RETRIES} tentativas. Último erro: ${finalErrorMessage}`);
          console.error(e);
        }
      }
    }

    if (!isCancelledRef.current) {
      setActiveOperation(null);
      setIsPaused(false);
      setProgress(null);
    }
  };
  
  const canStartOperation = file && extractedText && !isParsing && !activeOperation;

  const renderActionButtons = () => {
    if (activeOperation) {
      return (
        <button
          onClick={handlePauseResume}
          className="inline-flex items-center justify-center gap-2 px-8 py-4 bg-indigo-600 text-white font-semibold rounded-lg shadow-lg hover:bg-indigo-500 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-indigo-500"
        >
          {isPaused ? <PlayIcon /> : <PauseIcon />}
          {isPaused ? 'Continuar' : 'Pausar'}
        </button>
      );
    }

    return (
      <div className="flex flex-wrap justify-center gap-4">
        <button
          onClick={() => startOperation('translate')}
          disabled={!canStartOperation}
          className="inline-flex items-center justify-center gap-2 px-8 py-4 bg-indigo-600 text-white font-semibold rounded-lg shadow-lg hover:bg-indigo-500 disabled:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-70 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-indigo-500"
        >
          <TranslateIcon />
          Traduzir
        </button>
        <button
          onClick={() => startOperation('format')}
          disabled={!canStartOperation}
          className="inline-flex items-center justify-center gap-2 px-8 py-4 bg-teal-600 text-white font-semibold rounded-lg shadow-lg hover:bg-teal-500 disabled:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-70 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-teal-500"
        >
          <SparklesIcon />
          Formatar Texto
        </button>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-900 font-sans text-slate-200 flex flex-col items-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-4xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">
            AI PDF Translator
          </h1>
          <p className="text-slate-400 mt-2 text-lg">
            Faça upload de um PDF, escolha um idioma e deixe a IA fazer o resto.
          </p>
        </header>

        <main className="bg-slate-800/50 rounded-2xl shadow-2xl shadow-indigo-900/20 p-6 md:p-8 backdrop-blur-sm border border-slate-700">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <FileUpload onFileChange={handleFileChange} isParsing={isParsing} />
            <LanguageSelector
              selectedLanguage={targetLanguage}
              onLanguageChange={setTargetLanguage}
            />
          </div>

          {file && extractedText && !isParsing && !activeOperation && (
            <div className="mt-6 grid grid-cols-1 gap-6">
              <ResumeFromChunkInput 
                value={startChunk}
                max={totalChunks}
                onChange={setStartChunk}
                disabled={!canStartOperation}
              />
            </div>
          )}

          {file && extractedText && !isParsing && (
            <div className="mt-8 text-center">
              {renderActionButtons()}
            </div>
          )}
          
          {parsingError && <div className="mt-6 text-center text-red-400 bg-red-900/50 p-3 rounded-lg">{parsingError}</div>}
          {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}
          
          <div className="mt-8">
            {activeOperation && progress && (
              <Loader 
                current={progress.current} 
                total={progress.total} 
                isPaused={isPaused}
              />
            )}
            <ChunkDownloader 
              chunks={completedChunks}
              baseFileName={file?.name.replace(/\.[^/.]+$/, '') || 'document'}
              targetLanguage={targetLanguage}
              onChunkDownloaded={handleChunkDownloaded}
              onAllChunksDownloaded={handleAllChunksDownloaded}
            />
          </div>
        </main>
        <footer className="text-center mt-8 text-slate-500 text-sm">
          <p>Powered by OpenAI</p>
        </footer>
      </div>
    </div>
  );
};

export default App;