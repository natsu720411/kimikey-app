const {defineConfig,devices}=require('@playwright/test')
module.exports=defineConfig({
 testDir:'./scripts/e2e',testMatch:'*.spec.cjs',
 timeout:45000,expect:{timeout:18000},fullyParallel:false,
 retries:process.env.CI?1:0,workers:1,
 reporter:process.env.CI?[['list'],['html',{open:'never'}]]:'list',
 use:{baseURL:'http://127.0.0.1:4173',trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'mobile-chromium',use:{...devices['Pixel 7']}}],
 webServer:{command:'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
 url:'http://127.0.0.1:4173/',reuseExistingServer:!process.env.CI,timeout:45000}
})
