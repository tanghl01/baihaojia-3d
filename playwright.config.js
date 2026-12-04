import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./tests',
  use:{
    baseURL:'http://127.0.0.1:4175',
    browserName:'chromium',
    channel:'msedge',
    launchOptions:{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']},
    viewport:{width:1380,height:950}
  },
  webServer:{
    command:'npm run dev',
    url:'http://127.0.0.1:4175',
    reuseExistingServer:true
  }
});
