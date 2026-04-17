# Wired Frame: Dark Pattern Detector

A db-less, AI-Native Chrome Extension designed to detect "Dark Patterns" (manipulative UI, artificial urgency/scarcity) and verify legal information such as VAT numbers (P.IVA) directly on web pages.

Powered by React, Vite, Tailwind CSS (Neural Glass Design System), and OpenRouter AI.

---

## Developer Installation Guide

Follow these steps to build and install the extension locally in your Chrome browser:

### 1. Requirements
- Node.js (v18+ recommended)
- npm or yarn
- Google Chrome browser

### 2. Setup
Clone the repository and install dependencies:
```bash
npm install
```

Set up your environment variables:
Create a `.env` file in the root based on `.env.example` and add your OpenRouter API Key.

### 3. Build the Extension
To compile the TypeScript, React, and Tailwind assets into the final Chrome extension format, run:

```bash
npm run build
```
This will generate a `dist/` directory containing the final manifest and compiled scripts.

*(Optional)* Run tests to verify the sanitization logic before building:
```bash
npm test
```

### 4. Load in Chrome (Developer Mode)
1. Open Google Chrome.
2. Navigate to `chrome://extensions/` in your address bar.
3. In the top right corner, ensure **"Developer mode"** is toggled ON.
4. Click the **"Load unpacked"** button in the top left.
5. Select the newly created `dist/` folder inside your project directory.

The "Wired Frame" extension should now be installed and visible in your extensions bar! You can pin it and click on it to open the Neural Glass Side Panel. Check pages for Dark Patterns and let the AI perform its ethical audit.

## Features
- **MutationObserver Scouter**: Extracts DOM changes continuously.
- **PII Sanitizer**: Strips emails, phone numbers, and fiscal codes locally before sending data to the AI.
- **Side Panel UI**: Fully responsive, glassmorphism-themed inspector.
- **Highlighting**: Shows exactly where the pattern originates on the host page.
