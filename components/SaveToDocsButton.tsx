import React, { useState } from 'react';
import { GoogleDocsIcon, SpinnerIcon, CheckIcon } from './icons';
import * as googleDocsService from '../services/googleDocsService';

interface SaveToDocsButtonProps {
  textToSave: string;
  fileName: string;
  onError: (error: Error) => void;
}

type ButtonState = 'idle' | 'saving' | 'success';

export const SaveToDocsButton: React.FC<SaveToDocsButtonProps> = ({ textToSave, fileName, onError }) => {
  const [state, setState] = useState<ButtonState>('idle');
  const [docUrl, setDocUrl] = useState<string | null>(null);

  const handleSave = async () => {
    setState('saving');
    onError(new Error('')); // Clear previous errors

    try {
      const title = `Translation of ${fileName.replace(/\.pdf$/i, '')}`;
      // FIX: `createDoc` takes only one argument (title) and creates an empty document.
      // We need to create it first, get the ID, and then append the content.
      const { documentId, documentUrl } = await googleDocsService.createDoc(title);
      await googleDocsService.appendToDoc(documentId, textToSave);
      setDocUrl(documentUrl);
      setState('success');
    } catch (error: unknown) {
      setState('idle'); // Revert to idle on error to allow retry
      if (error instanceof Error) {
        onError(error);
      } else {
        onError(new Error('An unknown error occurred'));
      }
    }
  };

  if (state === 'success' && docUrl) {
    return (
      <a
        href={docUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white font-semibold rounded-lg shadow-lg hover:bg-green-500 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-green-500"
      >
        <CheckIcon className="h-6 w-6"/>
        Open Google Doc
      </a>
    );
  }

  return (
    <button
      onClick={handleSave}
      disabled={state === 'saving'}
      className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-sky-600 text-white font-semibold rounded-lg shadow-lg hover:bg-sky-500 disabled:bg-slate-600 disabled:cursor-not-allowed disabled:opacity-70 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-sky-500"
    >
      {state === 'saving' ? (
        <SpinnerIcon className="h-6 w-6 text-white"/>
      ) : (
        <GoogleDocsIcon />
      )}
      {state === 'saving' ? 'Saving...' : 'Save to Google Docs'}
    </button>
  );
};
