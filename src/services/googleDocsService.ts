// This file contains stubbed functions for a deprecated Google Docs integration.
// These are provided to resolve build errors but are not fully implemented.

/**
 * Creates a new Google Doc (stub implementation).
 * @param title The title of the document.
 * @returns A promise that resolves with a mock document ID and URL.
 */
export const createDoc = async (title: string): Promise<{ documentId: string; documentUrl: string }> => {
  console.warn("`createDoc` is a stub and does not connect to Google Docs.");
  return { documentId: "mock-doc-id", documentUrl: "#" };
};

/**
 * Appends text to a Google Doc (stub implementation).
 * @param documentId The ID of the document to append to.
 * @param text The text to append.
 * @returns A promise that resolves when the mock operation is complete.
 */
export const appendToDoc = async (documentId: string, text: string): Promise<void> => {
  console.warn("`appendToDoc` is a stub and does not connect to Google Docs.");
  return Promise.resolve();
};
