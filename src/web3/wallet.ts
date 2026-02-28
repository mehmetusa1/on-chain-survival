import { ethers } from "ethers";

// ========================================
//  MetaMask / Web3 Wallet Connection
// ========================================

export interface WalletState {
    connected: boolean;
    address: string;
    balance: number;
    chainName: string;
}

let walletState: WalletState = {
    connected: false,
    address: '',
    balance: 0,
    chainName: 'Monad Testnet',
};

// Define the custom ethereum property on Window
declare global {
    interface Window {
        ethereum?: any;
    }
}

export function truncateAddress(addr: string): string {
    if (!addr || addr.length <= 10) return addr || '';
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export async function connectWallet(): Promise<WalletState> {
    if (!window.ethereum) {
        alert("Please install MetaMask to use this application.");
        return walletState;
    }

    try {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const accounts = await provider.send("eth_requestAccounts", []);

        if (accounts.length === 0) {
            throw new Error("No accounts found.");
        }

        const address = accounts[0];

        // Sadece 1. cüzdan (oyuncu) bağlanabilir
        const playerLower = PLAYER_WALLET.toLowerCase();
        if (address.toLowerCase() !== playerLower) {
            alert(`Sadece oyuncu cüzdanı bağlanabilir.\nBeklenen: ${PLAYER_WALLET}\nBağlanan: ${address}`);
            return walletState;
        }

        // Ensure we are on Monad Testnet (Chain ID 10143 / 0x279f)
        const network = await provider.getNetwork();
        const monadChainId = 10143n;
        const monadChainIdHex = "0x279f";

        if (network.chainId !== monadChainId) {
            try {
                // Try switching to Monad Testnet
                await window.ethereum.request({
                    method: 'wallet_switchEthereumChain',
                    params: [{ chainId: monadChainIdHex }],
                });
            } catch (switchError: any) {
                // If network is not added (error code 4902), add it
                if (switchError.code === 4902) {
                    try {
                        await window.ethereum.request({
                            method: 'wallet_addEthereumChain',
                            params: [
                                {
                                    chainId: monadChainIdHex,
                                    chainName: 'Monad Testnet',
                                    nativeCurrency: {
                                        name: 'MON',
                                        symbol: 'MON',
                                        decimals: 18,
                                    },
                                    rpcUrls: ['https://testnet-rpc.monad.xyz/'],
                                    blockExplorerUrls: ['https://testnet.monadexplorer.com/'],
                                },
                            ],
                        });
                    } catch (addError) {
                        console.error("Failed to add Monad Testnet:", addError);
                        alert("Please manually add Monad Testnet to your wallet.");
                        return walletState;
                    }
                } else {
                    console.error("Failed to switch network:", switchError);
                    alert("Please switch your wallet to Monad Testnet.");
                    return walletState;
                }
            }
        }

        // Fetch user's MON balance
        const balanceWei = await provider.getBalance(address);
        const balanceEth = ethers.formatEther(balanceWei);
        // Format to 4 decimal places
        const balanceFormatted = Math.floor(parseFloat(balanceEth) * 10000) / 10000;

        walletState = {
            connected: true,
            address: address,
            balance: balanceFormatted,
            chainName: 'Monad Testnet',
        };

        localStorage.setItem('monad_wallet_connected', 'true');
        return walletState;
    } catch (err) {
        console.error("Connection error:", err);
        return walletState;
    }
}

export function getWallet(): WalletState {
    return walletState;
}

export async function checkConnectionOnLoad(): Promise<WalletState> {
    const wasConnected = localStorage.getItem('monad_wallet_connected');
    if (wasConnected === 'true' && window.ethereum) {
        // Try silently connecting to retrieve the active account
        try {
            const provider = new ethers.BrowserProvider(window.ethereum);
            const accounts = await provider.send("eth_accounts", []);

            if (accounts.length > 0) {
                // Accounts exist, fetch latest state
                return connectWallet();
            } else {
                // Session expired or disconnected from wallet extension
                disconnectWallet();
            }
        } catch {
            disconnectWallet();
        }
    }
    return walletState;
}

export function disconnectWallet(): void {
    walletState = { connected: false, address: '', balance: 0, chainName: 'Monad Testnet' };
    localStorage.removeItem('monad_wallet_connected');
    localStorage.removeItem('monad_tamagotchi_pet');
}

// ========================================
//  Smart Contract Interactions
//  Tüm işlemler sadece bu iki cüzdan arasında
// ========================================

/** 1. Cüzdan (Oyuncu) - Sadece bu cüzdan bağlanabilir */
export const PLAYER_WALLET = "0x6650F3F0F0Ea49e8E1a62FD280114A2C9dFe74ED";

/** 2. Cüzdan (Kasa) - Besleme/kaybetme buraya, kazanma buradan */
export const TREASURY_WALLET = "0x96Cdfb4346A2Ceb444e6c3bBB14f9d65df2E7C6b";

/** Deploy sonrası contracts/DEPLOY.md'ye göre bu adresi güncelleyin */
export const TWO_WALLET_CONTRACT_ADDRESS: string = "0x08960E23C14349963cAa7A88CbDBd0C4bCe11885";

export const SENTIENT_TAMAGOTCHI_ABI = [
    "function mintPet() external",
    "function work(uint256 tokenId, bool isSuccess, uint256 amount) external payable",
    "function feed(uint256 tokenId) external payable",
    "function getPetStatus(uint256 tokenId) external view returns (string mood, tuple(uint256 hunger, uint256 energy, uint256 xp, uint256 level, uint256 lastUpdate, bool isActive) currentStats)",
    "function tokenOfOwnerByIndex(address owner, uint256 index) external view returns (uint256)",
    "function balanceOf(address owner) external view returns (uint256)",
    "function withdraw(uint256 amount) external",

    // Custom errors (decode için)
    "error OnlyPlayer()",
    "error OnlyTreasury()",
    "error NotOwner()",
    "error InvalidAmount()",
    "error InsufficientFunds()"
];

export function isContractDeployed(): boolean {
    const addr = TWO_WALLET_CONTRACT_ADDRESS;
    return addr !== "0x0000000000000000000000000000000000000000" && addr.length === 42;
}

function formatRevertError(err: any): string | null {
    try {
        const iface = new ethers.Interface(SENTIENT_TAMAGOTCHI_ABI);
        const data =
            err?.data ||
            err?.error?.data ||
            err?.info?.error?.data ||
            err?.receipt?.revertReason ||
            err?.revert?.data;

        if (typeof data === 'string' && data.startsWith('0x') && data.length >= 10) {
            const decoded = iface.parseError(data);
            switch (decoded?.name) {
                case 'InsufficientFunds':
                    return "Kontratta ödül bakiyesi yok. 2. cüzdandan kontrata fon gönderin (fund).";
                case 'InvalidAmount':
                    return "Geçersiz tutar. Bu işlem için gönderilen MON miktarı yanlış.";
                case 'NotOwner':
                    return "Bu pet bu cüzdana ait değil (NotOwner).";
                case 'OnlyPlayer':
                    return "Sadece 1. cüzdan (oyuncu) bu işlemi yapabilir.";
                case 'OnlyTreasury':
                    return "Sadece 2. cüzdan (kasa) bu işlemi yapabilir.";
            }
            return `İşlem reddedildi: ${decoded?.name || 'CustomError'}`;
        }
    } catch {
        // ignore decode failures
    }

    const msg = err?.shortMessage || err?.reason || err?.message;
    if (typeof msg === 'string' && msg.length) return msg;
    return null;
}

export async function getContract(): Promise<ethers.Contract | null> {
    if (!window.ethereum) return null;
    if (!isContractDeployed()) return null;
    try {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const signer = await provider.getSigner();
        return new ethers.Contract(TWO_WALLET_CONTRACT_ADDRESS, SENTIENT_TAMAGOTCHI_ABI, signer);
    } catch (err) {
        console.error("Failed to get contract:", err);
        return null;
    }
}

export async function mintOnChainPet(): Promise<{ success: boolean; hash?: string; error?: string }> {
    try {
        if (!isContractDeployed()) throw new Error("Kontrat henüz deploy edilmemiş. contracts/DEPLOY.md'ye bakın.");
        const contract = await getContract();
        if (!contract) throw new Error("Contract not initialized");

        const tx = await contract.mintPet();
        return { success: true, hash: tx.hash };
    } catch (error: any) {
        console.error("Minting failed:", error);
        return { success: false, error: formatRevertError(error) || "Minting transaction failed" };
    }
}

export async function feedOnChainPet(petIdHex: string): Promise<{ success: boolean; hash?: string; error?: string; newBalance?: number }> {
    try {
        if (!isContractDeployed()) throw new Error("Kontrat henüz deploy edilmemiş. contracts/DEPLOY.md'ye bakın.");
        const contract = await getContract();
        if (!contract) throw new Error("Contract not initialized");

        // The smart contract requires exactly 0.01 MON to feed the pet
        const options = { value: ethers.parseEther("0.01") };
        const tx = await contract.feed(petIdHex, options);
        await tx.wait(1); // Wait for confirmation

        // Return success and trigger a balance update
        const updatedWallet = await connectWallet(); // Silently refresh balance
        return { success: true, hash: tx.hash, newBalance: updatedWallet.balance };
    } catch (error: any) {
        console.error("Feeding failed:", error);
        return { success: false, error: formatRevertError(error) || "Feeding transaction failed" };
    }
}

export async function getUserPetId(): Promise<string | null> {
    try {
        const contract = await getContract();
        if (!contract || !walletState.connected) return null;

        const balance = await contract.balanceOf(walletState.address);
        if (balance > 0n) {
            const tokenId = await contract.tokenOfOwnerByIndex(walletState.address, 0);
            return tokenId.toString();
        }
        return null;
    } catch (err) {
        console.error("Failed to fetch user pet ID:", err);
        return null;
    }
}

export async function workOnChainPet(petIdHex: string, isSuccess: boolean, amountBase: number): Promise<{ success: boolean; hash?: string; error?: string; newBalance?: number }> {
    try {
        if (!isContractDeployed()) throw new Error("Kontrat henüz deploy edilmemiş. contracts/DEPLOY.md'ye bakın.");
        const contract = await getContract();
        if (!contract) throw new Error("Contract not initialized");

        const amountWei = ethers.parseEther(amountBase.toString());

        let tx;
        if (isSuccess) {
            // Player Won: No value attached, contract pays us out of liquidity
            tx = await contract.work(petIdHex, true, amountWei);
        } else {
            // Player Lost: Must attach the exact penalty amount to send to the contract
            const options = { value: amountWei };
            tx = await contract.work(petIdHex, false, amountWei, options);
        }

        await tx.wait(1); // Wait for 1 confirmation

        const updatedWallet = await connectWallet(); // refresh balance silently
        return { success: true, hash: tx.hash, newBalance: updatedWallet.balance };
    } catch (error: any) {
        console.error("Working failed:", error);
        return { success: false, error: formatRevertError(error) || "Working transaction failed" };
    }
}
