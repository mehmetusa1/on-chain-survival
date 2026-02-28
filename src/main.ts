// ========================================
//  AI Tamagotchi — Main Entry Point
// ========================================

import './styles/global.css';
import './styles/landing.css';
import './styles/mint.css';
import './styles/dashboard.css';

import { renderLanding } from './pages/landing';
import { renderMint } from './pages/mint';
import { renderDashboard } from './pages/dashboard';
import { initParticles } from './effects/particles';
import { getWallet, checkConnectionOnLoad } from './web3/wallet';
import { loadPet } from './game/pet';

type Page = 'landing' | 'mint' | 'dashboard';

let isFirstRender = true;

function navigate(page: Page): void {
  const app = document.getElementById('app');
  if (!app) {
    console.error('[Tamagotchi] #app element not found!');
    return;
  }

  const doRender = () => {
    try {
      let html = '';

      switch (page) {
        case 'landing':
          html = renderLanding(() => navigate('mint'));
          break;
        case 'mint':
          html = renderMint(() => navigate('dashboard'));
          break;
        case 'dashboard':
          html = renderDashboard(() => navigate('landing'));
          break;
      }

      app.innerHTML = html;
      app.classList.remove('page-exit');
      app.classList.add('page-enter');
      console.log(`[Tamagotchi] Rendered page: ${page}, HTML length: ${html.length}`);
    } catch (err) {
      console.error('[Tamagotchi] Render error:', err);
      app.innerHTML = `<div style="color:red;padding:2rem;font-family:monospace">Render Error: ${err}</div>`;
    }
  };

  if (isFirstRender) {
    isFirstRender = false;
    doRender();
  } else {
    app.classList.remove('page-enter');
    app.classList.add('page-exit');
    setTimeout(doRender, 200);
  }
}

function getInitialPage(): Page {
  const wallet = getWallet();
  if (!wallet.connected) return 'landing';

  const pet = loadPet();
  if (!pet) return 'mint';

  return 'dashboard';
}

// ── Boot ──
async function boot(): Promise<void> {
  console.log('[Tamagotchi] Booting...');
  try {
    initParticles();

    // Check wallet connection before deciding first page
    await checkConnectionOnLoad();

    const startPage = getInitialPage();
    console.log(`[Tamagotchi] Start page: ${startPage}`);
    navigate(startPage);
  } catch (err) {
    console.error('[Tamagotchi] Boot error:', err);
    const app = document.getElementById('app');
    if (app) {
      app.innerHTML = `<div style="color:red;padding:2rem;font-family:monospace">Boot Error: ${err}</div>`;
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

