import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  // Libraries in their own files stay cached in the browser when only app code changes.
  build: { rolldownOptions: { output: { codeSplitting: { groups: [
    { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
    { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/ },
  ] } } } },
})
