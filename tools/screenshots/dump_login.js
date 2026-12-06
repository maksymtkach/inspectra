const { chromium } = require('playwright');
const fs = require('fs');

async function run() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    await page.goto('http://localhost:3000/login');
    await page.waitForTimeout(2000);
    const html = await page.content();
    fs.writeFileSync('login_page.html', html);
  } finally {
    await browser.close();
  }
}

run();
