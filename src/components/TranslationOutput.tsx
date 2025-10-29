import React, { useState, useRef, useEffect, useMemo } from 'react';
import { CopyIcon, CheckIcon } from './icons';

// marked.js is loaded from a CDN, so we need to declare the global variable for TypeScript
declare const marked: any;

interface TranslationOutputProps {
  text: string;
  targetLanguage: string;
  title: string;
}

const RTL_LANGUAGES = ['Arabic', 'Hebrew'];

export const TranslationOutput: React.FC<TranslationOutputProps> = ({ text, targetLanguage, title }) => {
  const [copied, setCopied] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);
  
  const isRtl = RTL_LANGUAGES.includes(targetLanguage);

  useEffect(() => {
    // Auto-scroll to the bottom as new text streams in
    if (outputRef.current) {
      // Check if user is near the bottom before auto-scrolling
      const { scrollHeight, scrollTop, clientHeight } = outputRef.current;
      const isScrolledToBottom = scrollHeight - scrollTop <= clientHeight + 50; // 50px buffer
      if (isScrolledToBottom) {
        outputRef.current.scrollTop = outputRef.current.scrollHeight;
      }
    }
  }, [text]);

  const handleCopy = () => {
    // The 'text' prop contains the raw Markdown string, which is what we want to copy.
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const processedHtml = useMemo(() => {
    if (typeof marked !== 'undefined') {
      // Configure marked to treat newlines as <br> tags, which is common for AI output.
      marked.setOptions({ breaks: true });
      return marked.parse(text || ''); // Ensure text is not null/undefined
    }
    // Fallback for when marked is not available
    return text.replace(/\n/g, '<br />');
  }, [text]);

  const style: React.CSSProperties = {};
  if (isRtl) {
    // Use a specific font for RTL languages that supports complex scripts
    style.fontFamily = "'Noto Sans Hebrew', 'Noto Sans', sans-serif";
  }

  return (
    <div className="relative">
      <h3 className="text-xl font-semibold mb-4 text-slate-200">{title}</h3>
      <div 
        ref={outputRef}
        dir={isRtl ? 'rtl' : 'ltr'}
        style={style}
        className={`prose prose-invert max-w-none w-full h-96 p-4 bg-slate-900 border border-slate-700 rounded-lg overflow-y-auto whitespace-pre-wrap text-slate-300 text-sm markdown-content ${isRtl ? 'text-right' : 'text-left'}`}
        dangerouslySetInnerHTML={{ __html: processedHtml }}
      />
      <button
        onClick={handleCopy}
        className="absolute top-12 right-0 mr-2 p-2 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors z-10"
        aria-label="Copy to clipboard"
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </button>
    </div>
  );
};