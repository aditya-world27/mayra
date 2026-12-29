import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 700,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {name: 'vendor-three', test: /[\\/]node_modules[\\/](three|@react-three|@pixiv)[\\/]/},
              {name: 'vendor-firebase', test: /[\\/]node_modules[\\/](firebase|@firebase)[\\/]/},
              {name: 'vendor-react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/},
              {name: 'vendor-ui', test: /[\\/]node_modules[\\/](lucide-react|motion|framer-motion)[\\/]/},
              {name: 'vendor-google', test: /[\\/]node_modules[\\/](@google|@vis\.gl)[\\/]/},
              {name: 'vendor-utils', test: /[\\/]node_modules[\\/](jszip|@capacitor)[\\/]/},
              {name: 'app-subpages', test: /[\\/]src[\\/]components[\\/]SubPages\.tsx$/},
              {name: 'app-help-docs', test: /[\\/]src[\\/]components[\\/](HelpAndAdminViews|DocumentationHubView)\.tsx$/},
              {name: 'app-sections', test: /[\\/]src[\\/]components[\\/](sections|google|plugins)[\\/]/},
              {name: 'app-panels', test: /[\\/]src[\\/]components[\\/](GoogleWorkspacePanel|ProviderManagerPanel|MissionControlView|SystemCenterView|CustomizationStudio|MapsView|DesktopHelperCard|ElectronCompanionView)\.tsx$/},
            ],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
