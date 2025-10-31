import React, { useState, useRef, useCallback } from 'react';
import { UploadIcon, FileIcon, SpinnerIcon } from './icons';

interface FileUploadProps {
  onFileChange: (file: File | null) => void;
  isParsing: boolean;
}

const ACCEPTED_FILE_TYPES = ['application/pdf', 'text/html', 'text/markdown', 'text/plain'];
const ACCEPTED_FILE_EXTENSIONS = '.pdf,.html,.md,.txt';

export const FileUpload: React.FC<FileUploadProps> = ({ onFileChange, isParsing }) => {
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((file: File | null) => {
    if (file && (ACCEPTED_FILE_TYPES.includes(file.type) || file.name.endsWith('.md') || file.name.endsWith('.txt') || file.name.endsWith('.html'))) {
      setFileName(file.name);
      onFileChange(file);
    } else {
      setFileName(null);
      onFileChange(null);
      // Optional: show an error message for unsupported files
    }
  }, [onFileChange]);

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  };

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="font-semibold text-slate-300">1. Upload File</label>
      <div
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={handleButtonClick}
        className={`flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-lg cursor-pointer transition-colors duration-300 ${isDragging ? 'border-indigo-400 bg-indigo-900/20' : 'border-slate-600 hover:border-indigo-500 hover:bg-slate-700/50'}`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleInputChange}
          accept={ACCEPTED_FILE_EXTENSIONS}
          className="hidden"
        />
        {isParsing ? (
          <div className="flex flex-col items-center text-center text-slate-400">
            <SpinnerIcon />
            <span className="mt-2 text-sm font-medium">Parsing file...</span>
          </div>
        ) : fileName ? (
          <div className="flex flex-col items-center text-center text-slate-300">
            <FileIcon />
            <span className="mt-2 text-sm font-medium">{fileName}</span>
            <span className="text-xs text-slate-500">Click or drag to replace</span>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center text-slate-400">
            <UploadIcon />
            <p className="mt-2 text-sm">
              <span className="font-semibold text-indigo-400">Click to upload</span> or drag and drop
            </p>
            <p className="text-xs">PDF, HTML, MD, or TXT</p>
          </div>
        )}
      </div>
    </div>
  );
};