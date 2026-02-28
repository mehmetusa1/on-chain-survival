#!/usr/bin/env node
/**
 * Kontratı fonla (ödül havuzu için)
 * Gereken: .env içine TREASURY_PRIVATE_KEY=0x...
 * Opsiyonel: FUND_AMOUNT=1.0 (MON)
 *
 * Kullanım: npm run fund
 */
import 'dotenv/config';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ethers } from 'ethers';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RPC = 'https://testnet-rpc.monad.xyz';

function readContractAddressFromWalletTs() {
  const walletTsPath = join(__dirname, '../src/web3/wallet.ts');
  const src = readFileSync(walletTsPath, 'utf8');
  const m = src.match(/export const TWO_WALLET_CONTRACT_ADDRESS(?::\s*string)?\s*=\s*"(0x[a-fA-F0-9]{40})";/);
  if (!m) throw new Error(`Kontrat adresi bulunamadı: ${walletTsPath}`);
  return m[1];
}

async function main() {
  const treasuryPk = process.env.TREASURY_PRIVATE_KEY;
  if (!treasuryPk) {
    console.error('HATA: TREASURY_PRIVATE_KEY gerekli (2. cüzdanın private key’i).');
    console.error('Proje klasöründe .env içine ekle: TREASURY_PRIVATE_KEY=0x...');
    process.exit(1);
  }

  const amount = process.env.FUND_AMOUNT || '1.0';
  const contractAddress = process.env.CONTRACT_ADDRESS || readContractAddressFromWalletTs();

  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(treasuryPk, provider);
  const abi = ["function fund() external payable"];
  const c = new ethers.Contract(contractAddress, abi, wallet);

  console.log('Funding contract:', contractAddress);
  console.log('Amount (MON):', amount);

  const tx = await c.fund({ value: ethers.parseEther(amount) });
  console.log('TX sent:', tx.hash);
  await tx.wait(1);

  const bal = await provider.getBalance(contractAddress);
  console.log('✅ Contract balance:', ethers.formatEther(bal), 'MON');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

