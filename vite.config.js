import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { copyFileSync, cpSync } from 'fs';
export default defineConfig({
    plugins: [
        react(),
        {
            name: 'copy-manifest',
            generateBundle: function () {
                copyFileSync(resolve(__dirname, 'manifest.json'), resolve(__dirname, 'dist/manifest.json'));
                // Copy _locales directory recursively
                cpSync(resolve(__dirname, '_locales'), resolve(__dirname, 'dist/_locales'), { recursive: true });
            }
        }
    ],
    build: {
        rollupOptions: {
            input: {
                sidepanel: resolve(__dirname, 'index.html'),
                background: resolve(__dirname, 'src/background/index.ts'),
                content: resolve(__dirname, 'src/content/index.ts'),
            },
            output: {
                entryFileNames: function (chunkInfo) {
                    if (chunkInfo.name === 'background' || chunkInfo.name === 'content') {
                        return 'src/[name]/index.js';
                    }
                    return 'assets/[name]-[hash].js';
                },
            }
        }
    }
});
