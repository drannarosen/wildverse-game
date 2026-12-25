import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command: 'pnpm preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
  },
  projects: [
    {
      name: 'ipad',
      use: { browserName: 'webkit', viewport: { width: 1180, height: 820 }, hasTouch: true },
    },
    {
      // The scenes whose layout differs when an iPad is held upright.
      name: 'upright',
      grep: /Nova Station|Nova Blaster|both brothers fly|climbs|the atlas opens|bells|laps|Mars|pod|sandbox/,
      use: { browserName: 'webkit', viewport: { width: 820, height: 1180 }, hasTouch: true },
    },
    {
      name: 'laptop',
      use: {
        browserName: 'chromium',
        viewport: { width: 1440, height: 900 },
        // Headless Chromium otherwise draws on the processor, too slowly to play.
        launchOptions: { args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] },
      },
    },
  ],
});
