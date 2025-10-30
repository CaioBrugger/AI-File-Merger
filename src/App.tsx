import React, { useState, useCallback, useRef } from 'react';
import { LanguageSelector } from './components/LanguageSelector';
import { FileUpload } from './components/FileUpload';
import { TranslationOutput } from './components/TranslationOutput';
import { Loader } from './components/Loader';
import { ErrorAlert } from './components/ErrorAlert';
import { TranslateIcon, PauseIcon, PlayIcon, DownloadIcon, SparklesIcon } from './components/icons';
import { usePdfParser } from './hooks/usePdfParser';
import { translateTextInChunks, formatTextInChunks } from './services/openAiService';
import { LANGUAGES } from './constants';

// marked.js is loaded from a CDN, so we need to declare the global variable for TypeScript
declare const marked: any;

interface TranslationProgress {
  current: number;
  total: number;
}

type Operation = 'translate' | 'format' | null;

const App: React.FC = () => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [targetLanguage, setTargetLanguage] = useState<string>(LANGUAGES[0].value);
  const [outputText, setOutputText] = useState<string>('');
  const [activeOperation, setActiveOperation] = useState<Operation>(null);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<TranslationProgress | null>(null);
  const [outputTitle, setOutputTitle] = useState<string>('Resultado');
  const isCancelledRef = useRef(false);
  const outputTextRef = useRef<string>('');

  const { extractedText, isParsing, parsingError } = usePdfParser(pdfFile);

  const handleFileChange = (file: File | null) => {
    if (activeOperation) {
      isCancelledRef.current = true;
    }
    setActiveOperation(null);
    setIsPaused(false);
    setPdfFile(file);
    setOutputText('');
    outputTextRef.current = '';
    setError(null);
    setProgress(null);
  };
  
  const handlePauseResume = () => {
    setIsPaused(prev => !prev);
  }

  const startOperation = async (operation: 'translate' | 'format') => {
    if (!extractedText) {
      setError('Nenhum texto extraído do PDF.');
      return;
    }
    
    isCancelledRef.current = false;
    setActiveOperation(operation);
    setIsPaused(false);
    setError(null);
    setOutputText('');
    outputTextRef.current = '';
    setProgress({ current: 0, total: 0 });
    setOutputTitle(operation === 'translate' ? `Tradução para ${targetLanguage}` : 'Texto Formatado');

    let updateCounter = 0;
    const UPDATE_FREQUENCY = 200; // Update UI every 200 chunks (increased from 50)

    const onProgress = (p: { current: number; total: number; translatedChunkStream: string }) => {
      setProgress({ current: p.current, total: p.total });
      
      // Accumulate text in ref (doesn't trigger re-render)
      outputTextRef.current += p.translatedChunkStream;
      updateCounter++;
      
      // Only update the state (and trigger re-render) periodically
      if (updateCounter >= UPDATE_FREQUENCY) {
        setOutputText(outputTextRef.current);
        updateCounter = 0;
      }
    };

    try {
      if (operation === 'translate') {
        await translateTextInChunks(extractedText, targetLanguage, onProgress, () => isPaused, () => isCancelledRef.current);
      } else {
        await formatTextInChunks(extractedText, onProgress, () => isPaused, () => isCancelledRef.current);
      }
      
      // Final update to ensure all text is displayed
      setOutputText(outputTextRef.current);
      
    } catch (e: unknown) {
      if (!isCancelledRef.current) {
        let errorMessage = e instanceof Error ? e.message : 'Ocorreu um erro desconhecido.';
        if (errorMessage.toLowerCase().includes('quota')) {
            errorMessage = 'Você excedeu sua cota de API. Verifique sua conta OpenAI para detalhes de faturamento.';
        }
        setError(errorMessage);
        console.error(e);
      }
    } finally {
      if (!isCancelledRef.current) {
        setActiveOperation(null);
        setIsPaused(false);
        setProgress(null);
      }
    }
  };
  
  const handleDownload = (format: 'md' | 'doc') => {
    if (!outputText) return;

    const originalFileName = pdfFile?.name.replace(/\.pdf$/i, '') || 'document';
    const suffix = outputTitle.startsWith('Tradução') ? targetLanguage : 'formatted';
    const fileName = `${originalFileName}_${suffix}.${format}`;
    
    let blob;
    if (format === 'doc') {
        if (typeof marked === 'undefined') {
            setError('Não foi possível gerar o arquivo .doc porque uma biblioteca necessária está faltando.');
            return;
        }
        const htmlContent = marked.parse(outputText);
        const htmlString = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${outputTitle}</title></head><body>${htmlContent}</body></html>`;
        blob = new Blob([htmlString], { type: 'application/msword' });
    } else {
        blob = new Blob([outputText], { type: 'text/markdown;charset=utf-8' });
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const canStartOperation = pdfFile && extractedText && !isParsing && !activeOperation;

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

          {pdfFile && extractedText && !isParsing && (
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
            {outputText && (
              <TranslationOutput text={outputText} targetLanguage={targetLanguage} title={outputTitle} />
            )}
            {!activeOperation && outputText && (
              <div className="mt-6 text-center flex flex-wrap justify-center gap-4">
                <button
                  onClick={() => handleDownload('md')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-sky-600 text-white font-semibold rounded-lg shadow-lg hover:bg-sky-500 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-sky-500"
                >
                  <DownloadIcon />
                  Download (.md)
                </button>
                <button
                  onClick={() => handleDownload('doc')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg shadow-lg hover:bg-blue-500 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-blue-500"
                >
                  <DownloadIcon />
                  Download (.doc)
                </button>
              </div>
            )}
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