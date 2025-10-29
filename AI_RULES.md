# AI Rules for AI PDF Translator

This document outlines the technical stack and conventions for developing the AI PDF Translator application. Following these rules ensures consistency and maintainability.

## Tech Stack

This application is built with a modern, lightweight tech stack:

-   **Framework:** React with TypeScript for building the user interface.
-   **Build Tool:** Vite for fast development and optimized builds.
-   **Styling:** Tailwind CSS for all utility-first styling. No other styling libraries should be used.
-   **State Management:** React's built-in hooks (`useState`, `useCallback`, `useRef`) are used for managing component state.
-   **PDF Parsing:** `pdf.js` (loaded via CDN) is used to extract text content from uploaded PDF files.
-   **Markdown Rendering:** `marked` (loaded via CDN) is used to render the translated Markdown output into HTML.
-   **AI Service:** The `@google/genai` library is used to interact with the Google Gemini API for translation.
-   **Icons:** Custom SVG components located in `src/components/icons.tsx` are used for all icons.

## Library Usage Rules

To maintain a clean and focused codebase, please adhere to the following rules when introducing or using libraries:

1.  **Styling:** All styling must be done using **Tailwind CSS**. Do not add or use other CSS-in-JS libraries (like styled-components), component libraries (like Material-UI), or external CSS files for component styling.

2.  **Icons:** Use the existing icon components from `src/components/icons.tsx`. If a new icon is needed, create it as a new React component within that file. Do not install additional icon libraries.

3.  **State Management:** Continue using React's built-in hooks for state management. Do not introduce complex state management libraries like Redux or Zustand unless the application's complexity grows significantly and it is agreed upon by the team.

4.  **API Calls:** All interactions with the Gemini API should be handled through the `@google/genai` package. For other potential HTTP requests, use the native `fetch` API.

5.  **Component Structure:**
    -   Place all reusable components in the `src/components/` directory.
    -   Keep components small, focused, and responsible for a single piece of functionality.
    -   Do not add new components to existing files; create a new file for each new component.

6.  **External Scripts:** The project relies on `pdf.js` and `marked` loaded from a CDN in `index.html`. Avoid adding more libraries via CDN unless absolutely necessary. Prefer NPM packages when possible for better dependency management.