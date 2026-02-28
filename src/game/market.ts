// ========================================
//  Market Sentiment System
// ========================================

export type Sentiment = 'BULLISH' | 'BEARISH' | 'NEUTRAL';

export interface DexData {
    id: string;
    name: string;
    price: number;
    change24h: number;
    volume: string;
}

export interface MarketHistoryPoint {
    time: number;
    value: number; // sentiment or price
}

export interface MarketState {
    sentimentValue: number; // 0-100
    volatility: number;    // 0-1
    trend: 'up' | 'down' | 'side';
    lastUpdate: number;
    history: MarketHistoryPoint[];
    dexes: DexData[];
    selectedDexId?: string;
}

let market: MarketState = {
    sentimentValue: 50,
    volatility: 0.5,
    trend: 'side',
    lastUpdate: Date.now(),
    history: Array.from({ length: 20 }, (_, i) => ({
        time: Date.now() - (20 - i) * 5000,
        value: 40 + Math.random() * 20
    })),
    dexes: [
        { id: 'monadswap', name: 'MonadSwap', price: 1.05, change24h: 2.5, volume: '1.2M' },
        { id: 'naddex', name: 'NadDEX', price: 1.04, change24h: -1.2, volume: '800K' },
        { id: 'degenswap', name: 'DegenSwap', price: 1.08, change24h: 12.4, volume: '3.5M' },
        { id: 'shadyfi', name: 'ShadowFi', price: 0.98, change24h: -4.5, volume: '450K' },
    ],
    selectedDexId: 'monadswap',
};

export function setSelectedDex(id: string): void {
    if (market.dexes.find(d => d.id === id)) {
        market.selectedDexId = id;
    }
}

export function getMarketState(): MarketState {
    return market;
}

export function getSentimentLabel(value: number): Sentiment {
    if (value > 65) return 'BULLISH';
    if (value < 35) return 'BEARISH';
    return 'NEUTRAL';
}

export function updateMarket(petHappiness: number): MarketState {
    const now = Date.now();
    const delta = (now - market.lastUpdate) / 1000;

    // Happiness affects market sentiment
    const happinessFactor = (petHappiness - 50) / 400; // slightly stronger influence
    const randomJitter = (Math.random() - 0.5) * 3;

    let newValue = market.sentimentValue + (happinessFactor + randomJitter) * delta;
    newValue = Math.max(5, Math.min(95, newValue));

    market.sentimentValue = newValue;
    market.lastUpdate = now;

    // Update Trend
    if (randomJitter > 1.0) market.trend = 'up';
    else if (randomJitter < -1.0) market.trend = 'down';
    else market.trend = 'side';

    // Update History (every ~1 seconds ideally, but here we just append if time passed)
    const lastPoint = market.history[market.history.length - 1];
    if (now - lastPoint.time > 1000) {
        market.history.push({ time: now, value: newValue });
        if (market.history.length > 30) market.history.shift();
    }

    // Update DEXes with small random fluctuations
    market.dexes = market.dexes.map(dex => {
        const flow = (Math.random() - 0.5) * 0.01 * market.volatility;
        const newPrice = dex.price + flow;
        return {
            ...dex,
            price: parseFloat(newPrice.toFixed(4)),
            change24h: dex.change24h + (flow * 100)
        };
    });

    return market;
}

export function getMarketMultiplier(): number {
    // Bullish market gives a bonus, bearish market a penalty
    const base = market.sentimentValue / 50; // 0.1 to 1.9
    return 0.8 + (base * 0.4); // ranges from ~0.88 to ~1.56
}
