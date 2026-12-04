import {defineConfig,loadEnv} from 'vite';
import {imageRefinement} from './server/imageRefinement.js';

export default defineConfig(({mode})=>{
  const config=loadEnv(mode,process.cwd(),'GEMINI_');
  return {plugins:[imageRefinement(config)]};
});
