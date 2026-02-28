// ========================================
//  Borsa İşlemleri — Rastgele DEX/Trading Görevleri
// ========================================

import type { Pool } from './pools';
import { getPools, getRiskLabel } from './pools';
import { getMarketMultiplier, getMarketState } from './market';
import type { PetData } from './pet';

export type JobType = 'yield_farming' | 'liquidity' | 'arbitrage' | 'staking';

export interface Job {
    type: JobType;
    label: string;
    icon: string;
    description: string;
    durationMs: number;
    riskMultiplier: number;
    xpReward: number;
    leverage?: number; // Added leverage property
}

export interface ActiveJob {
    job: Job;
    pool: Pool;
    startedAt: number;
    estimatedEnd: number;
    aiDecision: string;
    txHashes: string[];
}

export interface JobResult {
    success: boolean;
    earned: number;
    xp: number;
    message: string;
    txHash: string;
}

const JOBS: Job[] = [
    {
        type: 'staking',
        label: 'Güvenli Stake (Lido)',
        icon: '🔒',
        description: 'MON tokenlarını kilitle, çok düşük riskle sabit getiri.',
        durationMs: 20000,
        riskMultiplier: 0.3,
        xpReward: 10,
        leverage: 1,
    },
    {
        type: 'liquidity',
        label: 'Spot İşlem (ETH/MON)',
        icon: '📈',
        description: 'Pariteler arası spot al-sat yap, piyasa riskini al.',
        durationMs: 15000,
        riskMultiplier: 1.0,
        xpReward: 30,
        leverage: 1,
    },
    {
        type: 'arbitrage',
        label: '10x Kaldıraçlı İşlem',
        icon: '🚀',
        description: '10 kat kaldıraçla fırsatları kovala. Dikkatli ol!',
        durationMs: 12000,
        riskMultiplier: 2.5,
        xpReward: 60,
        leverage: 10,
    },
    {
        type: 'yield_farming',
        label: '50x Degen Long',
        icon: '🎰',
        description: 'Tüm sermayeyle 50x daldık! Ya zenginlik ya likidite...',
        durationMs: 10000,
        riskMultiplier: 6.0,
        xpReward: 150,
        leverage: 50,
    },
];

export function getJobs(): Job[] {
    return JOBS;
}

function generateTxHash(): string {
    return '0x' + Array.from({ length: 64 }, () =>
        Math.floor(Math.random() * 16).toString(16)
    ).join('');
}

export function aiSelectPool(job: Job): { pool: Pool; reasoning: string } {
    const pools = getPools();

    // Rastgele borsa havuzu seçimi — her işlem farklı
    let selectedPool: Pool;
    let reasoning: string;

    const reasons = [
        'Fiyat hareketi analizi tamamlandı.',
        'Borsa order book tarandı.',
        'Likidite derinliği kontrol edildi.',
        'Spread ve slippage hesaplandı.',
    ];
    const reason = reasons[Math.floor(Math.random() * reasons.length)];

    switch (job.type) {
        case 'yield_farming': {
            const candidates = pools.filter(p => p.risk !== 'high');
            selectedPool = candidates[Math.floor(Math.random() * candidates.length)] || pools[0];
            reasoning = `${reason} ${selectedPool.pair} @ ${selectedPool.protocol} — APY ${selectedPool.apy}%. Borsa işlemine gidiyorum! 🚜`;
            break;
        }
        case 'liquidity': {
            const byTvl = [...pools].sort((a, b) => b.tvl - a.tvl);
            const pick = Math.floor(Math.random() * Math.min(3, byTvl.length));
            selectedPool = byTvl[pick] || pools[0];
            reasoning = `${reason} ${selectedPool.pair} TVL $${(selectedPool.tvl / 1e6).toFixed(1)}M. Likidite ekleniyor! 💧`;
            break;
        }
        case 'arbitrage': {
            selectedPool = pools[Math.floor(Math.random() * pools.length)];
            const spread = (Math.random() * 3 + 0.3).toFixed(2);
            reasoning = `${reason} ${selectedPool.protocol}↔MonadSwap ${selectedPool.pair} fark: %${spread}. Arbitraj denemesi! ⚡`;
            break;
        }
        case 'staking': {
            const safe = pools.filter(p => p.risk === 'low');
            selectedPool = safe[Math.floor(Math.random() * safe.length)] || pools[0];
            reasoning = `${reason} ${selectedPool.pair} (${getRiskLabel(selectedPool.risk)}). Stake işlemi başlıyor 🔒`;
            break;
        }
        default:
            selectedPool = pools[Math.floor(Math.random() * pools.length)];
            reasoning = `${reason} ${selectedPool.pair} seçildi.`;
    }

    return { pool: selectedPool, reasoning };
}

export function startJob(_pet: PetData, job: Job): ActiveJob {
    const { pool, reasoning } = aiSelectPool(job);

    return {
        job,
        pool,
        startedAt: Date.now(),
        estimatedEnd: Date.now() + job.durationMs,
        aiDecision: reasoning,
        txHashes: [generateTxHash()],
    };
}

export function completeJob(activeJob: ActiveJob, level: number = 1): JobResult {
    const { job, pool } = activeJob;
    const marketState = getMarketState();
    const leverage = job.leverage || 1;

    // Realistic Success Rates based on Risk & Leverage
    let baseSuccessRate: number;
    if (leverage >= 50) baseSuccessRate = 0.20; // 50x is pure gamble
    else if (leverage >= 10) baseSuccessRate = 0.42; // 10x is high risk
    else if (pool.risk === 'low') baseSuccessRate = 0.92; // Staking almost always wins
    else baseSuccessRate = 0.72; // Spot is medium

    // Market sentiment influence (Bullish boosts success chance)
    const sentimentBoost = (marketState.sentimentValue - 50) / 400; // ±12.5%

    const jitter = (Math.random() - 0.5) * 0.1; // ±5%
    const success = Math.random() < Math.max(0.05, Math.min(0.98, baseSuccessRate + sentimentBoost + jitter));

    let earned: number;
    const txHash = generateTxHash();

    // Multipliers
    const levelMultiplier = 1 + (level - 1) * 0.25;
    const marketMultiplier = getMarketMultiplier();

    if (success) {
        // Earnings scale with leverage and risk
        const baseEarn = (pool.apy / 150) * job.riskMultiplier * (0.6 + Math.random() * 0.9);
        earned = parseFloat((baseEarn * levelMultiplier * marketMultiplier).toFixed(3));
        earned = Math.max(0.001, earned);
    } else {
        // Losses scale heavily with leverage
        const isLiquidation = leverage >= 10 && Math.random() < (leverage / 100);

        if (isLiquidation) {
            // Liquidation: Significant loss (capped for safety)
            earned = -Math.max(0.02, parseFloat(((pool.apy / 50) * job.riskMultiplier).toFixed(3)));
        } else {
            const baseLoss = (pool.apy / 200) * job.riskMultiplier * (0.5 + Math.random() * 1.2);
            earned = -Math.max(0.001, parseFloat((baseLoss * levelMultiplier).toFixed(3)));
        }
    }

    const xp = success ? job.xpReward : Math.floor(job.xpReward * 0.3);

    let message: string;
    if (success) {
        message = `✅ ${job.label} Başarılı! +${earned.toFixed(3)} MON kâr edildi.`;
    } else {
        const isLiquidation = Math.abs(earned) > 0.015 && leverage >= 10;
        message = isLiquidation
            ? `💀 LİKİDİTE OLDU! ${job.label} patladı, ${Math.abs(earned).toFixed(3)} MON kayıp.`
            : `❌ ${job.label} Zararla Kapandı! ${Math.abs(earned).toFixed(3)} MON kayıp.`;
    }

    return { success, earned, xp, message, txHash };
}

export function getJobProgress(activeJob: ActiveJob): number {
    const elapsed = Date.now() - activeJob.startedAt;
    return Math.min(1, elapsed / activeJob.job.durationMs);
}
