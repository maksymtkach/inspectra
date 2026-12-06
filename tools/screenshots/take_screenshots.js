const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUT_DIR = '/Users/maksymtkach/.gemini/antigravity/brain/358ac0df-e91c-4f26-b65e-ef71143cf16b/screenshots';

async function run() {
  if (!fs.existsSync(OUT_DIR)) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  try {
    // --- FLOW 1: TEACHER ---
    console.log('Navigating to login...');
    await page.goto('http://localhost:3000/auth/login');
    
    console.log('Logging in as teacher...');
    await page.fill('input[type="email"]', 'demo@inspectra.dev');
    await page.fill('input[type="password"]', 'passdemostudent');
    await page.click('button[type="submit"]');
    
    await page.waitForURL('**/tests**', { timeout: 15000 }).catch(e => console.log('Timeout waiting for tests URL'));
    await page.goto('http://localhost:3000/tests');
    await page.waitForTimeout(2000);
    
    // Switch to "Мої" tab if not active
    const myTab = page.locator('button:has-text("Мої")');
    if (await myTab.count() > 0) {
      await myTab.first().click();
      await page.waitForTimeout(1000);
    }
    
    console.log('Taking Screenshot A...');
    await page.screenshot({ path: path.join(OUT_DIR, 'A_tests_list.png') });

    console.log('Switching to Всі тести just in case...');
    const allTab = page.locator('button:has-text("Всі тести")');
    if (await allTab.count() > 0) {
      await allTab.first().click();
      await page.waitForTimeout(1000);
    }

    // Look for test "Аналіз літературних творів..."
    console.log('Looking for Test 3 submissions (Аналіз)...');
    let test3Href = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('div, li, article')).filter(el => el.innerText && el.innerText.includes('Аналіз'));
      for (const card of cards.reverse()) {
        const link = Array.from(card.querySelectorAll('a')).find(a => a.innerText && a.innerText.includes('Здачі'));
        if (link) return link.href;
      }
      return null;
    });

    if (test3Href) {
      await page.goto(test3Href);
      await page.waitForTimeout(2000);
      console.log('Taking Screenshot B...');
      await page.screenshot({ path: path.join(OUT_DIR, 'B_submissions_list.png') });
    } else {
      console.log('Fallback to any "Здачі" for Screenshot B...');
      const fallbackHrefs = await page.$$eval('a', as => as.map(a => ({ text: a.innerText, href: a.href })));
      const firstSubmissionLink = fallbackHrefs.find(a => a.text && a.text.includes('Здачі'));
      if (firstSubmissionLink) {
        await page.goto(firstSubmissionLink.href);
        await page.waitForTimeout(2000);
        await page.screenshot({ path: path.join(OUT_DIR, 'B_submissions_list.png') });
      }
    }

    // Go back to tests
    await page.goto('http://localhost:3000/tests');
    await page.waitForTimeout(1500);
    if (await allTab.count() > 0) {
      await allTab.first().click();
      await page.waitForTimeout(1000);
    }

    // Look for Test 2 "Есе-питання: практика написання"
    console.log('Looking for Test 2 submissions (Есе)...');
    const test2Href = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('div, li, article')).filter(el => el.innerText && el.innerText.includes('Есе'));
      for (const card of cards.reverse()) {
        const link = Array.from(card.querySelectorAll('a')).find(a => a.innerText && a.innerText.includes('Здачі'));
        if (link) return link.href;
      }
      return null;
    });

    if (test2Href) {
      await page.goto(test2Href);
      await page.waitForTimeout(2000);
      
      const reviewHrefs = await page.evaluate(() => {
         return Array.from(document.querySelectorAll('a')).map(a => a.href).filter(h => h.includes('/results/'));
      });

      if (reviewHrefs.length > 0) {
        const validLink = reviewHrefs.find(h => h.split('/').pop().length > 15) || reviewHrefs[0];
        await page.goto(validLink);
        await page.waitForTimeout(3000); 
        
        console.log('Taking Screenshot C...');
        await page.screenshot({ path: path.join(OUT_DIR, 'C1_ai_analysis_top.png') });
        
        await page.evaluate(() => window.scrollBy(0, 800));
        await page.waitForTimeout(1000);
        console.log('Taking Screenshot D...');
        await page.screenshot({ path: path.join(OUT_DIR, 'C2_timeline_behavioral.png') });
      }
    } else {
      console.log('Fallback to any submission for C and D...');
      const fallbackHrefs = await page.$$eval('a', as => as.map(a => ({ text: a.innerText, href: a.href })));
      const firstSubmissionsLink = fallbackHrefs.find(a => a.text && a.text.includes('Здачі'));
      if (firstSubmissionsLink) {
        await page.goto(firstSubmissionsLink.href);
        await page.waitForTimeout(2000);
        const reviewHrefs = await page.evaluate(() => {
           return Array.from(document.querySelectorAll('a')).map(a => a.href).filter(h => h.includes('/results/'));
        });
        if (reviewHrefs.length > 0) {
          const validLink = reviewHrefs.find(h => h.split('/').pop().length > 15) || reviewHrefs[0];
          await page.goto(validLink);
          await page.waitForTimeout(3000);
          console.log('Taking Screenshot C...');
          await page.screenshot({ path: path.join(OUT_DIR, 'C1_ai_analysis_top.png') });
          await page.evaluate(() => window.scrollBy(0, 800));
          await page.waitForTimeout(1000);
          console.log('Taking Screenshot D...');
          await page.screenshot({ path: path.join(OUT_DIR, 'C2_timeline_behavioral.png') });
        }
      }
    }

    // Logout
    console.log('Logging out...');
    await context.clearCookies();
    await page.goto('http://localhost:3000/auth/login');
    await page.waitForTimeout(1000);

    // --- FLOW 2: STUDENT ---
    console.log('Logging in as student...');
    await page.fill('input[type="email"]', 'student@inspectra.dev');
    await page.fill('input[type="password"]', 'passdemo');
    await page.click('button[type="submit"]');
    
    await page.waitForURL('**/tests**', { timeout: 15000 }).catch(e => console.log('Timeout waiting for tests URL'));
    await page.goto('http://localhost:3000/tests');
    await page.waitForTimeout(2000);

    const publicTab = page.locator('button:has-text("Всі тести")');
    if (await publicTab.count() > 0) {
      await publicTab.click();
      await page.waitForTimeout(1000);
    }
    
    console.log('Looking for student test...');
    const takeTestHref = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll('div, li, article')).filter(el => 
        el.innerText && (el.innerText.includes('Загальні знання') || el.innerText.includes('Контрольна') || el.innerText.includes('Основи') || el.innerText.includes('Граматика'))
      );
      for (const card of cards.reverse()) {
        const link = Array.from(card.querySelectorAll('a')).find(a => a.innerText && (a.innerText.includes('Розпочати') || a.innerText.includes('Перейти')));
        if (link) return link.href;
      }
      // fallback
      const anyLink = Array.from(document.querySelectorAll('a')).find(a => a.innerText && (a.innerText.includes('Розпочати') || a.innerText.includes('Перейти')));
      return anyLink ? anyLink.href : null;
    });

    if (takeTestHref) {
      await page.goto(takeTestHref);
      await page.waitForTimeout(2000);
      console.log('Taking Screenshot F (Lobby)...');
      await page.screenshot({ path: path.join(OUT_DIR, 'F_test_lobby.png') });
      
      const startBtn = page.locator('button:has-text("Розпочати тест")');
      if (await startBtn.count() > 0) {
        await startBtn.click();
        await page.waitForTimeout(2000);
        console.log('Taking Screenshot E (Test taking)...');
        await page.screenshot({ path: path.join(OUT_DIR, 'E_test_taking.png') });
      } else {
        const startLink = page.locator('a:has-text("Розпочати тест")');
        if (await startLink.count() > 0) {
          await startLink.click();
          await page.waitForTimeout(2000);
          console.log('Taking Screenshot E (Test taking)...');
          await page.screenshot({ path: path.join(OUT_DIR, 'E_test_taking.png') });
        }
      }
    }

    // Go to "Мої здачі"
    await page.goto('http://localhost:3000/tests');
    await page.waitForTimeout(1000);
    const mySubmissionsTab = page.locator('button:has-text("Мої здачі")');
    if (await mySubmissionsTab.count() > 0) {
      await mySubmissionsTab.first().click();
      await page.waitForTimeout(1000);
      
      const firstSubLink = page.locator('a:has-text("Переглянути")').first();
      if (await firstSubLink.count() > 0) {
         await firstSubLink.click();
         await page.waitForTimeout(2000);
      }
      console.log('Taking Screenshot G (Results)...');
      await page.screenshot({ path: path.join(OUT_DIR, 'G_student_results.png'), fullPage: true });
    }

    console.log('All screenshots taken successfully!');

  } catch (err) {
    console.error('Error during script execution:', err);
  } finally {
    await browser.close();
  }
}

run();
