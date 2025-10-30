import React from 'react';
import { DownloadIcon } from './icons';

interface Chunk {
  chunkNumber: number;
  content: string;
}

interface ChunkDownloaderProps {
  chunks: Chunk[];
  baseFileName: string;
  targetLanguage: string;
  onChunkDownloaded: (chunkNumber: number) => void;
}

export const ChunkDownloader: React.FC<ChunkDownloaderProps> = ({ chunks, baseFileName, targetLanguage, onChunkDownloaded }) => {
  
  const handleDownload = (chunk: Chunk) => {
    const fileName = `${baseFileName}_${targetLanguage}_chunk_${chunk.chunkNumber}.md`;
    const blob = new Blob([chunk.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    // Notifica o componente pai que o download foi concluído
    onChunkDownloaded(chunk.chunkNumber);
  };

  if (chunks.length === 0) {
    return null;
  }

  return (
    <div className="mt-8">
      <h3 className="text-xl font-semibold mb-4 text-slate-200">Chunks Concluídos</h3>
      <div className="max-h-96 overflow-y-auto bg-slate-900 border border-slate-700 rounded-lg p-4 space-y-3">
        {chunks.map((chunk) => (
          <div 
            key={chunk.chunkNumber} 
            className="flex items-center justify-between bg-slate-800 p-3 rounded-lg"
          >
            <p className="text-slate-300 font-medium">
              Chunk {chunk.chunkNumber}
            </p>
            <button
              onClick={() => handleDownload(chunk)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-sky-600 text-white text-sm font-semibold rounded-lg shadow-lg hover:bg-sky-500 transition-all duration-300"
            >
              <DownloadIcon />
              Download
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};