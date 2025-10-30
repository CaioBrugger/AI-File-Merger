import React from 'react';
import JSZip from 'jszip';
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
  onAllChunksDownloaded: () => void;
}

export const ChunkDownloader: React.FC<ChunkDownloaderProps> = ({ chunks, baseFileName, targetLanguage, onChunkDownloaded, onAllChunksDownloaded }) => {
  
  const downloadFile = (content: string, fileName: string) => {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownload = (chunk: Chunk) => {
    const fileName = `${baseFileName}_${targetLanguage}_chunk_${chunk.chunkNumber}.md`;
    downloadFile(chunk.content, fileName);
    onChunkDownloaded(chunk.chunkNumber);
  };

  const handleDownloadAll = async () => {
    const zip = new JSZip();
    
    chunks.forEach(chunk => {
      const fileName = `${baseFileName}_${targetLanguage}_chunk_${chunk.chunkNumber}.md`;
      zip.file(fileName, chunk.content);
    });

    try {
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const zipFileName = `${baseFileName}_${targetLanguage}_translation.zip`;
      
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = zipFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      onAllChunksDownloaded();
    } catch (error) {
      console.error("Failed to create zip file:", error);
      // Opcional: Adicionar um alerta de erro para o usuário
    }
  };

  if (chunks.length === 0) {
    return null;
  }

  return (
    <div className="mt-8">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-xl font-semibold text-slate-200">Chunks Concluídos</h3>
        {chunks.length > 1 && (
          <button
            onClick={handleDownloadAll}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white text-sm font-semibold rounded-lg shadow-lg hover:bg-green-500 transition-all duration-300"
          >
            <DownloadIcon />
            Baixar Todos (.zip)
          </button>
        )}
      </div>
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