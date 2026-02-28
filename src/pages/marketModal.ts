// ========================================
//  Market Modal — Detailed Graph & DEXes
// ========================================

import { getMarketState, getSentimentLabel, setSelectedDex, DexData } from '../game/market';

export function renderMarketModal(): void {
    const market = getMarketState();
    const sentiment = getSentimentLabel(market.sentimentValue);

    const overlay = document.createElement('div');
    overlay.className = 'market-modal-overlay';
    overlay.id = 'market-modal';

    const dexListHtml = market.dexes.map(dex => `
        <div class="dex-item">
            <div class="dex-info">
                <div class="dex-name">${dex.name}</div>
                <div class="dex-vol">Vol: ${dex.volume}</div>
            </div>
            <div class="dex-price-group">
                <div class="dex-price">$${dex.price.toFixed(4)}</div>
                <div class="dex-change ${dex.change24h >= 0 ? 'up' : 'down'}">
                    ${dex.change24h >= 0 ? '+' : ''}${dex.change24h.toFixed(2)}%
                </div>
            </div>
            <button class="btn btn-secondary btn-trade" data-dex="${dex.id}">Swap</button>
        </div>
    `).join('');

    overlay.innerHTML = `
        <div class="market-modal-content glass-card">
            <div class="modal-header">
                <h2>📈 Market Intelligence</h2>
                <button class="modal-close" id="close-market-modal">×</button>
            </div>
            
            <div class="sentiment-banner ${sentiment.toLowerCase()}">
                Current Sentiment: <strong>${sentiment}</strong> (${Math.floor(market.sentimentValue)}/100)
            </div>

            <div class="market-chart-container">
                <svg viewBox="0 0 400 150" class="market-svg-chart">
                    <defs>
                        <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stop-color="var(--monad-purple)" stop-opacity="0.3"/>
                            <stop offset="100%" stop-color="var(--monad-purple)" stop-opacity="0"/>
                        </linearGradient>
                    </defs>
                    <path class="chart-area" d="${generateChartPath(market.history, true)}" fill="url(#chartGradient)" />
                    <path class="chart-line" d="${generateChartPath(market.history, false)}" fill="none" stroke="var(--monad-purple-light)" stroke-width="2" />
                    ${generateChartPoints(market.history)}
                </svg>
            </div>

            <div class="dex-grid">
                <h3>Select Exchange</h3>
                <div class="dex-list">
                    ${dexListHtml}
                </div>
            </div>
            
            <div class="market-modal-footer">
                <p>AI Analyzed liquidity paths from all Monad DEXes. Select one to initiate trade.</p>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    // Event Listeners
    document.getElementById('close-market-modal')?.addEventListener('click', () => {
        overlay.classList.add('exit');
        setTimeout(() => overlay.remove(), 300);
    });

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            overlay.classList.add('exit');
            setTimeout(() => overlay.remove(), 300);
        }
    });

    // Trade buttons
    overlay.querySelectorAll('.btn-trade').forEach(btn => {
        btn.addEventListener('click', () => {
            const dexId = (btn as HTMLElement).dataset.dex;
            if (dexId) {
                setSelectedDex(dexId);
            }
            console.log(`[Market] Selected DEX: ${dexId}`);
            // Logic to trigger a job will go here or through a callback
            overlay.remove();
            // Trigger a random job but with the selected DEX context?
            // For now, let's just trigger the Job panel scroll or a random job.
            const jobsCard = document.querySelector('.jobs-card');
            if (jobsCard) {
                jobsCard.scrollIntoView({ behavior: 'smooth' });
                jobsCard.classList.add('highlight-flash');
                setTimeout(() => jobsCard.classList.remove('highlight-flash'), 2000);
            }
        });
    });
}

export function generateChartPath(history: any[], isArea: boolean): string {
    if (history.length < 2) return '';

    const width = 400;
    const height = 150;
    const min = Math.min(...history.map(p => p.value)) * 0.9;
    const max = Math.max(...history.map(p => p.value)) * 1.1;
    const range = max - min;

    const points = history.map((p, i) => {
        const x = (i / (history.length - 1)) * width;
        const y = height - ((p.value - min) / range) * height;
        return `${x},${y}`;
    });

    let path = `M ${points[0]}`;
    for (let i = 1; i < points.length; i++) {
        path += ` L ${points[i]}`;
    }

    if (isArea) {
        path += ` L ${width},${height} L 0,${height} Z`;
    }

    return path;
}

export function generateChartPoints(history: any[]): string {
    const width = 400;
    const height = 150;
    const min = Math.min(...history.map(p => p.value)) * 0.9;
    const max = Math.max(...history.map(p => p.value)) * 1.1;
    const range = max - min;

    // Only return last 5 points to keep SVG clean
    return history.slice(-5).map((p, i) => {
        const idx = history.length - 5 + i;
        const x = (idx / (history.length - 1)) * width;
        const y = height - ((p.value - min) / range) * height;
        return `<circle cx="${x}" cy="${y}" r="2" fill="var(--monad-purple-light)" class="chart-dot" />`;
    }).join('');
}
