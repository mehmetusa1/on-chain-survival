// ========================================
//  Dashboard — Main Game Screen
// ========================================

import {
  PetData, PetType, PetState,
  loadPet, savePet, updatePetStats, feedPet, restPet,
  applyJobResult, getPetEmoji, deletePet
} from '../game/pet';
import {
  Job, ActiveJob, JobResult,
  getJobs, startJob, completeJob, getJobProgress
} from '../game/jobs';
import { updateMarket, getMarketState, getSentimentLabel, MarketState } from '../game/market';
import { renderMarketModal, generateChartPath, generateChartPoints } from './marketModal';
import { Pool, formatTVL, getRiskColor, getRiskLabel } from '../game/pools';
import { getWallet, truncateAddress, disconnectWallet } from '../web3/wallet';
import { getBlockNumber, incrementBlock, formatBlockNumber, simulateParallelTxs, SimulatedTx } from '../web3/monadSimulator';
import { showTypingBubble, hideSpeechBubble } from '../effects/speechBubble';
import { burstParticles } from '../effects/particles';

interface ActivityEntry {
  text: string;
  type: 'success' | 'fail' | 'info' | 'ai';
  time: Date;
  txHash?: string;
}

let pet: PetData | null = null;
let activeJob: ActiveJob | null = null;
let activities: ActivityEntry[] = [];
let updateInterval: ReturnType<typeof setInterval> | null = null;
let blockInterval: ReturnType<typeof setInterval> | null = null;
let txBlocks: ('confirmed' | 'pending' | 'failed' | 'empty')[] = [];

function addActivity(text: string, type: ActivityEntry['type'], txHash?: string): void {
  activities.unshift({ text, type, time: new Date(), txHash });
  if (activities.length > 50) activities.pop();
  refreshActivityFeed();
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function getStateLabel(state: PetState): string {
  const labels: Record<PetState, string> = {
    idle: '😌 Boşta',
    working: '⚡ Çalışıyor',
    happy: '😄 Mutlu!',
    sad: '😢 Üzgün',
    sleeping: '😴 Uyuyor',
    dead: '💀 Uyku Modu',
  };
  return labels[state];
}

function getStatColor(stat: string, value: number): string {
  if (stat === 'wealth') return 'var(--stat-wealth)';
  if (value > 60) return 'var(--neon-green)';
  if (value > 30) return 'var(--neon-yellow)';
  return 'var(--neon-red)';
}

// ── Render Functions ──

function renderNavbar(): string {
  const wallet = getWallet();
  return `
    <nav class="navbar">
      <div class="navbar-brand">
        <span class="logo-icon">🤖</span>
        <span>AI Tamagotchi</span>
      </div>
      <div class="navbar-wallet">
        <div class="monad-badge">
          <span class="monad-dot"></span>
          <span>Monad Testnet</span>
          <span id="block-number" style="opacity:0.6">#${formatBlockNumber(getBlockNumber())}</span>
        </div>
        ${wallet.connected ? `
          <span class="wallet-balance" id="header-wallet-balance">💰 ${wallet.balance.toFixed(4)} MON</span>
          <span class="wallet-address">${truncateAddress(wallet.address)}</span>
          <button id="btn-disconnect" class="btn btn-secondary" style="padding:6px 12px;font-size:0.8rem">🔌</button>
        ` : ''}
      </div>
    </nav>
  `;
}

function renderPetPanel(): string {
  if (!pet) return '';
  const emoji = getPetEmoji(pet.type);
  const isSleeping = pet.state === 'sleeping';

  return `
    <div class="pet-panel" id="pet-panel-container">
      <div class="pet-avatar-container glass-card" id="pet-avatar-area">
        <div class="pet-avatar-bg"></div>
        <div class="pet-display state-${pet.state}" id="pet-emoji">
          ${emoji}
        </div>
        <div id="zzz-wrapper">
          ${isSleeping ? `
            <div class="zzz-container">
              <span class="zzz">💤</span>
              <span class="zzz">💤</span>
              <span class="zzz">💤</span>
            </div>
          ` : ''}
        </div>
        <div class="pet-name">${pet.name}</div>
        <div class="pet-level-badge" id="pet-level-display">⭐ Seviye ${pet.stats.level}</div>
        <div class="pet-state-label" id="pet-state-display">${getStateLabel(pet.state)}</div>
      </div>

      <div class="quick-actions glass-card">
        <div class="quick-actions-title">⚡ Hızlı Aksiyonlar</div>
        <div class="quick-actions-grid">
          <button id="btn-feed" class="btn btn-secondary btn-quick">🍔 Besle</button>
          <button id="btn-rest" class="btn btn-secondary btn-quick">😴 Dinlendir</button>
          <button id="btn-pet" class="btn btn-secondary btn-quick">❤️ Sev</button>
          <button id="btn-reset" class="btn btn-danger btn-quick" style="font-size:0.75rem">🔄 Sıfırla</button>
        </div>
      </div>
    </div>
  `;
}

function renderStatsPanel(): string {
  if (!pet) return '';
  const s = pet.stats;

  return `
    <div class="center-panel">
      <div class="stats-card glass-card" id="stat-bars-container">
        <div class="stats-title">📊 Pet İstatistikleri</div>

        <div class="stat-row">
          <div class="stat-header">
            <span class="stat-label">⚡ Enerji</span>
            <span class="stat-value" id="val-energy" style="color:${getStatColor('energy', s.energy)}">${Math.floor(s.energy)}%</span>
          </div>
          <div class="stat-bar-container">
            <div class="stat-bar-fill" id="bar-energy" style="width:${s.energy}%;background:${getStatColor('energy', s.energy)}"></div>
          </div>
        </div>

        <div class="stat-row">
          <div class="stat-header">
            <span class="stat-label">😊 Mutluluk</span>
            <span class="stat-value" id="val-happiness" style="color:${getStatColor('happiness', s.happiness)}">${Math.floor(s.happiness)}%</span>
          </div>
          <div class="stat-bar-container">
            <div class="stat-bar-fill" id="bar-happiness" style="width:${s.happiness}%;background:${getStatColor('happiness', s.happiness)}"></div>
          </div>
        </div>

        <div class="stat-row">
          <div class="stat-header">
            <span class="stat-label">🍔 Tokluk</span>
            <span class="stat-value" id="val-hunger" style="color:${getStatColor('hunger', s.hunger)}">${Math.floor(s.hunger)}%</span>
          </div>
          <div class="stat-bar-container">
            <div class="stat-bar-fill" id="bar-hunger" style="width:${s.hunger}%;background:${getStatColor('hunger', s.hunger)}"></div>
          </div>
        </div>

        <div class="xp-section">
          <div class="xp-header">
            <span class="xp-label">XP İlerlemesi</span>
            <span class="xp-value" id="val-xp">${s.xp} / ${s.xpToNext}</span>
          </div>
          <div class="stat-bar-container">
            <div class="stat-bar-fill" id="bar-xp" style="width:${(s.xp / s.xpToNext) * 100}%;background:var(--monad-purple)"></div>
          </div>
        </div>
      </div>

      <div class="wealth-card glass-card">
        <div class="wealth-label">💰 Toplam Servet (Gerçek Cüzdan)</div>
        <div class="wealth-amount text-gradient" id="real-wealth-display">${getWallet().balance.toFixed(4)} MON</div>
        <div class="wealth-stats">
          <div class="wealth-stat">
            <div class="wealth-stat-value" id="val-earned" style="color:var(--neon-green)">+${pet.totalEarned.toFixed(3)}</div>
            <div class="wealth-stat-label">Sanal Kazanılan</div>
          </div>
          <div class="wealth-stat">
            <div class="wealth-stat-value" id="val-lost" style="color:var(--neon-red)">-${pet.totalLost.toFixed(3)}</div>
            <div class="wealth-stat-label">Sanal Harcanan</div>
          </div>
          <div class="wealth-stat">
            <div class="wealth-stat-value" id="val-tx" style="color:var(--neon-cyan)">${pet.jobsCompleted}</div>
            <div class="wealth-stat-label">Blockchain İşlemi</div>
          </div>
        </div>
      </div>

      ${renderTxVisualizer()}
    </div>
  `;
}

function renderMarketWatch(): string {
  const market = getMarketState();
  const sentiment = getSentimentLabel(market.sentimentValue);

  return `
    <div class="market-watch-card glass-card" id="market-watch" style="cursor:pointer">
      <div class="market-header">
        <div class="market-title" id="market-title-display">📈 Market Watch</div>
        <div class="market-sentiment-badge ${sentiment.toLowerCase()}" id="market-sentiment">${sentiment}</div>
      </div>
      
      <div class="market-meter">
        <div class="market-meter-fill"></div>
        <div class="market-meter-pointer" id="market-pointer" style="left: ${market.sentimentValue}%"></div>
      </div>
      
      <div class="market-stats-row">
        <span id="market-volatility-display">Click to expand stats 🔍</span>
        <span class="market-trend ${market.trend}" id="market-trend-display">
          ${market.trend === 'up' ? '↗' : market.trend === 'down' ? '↘' : '→'} 
        </span>
      </div>
    </div>
  `;
}

function renderTxVisualizer(): string {
  const market = getMarketState();
  const selectedDex = market.dexes.find(d => d.id === market.selectedDexId) || market.dexes[0];

  return `
    <div class="tx-visualizer glass-card">
      <div class="tx-viz-title">
        <span class="monad-dot"></span>
        ${selectedDex.name} Canlı Grafik
      </div>
      
      <div class="viz-chart-container">
        <svg viewBox="0 0 400 100" class="viz-svg-chart" id="viz-chart">
          <defs>
              <linearGradient id="vizGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="var(--monad-purple-light)" stop-opacity="0.2"/>
                  <stop offset="100%" stop-color="var(--monad-purple-light)" stop-opacity="0"/>
              </linearGradient>
          </defs>
          <path class="chart-area" d="${generateChartPath(market.history, true)}" fill="url(#vizGradient)" id="viz-path-area" />
          <path class="chart-line" d="${generateChartPath(market.history, false)}" fill="none" stroke="var(--monad-purple-light)" stroke-width="1.5" id="viz-path-line" />
        </svg>
      </div>

      <div class="tx-viz-stats">
        <span>Block #<span id="tx-block-num">${formatBlockNumber(getBlockNumber())}</span></span>
        <span id="viz-price-display" style="color:var(--monad-purple-light)">$${selectedDex.price.toFixed(4)}</span>
      </div>
    </div>
  `;
}

function renderJobsPanel(): string {
  if (!pet) return '';
  const jobs = getJobs();
  const isWorking = !!activeJob;
  const canWork = pet.state !== 'dead' && pet.state !== 'sleeping' && pet.stats.energy > 10;

  return `
    <div class="right-panel">
      <div id="active-job-container">
        ${activeJob ? renderActiveJob() : ''}
      </div>

      ${renderMarketWatch()}

      <div class="jobs-card glass-card">
        <div class="jobs-title">📈 Borsa İşlemleri</div>
        <div class="job-subtitle">Seviye arttıkça kazanç artar! Market bullish ise ekstra bonus!</div>
        <div class="job-list" id="job-list-container">
          ${jobs.map(job => {
    const leverageBadge = (job.leverage && job.leverage > 1) ? `<span class="badge badge-red" style="font-size:10px; margin-left:5px">${job.leverage}x</span>` : '';
    return `
              <div class="job-item ${isWorking || !canWork ? 'disabled' : ''}" data-job-type="${job.type}">
                <span class="job-icon">${job.icon}</span>
                <div class="job-info">
                  <div class="job-label">${job.label} ${leverageBadge}</div>
                  <div class="job-desc">${job.description}</div>
                </div>
                <span class="job-arrow">→</span>
              </div>
            `;
  }).join('')}
        </div>
      </div>

      <div class="activity-card glass-card">
        <div class="activity-title">📋 Aktivite Akışı</div>
        <div class="activity-list" id="activity-list">
          ${activities.length === 0 ? `
            <div class="activity-empty">Pet'ini besle, sonra borsaya gönder! 🚀</div>
          ` : activities.map(renderActivityItem).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderActiveJob(): string {
  if (!activeJob) return '';
  const progress = getJobProgress(activeJob);
  const remaining = Math.max(0, activeJob.estimatedEnd - Date.now());
  const seconds = Math.ceil(remaining / 1000);

  return `
    <div class="active-job-card glass-card">
      <div class="active-job-header">
        <span class="job-icon">${activeJob.job.icon}</span>
        <div class="active-job-info">
          <div class="active-job-label">${activeJob.job.label}</div>
          <div class="active-job-pool">${activeJob.pool.pair} @ ${activeJob.pool.protocol}</div>
        </div>
        <span class="badge badge-yellow">⚡ Aktif</span>
      </div>
      <div class="job-progress-bar">
        <div class="job-progress-fill" style="width:${progress * 100}%"></div>
      </div>
      <div class="job-timer">${seconds > 0 ? `${seconds}s kaldı` : 'Tamamlanıyor...'}</div>
    </div>
  `;
}

function renderActivityItem(entry: ActivityEntry): string {
  return `
    <div class="activity-item ${entry.type}">
      <div class="activity-text">${entry.text}</div>
      <div class="activity-time">${formatTime(entry.time)}</div>
      ${entry.txHash ? `<div class="activity-tx">TX: ${entry.txHash.slice(0, 14)}...${entry.txHash.slice(-6)}</div>` : ''}
    </div>
  `;
}

function refreshActivityFeed(): void {
  const list = document.getElementById('activity-list');
  if (list) {
    const newContent = activities.length === 0
      ? `<div class="activity-empty">Pet'ini besle, sonra borsaya gönder! 🚀</div>`
      : activities.map(renderActivityItem).join('');
    if (list.innerHTML !== newContent) {
      list.innerHTML = newContent;
    }
  }
}

// ── Partial UI Updates ──

function updateStatsUI(): void {
  if (!pet) return;
  const s = pet.stats;

  const elements = {
    'val-energy': `${Math.floor(s.energy)}%`,
    'val-happiness': `${Math.floor(s.happiness)}%`,
    'val-hunger': `${Math.floor(s.hunger)}%`,
    'val-xp': `${s.xp} / ${s.xpToNext}`,
    'pet-level-display': `⭐ Seviye ${s.level}`,
    'pet-state-display': getStateLabel(pet.state),
    'real-wealth-display': `${getWallet().balance.toFixed(4)} MON`,
    'val-earned': `+${pet.totalEarned.toFixed(3)}`,
    'val-lost': `-${pet.totalLost.toFixed(3)}`,
    'val-tx': `${pet.jobsCompleted.toString()}`
  };

  for (const [id, value] of Object.entries(elements)) {
    const el = document.getElementById(id);
    if (el && el.textContent !== value) el.textContent = value;
  }

  const updateBar = (id: string, value: number, colorId: string) => {
    const bar = document.getElementById(id);
    if (bar) {
      bar.style.width = `${value}%`;
      bar.style.backgroundColor = getStatColor(colorId, value);
    }
    const valEl = document.getElementById(`val-${colorId}`);
    if (valEl) valEl.style.color = getStatColor(colorId, value);
  };

  updateBar('bar-energy', s.energy, 'energy');
  updateBar('bar-happiness', s.happiness, 'happiness');
  updateBar('bar-hunger', s.hunger, 'hunger');

  const xpBar = document.getElementById('bar-xp');
  if (xpBar) xpBar.style.width = `${(s.xp / s.xpToNext) * 100}%`;

  const petEmoji = document.getElementById('pet-emoji');
  if (petEmoji) {
    petEmoji.className = `pet-display state-${pet.state}`;
  }

  const zzzWrapper = document.getElementById('zzz-wrapper');
  if (zzzWrapper) {
    const isSleeping = pet.state === 'sleeping';
    if (isSleeping && !zzzWrapper.hasChildNodes()) {
      zzzWrapper.innerHTML = `<div class="zzz-container"><span class="zzz">💤</span><span class="zzz">💤</span><span class="zzz">💤</span></div>`;
    } else if (!isSleeping && zzzWrapper.hasChildNodes()) {
      zzzWrapper.innerHTML = '';
    }
  }

  const isWorking = !!activeJob;
  const canWork = pet.state !== 'dead' && pet.state !== 'sleeping' && pet.stats.energy > 10;
  document.querySelectorAll('.job-item').forEach(item => {
    if (isWorking || !canWork) item.classList.add('disabled');
    else item.classList.remove('disabled');
  });

  updateMarketUI();
}

function updateMarketUI(): void {
  if (!pet) return;
  const market = updateMarket(pet.stats.happiness);
  const sentiment = getSentimentLabel(market.sentimentValue);

  const badge = document.getElementById('market-sentiment');
  if (badge) {
    badge.textContent = sentiment;
    badge.className = `market-sentiment-badge ${sentiment.toLowerCase()}`;
  }

  const pointer = document.getElementById('market-pointer');
  if (pointer) pointer.style.left = `${market.sentimentValue}%`;

  const trendDisplay = document.getElementById('market-trend-display');
  if (trendDisplay) {
    trendDisplay.className = `market-trend ${market.trend}`;
    trendDisplay.textContent = `${market.trend === 'up' ? '↗' : market.trend === 'down' ? '↘' : '→'}`;
  }

  // Selected DEX UI logic
  const selectedDex = market.dexes.find(d => d.id === market.selectedDexId);
  if (selectedDex) {
    const titleEl = document.getElementById('market-title-display');
    if (titleEl) titleEl.textContent = `📈 ${selectedDex.name}`;

    const volEl = document.getElementById('market-volatility-display');
    if (volEl) volEl.innerHTML = `<span style="color:var(--monad-purple-light)">$${selectedDex.price.toFixed(3)}</span> | Vol: ${selectedDex.volume}`;

    // Update Viz Chart
    const vizArea = document.getElementById('viz-path-area') as unknown as SVGPathElement;
    const vizLine = document.getElementById('viz-path-line') as unknown as SVGPathElement;
    const priceDisp = document.getElementById('viz-price-display');

    if (vizArea) vizArea.setAttribute('d', generateChartPath(market.history, true));
    if (vizLine) vizLine.setAttribute('d', generateChartPath(market.history, false));
    if (priceDisp) priceDisp.textContent = `$${selectedDex.price.toFixed(4)}`;
  }
}

function updateActiveJobUI(): void {
  const container = document.getElementById('active-job-container');
  if (container) {
    container.innerHTML = activeJob ? renderActiveJob() : '';
  }
}

// ── Full Render & Refresh ──

function fullRender(): string {
  return `
    ${renderNavbar()}
    <div class="dashboard-page">
      <div class="dashboard-grid">
        ${renderPetPanel()}
        ${renderStatsPanel()}
        ${renderJobsPanel()}
      </div>
    </div>
  `;
}

function refreshUI(): void {
  updateStatsUI();
}

// ── Event Listeners ──

function attachEventListeners(): void {
  // Feed
  const btnFeed = document.getElementById('btn-feed');
  btnFeed?.addEventListener('click', async () => {
    if (!pet) return;

    // Show loading state
    const originalText = btnFeed.innerHTML;
    btnFeed.innerHTML = '<div class="spinner" style="display:inline-block;width:12px;height:12px;border-width:2px;margin-right:5px"></div> Onay...';
    btnFeed.setAttribute('disabled', 'true');
    addActivity('🕒 MetaMask üzerinden 0.01 MON ödeme onaylanıyor...', 'info');

    import('../web3/wallet').then(async ({ feedOnChainPet, getWallet, getUserPetId }) => {
      const tokenId = await getUserPetId();
      if (!tokenId) {
        addActivity(`❌ Cüzdanınızda pet bulunamadı! Lütfen önce Mint işlemini tamamlayın.`, 'fail');
        refreshUI();
        return;
      }

      const result = await feedOnChainPet(tokenId);

      if (result.success) {
        pet = feedPet(pet!);
        if (result.newBalance !== undefined) {
          pet.stats.wealth = result.newBalance;
        }
        savePet(pet);
        addActivity(`🍔 Pet beslendi! Tokluk +20 (TXT: ${result.hash?.slice(0, 10)}...)`, 'success');
      } else {
        addActivity(`❌ Besleme başarısız: ${result.error?.slice(0, 40) || 'Hata'}`, 'fail');
      }

      btnFeed.innerHTML = originalText;
      btnFeed.removeAttribute('disabled');
      updateStatsUI();
    });
  });

  // Rest
  document.getElementById('btn-rest')?.addEventListener('click', () => {
    if (!pet) return;
    pet = restPet(pet);
    savePet(pet);
    addActivity('😴 Pet dinlenmeye gönderildi. Enerji +30', 'info');
    updateStatsUI();
  });

  // Pat/Love
  document.getElementById('btn-pet')?.addEventListener('click', () => {
    if (!pet) return;
    pet = {
      ...pet,
      stats: { ...pet.stats, happiness: Math.min(100, pet.stats.happiness + 10) },
      state: 'happy',
    };
    savePet(pet);
    addActivity('❤️ Pet sevildi! Mutluluk +10', 'success');

    // Show speech bubble
    const avatarArea = document.getElementById('pet-avatar-area');
    if (avatarArea) {
      const responses = ['Senin en iyi arkadaşınım! 💕', 'Teşekkürler patron! 🥰', 'MON kazanmaya hazırım! 🚀', 'Hadi çalışalım! ⚡'];
      showTypingBubble(avatarArea, responses[Math.floor(Math.random() * responses.length)]);
    }
    refreshUI();
  });

  // Reset
  document.getElementById('btn-reset')?.addEventListener('click', () => {
    if (confirm('Pet sıfırlansın mı? Tüm ilerleme kaybolacak!')) {
      deletePet();
      disconnectWallet();
      if (updateInterval) clearInterval(updateInterval);
      if (blockInterval) clearInterval(blockInterval);
      location.reload();
    }
  });

  // Disconnect
  document.getElementById('btn-disconnect')?.addEventListener('click', () => {
    if (confirm('Cüzdan bağlantısı kesilsin mi?')) {
      disconnectWallet();
      if (updateInterval) clearInterval(updateInterval);
      if (blockInterval) clearInterval(blockInterval);
      location.reload();
    }
  });

  // Market Watch Open
  document.getElementById('market-watch')?.addEventListener('click', () => {
    renderMarketModal();
  });

  // Job items
  document.querySelectorAll('.job-item').forEach(item => {
    item.addEventListener('click', () => {
      if (item.classList.contains('disabled')) return;
      const jobType = item.getAttribute('data-job-type');
      if (!jobType || !pet || activeJob) return;

      const job = getJobs().find(j => j.type === jobType);
      if (!job) return;

      handleStartJob(job);
    });
  });
}

// ── Job Handling ──

function handleStartJob(job: Job): void {
  if (!pet) return;

  activeJob = startJob(pet, job);
  pet = { ...pet, state: 'working' };
  savePet(pet);
  updateActiveJobUI();
  updateStatsUI();

  // Show AI decision in speech bubble
  const avatarArea = document.getElementById('pet-avatar-area');
  if (avatarArea) {
    showTypingBubble(avatarArea, activeJob.aiDecision);
  }

  addActivity(`🧠 AI Analizi: ${activeJob.aiDecision}`, 'ai');
  addActivity(`🕒 Borsa işlemine gönderiliyor... On-chain onay bekleniyor!`, 'info');

  // For the final hybrid approach: we need to determine the success/failure FIRST 
  // so we can ask the user to sign the correct MetaMask transaction (Payment or Receive).
  // Simulate job completion logic early:
  const result = completeJob(activeJob, pet.stats.level);

  import('../web3/wallet').then(async ({ workOnChainPet, getWallet, getUserPetId }) => {
    const tokenId = await getUserPetId();
    if (!tokenId) {
      addActivity(`❌ Cüzdanınızda pet bulunamadı! Lütfen önce Mint işlemini tamamlayın.`, 'fail');
      activeJob = null;
      pet = { ...pet!, state: 'idle' };
      savePet(pet);
      updateActiveJobUI();
      updateStatsUI();
      return;
    }

    addActivity(`🕒 ${result.success ? "Kazanılıyor ✨ (Ödül Onayı Bekleniyor)" : "Kaybedildi 📉 (Ceza Onayı Bekleniyor)"}`, 'info');

    // Trigger smart contract work function WITH the outcome and Exact Amount calculated by the game
    const txResponse = await workOnChainPet(tokenId, result.success, Math.abs(result.earned));

    if (txResponse.success && activeJob) {
      handleJobCompleteTx(result, txResponse.hash, txResponse.newBalance);
    } else {
      addActivity(`❌ Görev iptal edildi veya başarısız oldu: ${txResponse.error?.slice(0, 40) || 'Hata'}`, 'fail');
      activeJob = null;
      pet = { ...pet!, state: 'idle' };
      savePet(pet);
      updateActiveJobUI();
      updateStatsUI();
    }
  });
}

function handleJobCompleteTx(result: any, txHash?: string, newBalance?: number): void {
  if (!activeJob || !pet) return;

  const { pet: updatedPet, leveledUp } = applyJobResult(pet!, result.earned, 50);
  pet = updatedPet;

  if (newBalance !== undefined) {
    pet.stats.wealth = newBalance;
  }

  savePet(pet);

  addActivity(`${result.message} (Ağ üzerinde işlendi)`, result.success ? 'success' : 'fail', txHash);
  addActivity(`📊 XP +50 | Seviye: ${pet.stats.level}`, 'info');

  // Animations
  const emoji = document.getElementById('pet-emoji');
  if (emoji) {
    emoji.classList.add(result.success ? 'anim-win' : 'anim-loss');
    setTimeout(() => emoji.classList.remove('anim-win', 'anim-loss'), 1500);
  }

  // TX blocks (updated in market history now)
  const txs = simulateParallelTxs(3);
  txs.forEach(tx => txBlocks.push(tx.status));

  activeJob = null;
  updateActiveJobUI();

  if (leveledUp) {
    showLevelUpModal();
    const petEmoji = document.getElementById('pet-emoji');
    if (petEmoji) {
      const rect = petEmoji.getBoundingClientRect();
      burstParticles(rect.left + rect.width / 2, rect.top + rect.height / 2, 40);
    }
    addActivity(`🎉 SEVİYE ATLADI! Yeni Seviye: ${pet.stats.level}`, 'success');
  }

  updateStatsUI();

  setTimeout(() => {
    if (pet && pet.state !== 'dead' && pet.state !== 'sleeping') {
      pet = { ...pet, state: 'idle' };
      savePet(pet);
      updateStatsUI();
    }
  }, 3000);
}

function showLevelUpModal(): void {
  if (!pet) return;

  const overlay = document.createElement('div');
  overlay.className = 'level-up-overlay';
  overlay.innerHTML = `
    <div class="level-up-content">
      <div class="level-up-icon">${getPetEmoji(pet.type)}</div>
      <div class="level-up-title">SEVİYE ATLADI! 🎉</div>
      <div class="level-up-level">Seviye ${pet.stats.level - 1} → Seviye ${pet.stats.level}</div>
      <button class="btn btn-primary" style="margin-top:var(--space-lg)">🚀 Devam Et</button>
    </div>
  `;

  overlay.addEventListener('click', () => overlay.remove());
  document.body.appendChild(overlay);

  setTimeout(() => overlay.remove(), 5000);
}

// ── Game Loop ──

function startGameLoop(): void {
  // Main stat update loop
  updateInterval = setInterval(() => {
    if (!pet) return;
    pet = updatePetStats(pet);
    savePet(pet);
    updateStatsUI();
  }, 3000);

  // Block number increment
  blockInterval = setInterval(() => {
    incrementBlock();
    const blockEl = document.getElementById('block-number');
    const txBlockEl = document.getElementById('tx-block-num');
    if (blockEl) blockEl.textContent = `#${formatBlockNumber(getBlockNumber())}`;
    if (txBlockEl) txBlockEl.textContent = formatBlockNumber(getBlockNumber());
  }, 1000);
}

// ── Main Export ──

export function renderDashboard(onLogout: () => void): string {
  pet = loadPet();
  if (!pet) {
    setTimeout(() => onLogout(), 100);
    return '';
  }

  // Update stats from last session
  pet = updatePetStats(pet);
  savePet(pet);

  // Initialize TX blocks
  txBlocks = [];

  // Welcome activity
  addActivity(`🟢 ${pet.name} uyandı! Monad ağına bağlı.`, 'info');

  setTimeout(() => {
    attachEventListeners();
    startGameLoop();

    // Initial AI greeting
    const avatarArea = document.getElementById('pet-avatar-area');
    if (avatarArea) {
      const greetings = [
        'Merhaba patron! Bugün ne yapıyoruz? 🤔',
        'Borsa havuzları taranıyor... Fırsat arıyorum! 🔍',
        'Monad blokları hızlı akıyor! Hadi çalışalım! ⚡',
      ];
      showTypingBubble(avatarArea, greetings[Math.floor(Math.random() * greetings.length)]);
    }
  }, 200);

  return fullRender();
}
