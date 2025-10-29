
import { useState, useEffect } from 'react';

// pdf.js is loaded from a CDN, so we need to declare the global variable for TypeScript
declare const pdfjsLib: any;

export const usePdfParser = (file: File | null) => {
  const [extractedText, setExtractedText] = useState<string>('');
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [parsingError, setParsingError] = useState<string | null>(null);

  useEffect(() => {
    const parsePdf = async () => {
      if (!file) {
        setExtractedText('');
        return;
      }
      
      if (typeof pdfjsLib === 'undefined') {
        setParsingError('PDF parsing library is not loaded.');
        return;
      }

      setIsParsing(true);
      setExtractedText('');
      setParsingError(null);

      try {
        const reader = new FileReader();
        reader.readAsArrayBuffer(file);

        reader.onload = async (e) => {
          if (e.target?.result) {
            const pdfData = new Uint8Array(e.target.result as ArrayBuffer);
            const pdf = await pdfjsLib.getDocument({ data: pdfData }).promise;
            
            let fullText = '';
            for (let i = 1; i <= pdf.numPages; i++) {
              const page = await pdf.getPage(i);
              const textContent = await page.getTextContent();
              const pageText = textContent.items.map((item: any) => item.str).join(' ');
              fullText += pageText + '\n\n'; // Add newlines between pages
            }
            
            setExtractedText(fullText.trim());
            setIsParsing(false);
          }
        };

        reader.onerror = () => {
          setParsingError('Failed to read the PDF file.');
          setIsParsing(false);
        };
      } catch (error) {
        console.error('Error parsing PDF:', error);
        setParsingError('An error occurred while parsing the PDF.');
        setIsParsing(false);
      }
    };

    parsePdf();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  return { extractedText, isParsing, parsingError };
};
