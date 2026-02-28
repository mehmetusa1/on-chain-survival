// ========================================
//  Monad Parallel TX Simulator
// ========================================

export interface SimulatedTx {
    hash: string;
    from: string;
    to: string;
    status: 'pending' | 'confirmed' | 'failed';
    blockNumber: number;
    parallelGroup: number;
    gasUsed: number;
    timestamp: number;
}

let blockNumber = 18_420_000 + Math.floor(Math.random() * 100000);
let txCount = 0;

export function getBlockNumber(): number {
    return blockNumber;
}

export function incrementBlock(): number {
    blockNumber++;
    return blockNumber;
}

export function generateTxHash(): string {
    return '0x' + Array.from({ length: 64 }, () =>
        Math.floor(Math.random() * 16).toString(16)
    ).join('');
}

export function simulateParallelTxs(count: number): SimulatedTx[] {
    const currentBlock = incrementBlock();
    const txs: SimulatedTx[] = [];

    for (let i = 0; i < count; i++) {
        txs.push({
            hash: generateTxHash(),
            from: '0x' + Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
            to: '0x' + Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
            status: Math.random() > 0.05 ? 'confirmed' : 'failed',
            blockNumber: currentBlock,
            parallelGroup: Math.floor(i / 3),
            gasUsed: Math.floor(21000 + Math.random() * 100000),
            timestamp: Date.now(),
        });
        txCount++;
    }

    return txs;
}

export function getTxCount(): number {
    return txCount;
}

export function formatBlockNumber(num: number): string {
    return num.toLocaleString();
}
