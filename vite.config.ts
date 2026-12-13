import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const mapsApiKey = env.VITE_GOOGLE_MAPS_API_KEY || env.GOOGLE_MAPS_API_KEY || '';
  return {
    cacheDir: '/tmp/.vite-cache',
    define: {
      __GOOGLE_MAPS_API_KEY__: JSON.stringify(mapsApiKey),
    },
    plugins: [
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
        'lucide-react': path.resolve(import.meta.dirname, 'src/lib/lucide-icons.tsx'),
        'firebase/app': '@firebase/app',
        'firebase/auth': '@firebase/auth',
        'firebase/firestore': '@firebase/firestore',
        'firebase/storage': '@firebase/storage',
      },
    },
    build: {
      target: 'es2020',
      sourcemap: false,
      reportCompressedSize: false,
      // Prevent duplicating public/ assets into dist/ — server.ts serves public/ directly in production.
      copyPublicDir: false,
      chunkSizeWarningLimit: 850,
      rolldownOptions: {
        external: ['onnxruntime-web', 'onnxruntime-web/webgpu', /^onnxruntime-web\//],
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                priority: 30,
              },
              {
                name: 'vendor-firebase',
                test: /node_modules[\\/](firebase|@firebase)[\\/]/,
                priority: 25,
              },
              {
                name: 'vendor-motion',
                test: /node_modules[\\/](motion|framer-motion)[\\/]/,
                priority: 20,
              },
              {
                name: 'catalog-kenzz-supermarket',
                test: /src[\\/]data[\\/]kenzzSupermarketProducts/,
                priority: 17,
              },
              {
                name: 'catalog-kenzz-care',
                test: /src[\\/]data[\\/]kenzzCareProducts/,
                priority: 17,
              },
              {
                name: 'catalog-amwaj-mall',
                test: /src[\\/]data[\\/]amwajMallProducts/,
                priority: 17,
              },
              {
                name: 'catalog-data',
                test: /src[\\/]data[\\/](catalogData|brandingData|baseSeedProducts|seedCatalogLoader)/,
                priority: 15,
              },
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
