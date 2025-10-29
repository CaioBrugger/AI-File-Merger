import React, { useState, useCallback, useRef } from 'react';
import { LanguageSelector } from './components/LanguageSelector';
import { FileUpload } from './components/FileUpload';
import { TranslationOutput } from './components/TranslationOutput';
import { Loader } from './components/Loader';
import { ErrorAlert } from './components/ErrorAlert';
import { TranslateIcon, PauseIcon, PlayIcon, DownloadIcon } from './components/icons';
import { usePdfParser } from './hooks/usePdfParser';
import { translateTextInChunks } from './services/openAiService';
import { LANGUAGES } from './constants';

// marked.js is loaded from a CDN, so we need to declare the global variable for TypeScript
declare const marked: any;

interface TranslationProgress {
  current: number;
  total: number;
}

const App: React.FC = () => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [targetLanguage, setTargetLanguage] = useState<string>(LANGUAGES[0].value);
  const [translatedText, setTranslatedText] = useState<string>('');
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [translationProgress, setTranslationProgress] = useState<TranslationProgress | null>(null);
  const isCancelledRef = useRef(false);

  const { extractedText, isParsing, parsingError } = usePdfParser(pdfFile);

  const handleFileChange = (file: File | null) => {
    if (isTranslating) {
      isCancelledRef.current = true;
    }
    setIsTranslating(false);
    setIsPaused(false);
    setPdfFile(file);
    setTranslatedText('');
    setError(null);
    setTranslationProgress(null);
  };
  
  const handlePauseResume = () => {
    setIsPaused(prev => !prev);
  }

  const handleTranslate = useCallback(async () => {
    if (!extractedText || !targetLanguage) {
      setError('No text extracted from PDF or no language selected.');
      return;
    }
    
    isCancelledRef.current = false;
    setIsTranslating(true);
    setIsPaused(false);
    setError(null);
    setTranslatedText('');
    setTranslationProgress({ current: 0, total: 0 });

    try {
      await translateTextInChunks(
        extractedText, 
        targetLanguage, 
        (progress) => { // onProgress
          setTranslationProgress({ current: progress.current, total: progress.total });
          setTranslatedText((prev) => prev + progress.translatedChunkStream);
        },
        async () => {}, // onChunkComplete (no-op as we are not saving to docs anymore)
        () => isPaused,
        () => isCancelledRef.current
      );
    } catch (e: unknown) {
      if (!isCancelledRef.current) {
        let errorMessage = e instanceof Error ? e.message : 'An unknown error occurred.';
        
        if (errorMessage.toLowerCase().includes('quota')) {
            errorMessage = 'You have exceeded your API quota. Please check your OpenAI account for billing details and rate limits.';
        }
        
        setError(errorMessage);
        console.error(e);
      }
    } finally {
      if (!isCancelledRef.current) {
        setIsTranslating(false);
        setIsPaused(false);
        setTranslationProgress(null);
      }
    }
  }, [extractedText, targetLanguage, isPaused]);
  
  const handleDownloadMd = () => {
    if (!translatedText) return;
    const blob = new Blob([translatedText], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const originalFileName = pdfFile?.name.replace(/\.pdf$/i, '') || 'translation';
    link.download = `${originalFileName}_${targetLanguage}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadDoc = () => {
    if (!translatedText) return;

    if (typeof marked === 'undefined') {
      setError('Could not generate .doc file because a required library is missing.');
      return;
    }

    const htmlContent = marked.parse(translatedText);
    const htmlString = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8">
          <title>Translation</title>
        </head>
        <body>
          ${htmlContent}
        </body>
      </html>
    `;

    const blob = new Blob([htmlString], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const originalFileName = pdfFile?.name.replace(/\.pdf$/i, '') || 'translation';
    link.download = `${originalFileName}_${targetLanguage}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const canStartTranslate = pdfFile && extractedText && !isParsing && !isTranslating;

  const getButtonState = () => {
    if (isTranslating) {
      if (isPaused) {
        return {
          text: 'Resume',
          icon: <PlayIcon />,
          action: handlePauseResume,
          disabled: false,
        };
      }
      return {
        text: 'Pause',
        icon: <PauseIcon />,
        action: handlePauseResume,
        disabled: false,
      };
    }
    return {
      text: 'Translate',
      icon: <TranslateIcon />,
      action: handleTranslate,
      disabled: !canStartTranslate,
    };
  };

  const buttonState = getButtonState();

  return (
    <div className="min-h-screen bg-slate-900 font-sans text-slate-200 flex flex-col items-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-4xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">
            AI PDF Translator
          </h1>
          <p className="text-slate-400 mt-2 text-lg">
            Upload a PDF, choose a language, and let AI do the rest.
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
              <button
                onClick={buttonState.action}
                disabled={buttonState.disabled}
                className="inline-flex items-center justify-center gap-2 px-8 py-4 bg-indigo-600 text-white font-semibold rounded-lg shadow-lg hover:bg-indigo-500 disabled:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-70 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-indigo-500"
              >
                {buttonState.icon}
                {buttonState.text}
              </button>
            </div>
          )}
          
          {parsingError && <div className="mt-6 text-center text-red-400 bg-red-900/50 p-3 rounded-lg">{parsingError}</div>}
          {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}
          
          <div className="mt-8">
            {isTranslating && translationProgress && (
              <Loader 
                current={translationProgress.current} 
                total={translationProgress.total} 
                isPaused={isPaused}
              />
            )}
            {translatedText && (
              <TranslationOutput text={translatedText} targetLanguage={targetLanguage} />
            )}
            {!isTranslating && translatedText && (
              <div className="mt-6 text-center flex flex-wrap justify-center gap-4">
                <button
                  onClick={handleDownloadMd}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-sky-600 text-white font-semibold rounded-lg shadow-lg hover:bg-sky-500 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-sky-500"
                >
                  <DownloadIcon />
                  Download (.md)
                </button>
                <button
                  onClick={handleDownloadDoc}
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