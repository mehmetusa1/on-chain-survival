// ========================================
//  Pet State Machine — Core Game Logic
// ========================================

export type PetType = 'robot' | 'alien' | 'dragon';
export type PetState = 'idle' | 'working' | 'happy' | 'sad' | 'sleeping' | 'dead';

export interface PetStats {
    energy: number;      // 0-100
    happiness: number;   // 0-100
    hunger: number;      // 0-100 (100 = full, 0 = starving)
    wealth: number;      // MON balance
    level: number;       // 1+
    xp: number;          // current XP
    xpToNext: number;    // XP needed for next level
}

export interface PetData {
    id: string;
    name: string;
    type: PetType;
    stats: PetStats;
    state: PetState;
    createdAt: number;
    totalEarned: number;
    totalLost: number;
    jobsCompleted: number;
    lastUpdate: number;
}

const PET_EMOJIS: Record<PetType, string> = {
    robot: '🤖',
    alien: '👾',
    dragon: '🐉',
};

const PET_NAMES: Record<PetType, string[]> = {
    robot: ['MON-X7', 'ByteBot', 'NeonCore', 'QuantumUnit', 'SynthDroid'],
    alien: ['Zyx\'lor', 'NebulaThing', 'CosmicBlob', 'StarJelly', 'VoidMuncher'],
    dragon: ['FlameChain', 'CryptoDrake', 'PixelFyre', 'HashBreath', 'BlockBurner'],
};

export function getPetEmoji(type: PetType): string {
    return PET_EMOJIS[type];
}

export function getRandomName(type: PetType): string {
    const names = PET_NAMES[type];
    return names[Math.floor(Math.random() * names.length)];
}

export function createPet(type: PetType, name?: string): PetData {
    return {
        id: generateId(),
        name: name || getRandomName(type),
        type,
        stats: {
            energy: 100,
            happiness: 80,
            hunger: 90,
            wealth: 10.0,
            level: 1,
            xp: 0,
            xpToNext: 100,
        },
        state: 'idle',
        createdAt: Date.now(),
        totalEarned: 0,
        totalLost: 0,
        jobsCompleted: 0,
        lastUpdate: Date.now(),
    };
}

function generateId(): string {
    return '0x' + Array.from({ length: 8 }, () =>
        Math.floor(Math.random() * 16).toString(16)
    ).join('');
}

// Stat decay rates (per second)
const DECAY_RATES = {
    energy: 0.15,
    happiness: 0.08,
    hunger: 0.12,
};

export function updatePetStats(pet: PetData): PetData {
    const now = Date.now();
    const deltaSeconds = (now - pet.lastUpdate) / 1000;

    if (deltaSeconds < 1) return pet;

    const newStats = { ...pet.stats };

    // Decay stats over time
    newStats.energy = Math.max(0, newStats.energy - DECAY_RATES.energy * deltaSeconds);
    newStats.happiness = Math.max(0, newStats.happiness - DECAY_RATES.happiness * deltaSeconds);
    newStats.hunger = Math.max(0, newStats.hunger - DECAY_RATES.hunger * deltaSeconds);

    // Determine state based on stats
    let newState: PetState = pet.state;

    if (newStats.energy <= 0 && newStats.hunger <= 0) {
        newState = 'dead';
    } else if (newStats.energy <= 10) {
        newState = 'sleeping';
    } else if (newStats.happiness <= 20 || newStats.hunger <= 15) {
        newState = 'sad';
    } else if (pet.state !== 'working') {
        newState = 'idle';
    }

    return {
        ...pet,
        stats: newStats,
        state: newState,
        lastUpdate: now,
    };
}

export function feedPet(pet: PetData, amount: number = 20): PetData {
    return {
        ...pet,
        stats: {
            ...pet.stats,
            hunger: Math.min(100, pet.stats.hunger + amount),
            happiness: Math.min(100, pet.stats.happiness + 5),
        },
        state: 'happy',
    };
}

export function restPet(pet: PetData): PetData {
    return {
        ...pet,
        stats: {
            ...pet.stats,
            energy: Math.min(100, pet.stats.energy + 30),
        },
        state: 'sleeping',
    };
}

export function addXP(pet: PetData, xp: number): { pet: PetData; leveledUp: boolean } {
    const newXP = pet.stats.xp + xp;
    let leveledUp = false;

    if (newXP >= pet.stats.xpToNext) {
        leveledUp = true;
        return {
            pet: {
                ...pet,
                stats: {
                    ...pet.stats,
                    level: pet.stats.level + 1,
                    xp: newXP - pet.stats.xpToNext,
                    xpToNext: Math.floor(pet.stats.xpToNext * 1.5),
                    happiness: Math.min(100, pet.stats.happiness + 20),
                    energy: Math.min(100, pet.stats.energy + 10),
                },
                state: 'happy',
            },
            leveledUp,
        };
    }

    return {
        pet: {
            ...pet,
            stats: { ...pet.stats, xp: newXP },
        },
        leveledUp,
    };
}

export function applyJobResult(pet: PetData, earned: number, xp: number): { pet: PetData; leveledUp: boolean } {
    const updatedPet: PetData = {
        ...pet,
        stats: {
            ...pet.stats,
            wealth: Math.max(0, pet.stats.wealth + earned),
            energy: Math.max(0, pet.stats.energy - 15),
            hunger: Math.max(0, pet.stats.hunger - 10),
        },
        totalEarned: earned > 0 ? pet.totalEarned + earned : pet.totalEarned,
        totalLost: earned < 0 ? pet.totalLost + Math.abs(earned) : pet.totalLost,
        jobsCompleted: pet.jobsCompleted + 1,
        state: earned >= 0 ? 'happy' : 'sad',
    };

    return addXP(updatedPet, xp);
}

// LocalStorage persistence
const STORAGE_KEY = 'monad_tamagotchi_pet';

export function savePet(pet: PetData): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pet));
}

export function loadPet(): PetData | null {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return null;
    try {
        return JSON.parse(data) as PetData;
    } catch {
        return null;
    }
}

export function deletePet(): void {
    localStorage.removeItem(STORAGE_KEY);
}
