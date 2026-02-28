// ========================================
//  Borsa / DEX Pool Data — Rastgele piyasa simülasyonu
// ========================================

export interface Pool {
    id: string;
    name: string;
    pair: string;
    protocol: string;
    apy: number;
    tvl: number;
    risk: 'low' | 'medium' | 'high';
    icon: string;
}

const BORSA_PROTOCOLS = ['MonadSwap', 'NadDEX', 'DegenSwap', 'BridgeSwap', 'ShadowFi', 'MonadDEX', 'CryptoBorsa'];
const PAIRS = [
    { pair: 'MON/USDC', baseApy: 12.5, baseTvl: 4200000, risk: 'low' as const, icon: '💎' },
    { pair: 'MON/ETH', baseApy: 34.2, baseTvl: 1800000, risk: 'medium' as const, icon: '⚡' },
    { pair: 'MON/WBTC', baseApy: 45.8, baseTvl: 950000, risk: 'high' as const, icon: '🔥' },
    { pair: 'USDC/USDT', baseApy: 5.2, baseTvl: 12000000, risk: 'low' as const, icon: '🛡️' },
    { pair: 'MON/PEPE', baseApy: 128.4, baseTvl: 320000, risk: 'high' as const, icon: '🐸' },
    { pair: 'ETH/USDC', baseApy: 18.7, baseTvl: 8500000, risk: 'low' as const, icon: '🌊' },
    { pair: 'MON/SOL', baseApy: 56.3, baseTvl: 650000, risk: 'medium' as const, icon: '🌉' },
    { pair: 'MON/???', baseApy: 420.0, baseTvl: 89000, risk: 'high' as const, icon: '☠️' },
];

export function getPools(): Pool[] {
    // Her çağrıda rastgele borsa havuzları — gerçek piyasa gibi
    return PAIRS.map((p, i) => {
        const apyVar = 0.7 + Math.random() * 0.6;
        const tvlVar = 0.85 + Math.random() * 0.3;
        const protocol = BORSA_PROTOCOLS[Math.floor(Math.random() * BORSA_PROTOCOLS.length)];
        return {
            id: `pool-${i}-${Date.now()}`,
            name: `${p.pair} ${p.risk === 'high' ? 'Volatil' : p.risk === 'medium' ? 'Orta' : 'Stabil'}`,
            pair: p.pair,
            protocol,
            apy: parseFloat((p.baseApy * apyVar).toFixed(1)),
            tvl: Math.floor(p.baseTvl * tvlVar),
            risk: p.risk,
            icon: p.icon,
        };
    });
}

export function getPoolById(id: string): Pool | undefined {
    return getPools().find(p => p.id === id);
}

export function formatTVL(tvl: number): string {
    if (tvl >= 1_000_000) return `$${(tvl / 1_000_000).toFixed(1)}M`;
    if (tvl >= 1_000) return `$${(tvl / 1_000).toFixed(0)}K`;
    return `$${tvl}`;
}

export function getRiskColor(risk: Pool['risk']): string {
    switch (risk) {
        case 'low': return 'var(--neon-green)';
        case 'medium': return 'var(--neon-yellow)';
        case 'high': return 'var(--neon-red)';
    }
}

export function getRiskLabel(risk: Pool['risk']): string {
    switch (risk) {
        case 'low': return '🟢 Low';
        case 'medium': return '🟡 Medium';
        case 'high': return '🔴 High';
    }
}
