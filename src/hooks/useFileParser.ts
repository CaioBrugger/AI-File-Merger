import { useState, useEffect } from 'react';

// pdf.js is loaded from a CDN, so we need to declare the global variable for TypeScript
declare const pdfjsLib: any;

const isTextFile = (file: File): boolean => {
  return file.type.startsWith('text/') || file.name.endsWith('.md') || file.name.endsWith('.txt') || file.name.endsWith('.html');
};

export const useFileParser = (file: File | null) => {
  const [extractedText, setExtractedText] = useState<string>('');
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [parsingError, setParsingError] = useState<string | null>(null);

  useEffect(() => {
    const parseFile = async () => {
      if (!file) {
        setExtractedText('');
        return;
      }

      setIsParsing(true);
      setExtractedText('');
      setParsingError(null);

      try {
        if (file.type === 'application/pdf') {
          if (typeof pdfjsLib === 'undefined') {
            throw new Error('PDF parsing library is not loaded.');
          }
          const reader = new FileReader();
          reader.readAsArrayBuffer(file);
          reader.onload = async (e) => {
            try {
              if (!e.target?.result) throw new Error('Failed to read file buffer.');
              const pdfData = new Uint8Array(e.target.result as ArrayBuffer);
              const pdf = await pdfjsLib.getDocument({ data: pdfData }).promise;
              
              let fullText = '';
              for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                const pageText = textContent.items.map((item: any) => item.str).join(' ');
                fullText += pageText + '\n\n';
              }
              setExtractedText(fullText.trim());
            } catch (error) {
              console.error('Error parsing PDF:', error);
              setParsingError(error instanceof Error ? error.message : 'An error occurred while parsing the PDF.');
            } finally {
              setIsParsing(false);
            }
          };
          reader.onerror = () => {
            setParsingError('Failed to read the PDF file.');
            setIsParsing(false);
          };
        } else if (isTextFile(file)) {
          const text = await file.text();
          setExtractedText(text);
          setIsParsing(false);
        } else {
          throw new Error(`Unsupported file type: ${file.type || 'unknown'}`);
        }
      } catch (error) {
        console.error('Error processing file:', error);
        setParsingError(error instanceof Error ? error.message : 'An unknown error occurred while processing the file.');
        setIsParsing(false);
      }
    };

    parseFile();
  }, [file]);

  return { extractedText, isParsing, parsingError };
};