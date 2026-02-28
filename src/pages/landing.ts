// ========================================
//  Landing Page
// ========================================

import { connectWallet, getWallet, truncateAddress, PLAYER_WALLET } from '../web3/wallet';

export function renderLanding(onConnected: () => void): string {
  const wallet = getWallet();

  if (wallet.connected) {
    setTimeout(() => onConnected(), 100);
    return '';
  }

  setTimeout(() => {
    const btn = document.getElementById('btn-connect');
    if (btn) {
      btn.addEventListener('click', async () => {
        btn.classList.add('connecting');
        btn.innerHTML = `<div class="spinner"></div> Bağlanıyor...`;
        const statusEl = document.getElementById('connect-status');
        if (statusEl) statusEl.textContent = 'Cüzdan bağlantısı bekleniyor...';

        try {
          const w = await connectWallet();

          if (!w.connected) {
            throw new Error("Wallet connection failed or rejected");
          }

          if (statusEl) statusEl.textContent = `✅ Bağlandı: ${truncateAddress(w.address)}`;
          btn.innerHTML = `✅ Bağlandı!`;

          setTimeout(() => onConnected(), 800);
        } catch {
          btn.classList.remove('connecting');
          btn.innerHTML = `<span class="btn-icon">🦊</span> Cüzdanı Bağla`;
          if (statusEl) statusEl.textContent = '❌ Bağlantı başarısız. Tekrar deneyin.';
        }
      });
    }
  }, 100);

  return `
    <div class="landing-page">
      <div class="monad-banner">
        <span class="pulse-dot"></span>
        Monad Testnet Üzerinde Çalışıyor
      </div>

      <div class="hero">
        <span class="hero-icon">🤖</span>
        <h1 class="hero-title">
          <span class="text-gradient">AI Tamagotchi</span><br/>
          On-Chain Survival
        </h1>
        <p class="hero-subtitle">
          Pet'ini <span class="highlight">besle</span>, borsaya <span class="highlight">gönder</span>. 
          Rastgele kâr/zarar — <span class="highlight">Monad</span> üzerinde hayatta kalsın! 🚀
        </p>

        <div class="cta-container">
          <button id="btn-connect" class="btn btn-primary btn-connect">
            <span class="btn-icon">🦊</span> Cüzdanı Bağla
          </button>
          <span id="connect-status" class="connect-status">Sadece oyuncu cüzdanı: ${truncateAddress(PLAYER_WALLET)}</span>
        </div>
      </div>

      <div class="features-grid">
        <div class="feature-card glass-card">
          <span class="feature-icon">🧠</span>
          <h3 class="feature-title">AI Agent Pet</h3>
          <p class="feature-desc">Pet'ini besle, borsaya gönder. Rastgele DEX işlemleri — kâr veya zarar.</p>
        </div>
        <div class="feature-card glass-card">
          <span class="feature-icon">⚡</span>
          <h3 class="feature-title">Paralel İşlem</h3>
          <p class="feature-desc">Monad'ın paralel yürütme motoru sayesinde binlerce pet aynı anda işlem yapabilir.</p>
        </div>
        <div class="feature-card glass-card">
          <span class="feature-icon">📈</span>
          <h3 class="feature-title">Borsa & Kazanç</h3>
          <p class="feature-desc">Pet borsada işlem yapar — rastgele kâr veya zarar. Onu besle, hayatta tut!</p>
        </div>
      </div>
    </div>
  `;
}
