#!/usr/bin/env node
/**
 * TwoWalletTamagotchi deploy script
 * .env dosyasına DEPLOYER_PRIVATE_KEY=0x... ekleyin, sonra: npm run deploy
 */
import 'dotenv/config';
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import solc from 'solc';
import { ethers } from 'ethers';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RPC = 'https://testnet-rpc.monad.xyz';

function updateFrontendContractAddress(contractAddress) {
  const walletTsPath = join(__dirname, '../src/web3/wallet.ts');
  const src = readFileSync(walletTsPath, 'utf8');

  const re = /export const TWO_WALLET_CONTRACT_ADDRESS(?::\s*string)?\s*=\s*"0x[a-fA-F0-9]{40}";/;
  if (!re.test(src)) {
    throw new Error(`wallet.ts içinde TWO_WALLET_CONTRACT_ADDRESS satırı bulunamadı: ${walletTsPath}`);
  }

  const next = src.replace(
    re,
    `export const TWO_WALLET_CONTRACT_ADDRESS: string = "${contractAddress}";`
  );

  writeFileSync(walletTsPath, next, 'utf8');
  console.log('✅ Frontend güncellendi: src/web3/wallet.ts');
}

async function compile() {
  const contractPath = join(__dirname, '../contracts/src/TwoWalletTamagotchi.sol');
  const source = readFileSync(contractPath, 'utf8');

  const input = {
    language: 'Solidity',
    sources: { 'TwoWalletTamagotchi.sol': { content: source } },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: 'cancun',
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode'] } },
    },
  };

  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  if (output.errors?.length) {
    const err = output.errors.find(e => e.severity === 'error') || output.errors[0];
    throw new Error(err?.formattedMessage || JSON.stringify(output.errors));
  }

  const contract = output.contracts['TwoWalletTamagotchi.sol'].TwoWalletTamagotchi;
  return { abi: contract.abi, bytecode: contract.evm.bytecode.object };
}

async function deploy() {
  const pk = process.env.DEPLOYER_PRIVATE_KEY;
  if (!pk) {
    console.error('HATA: DEPLOYER_PRIVATE_KEY gerekli.');
    console.error('1. Proje klasöründe .env dosyası oluşturun');
    console.error('2. İçine yazın: DEPLOYER_PRIVATE_KEY=0x... (1. cüzdanın private key\'i)');
    console.error('3. Tekrar çalıştırın: npm run deploy');
    process.exit(1);
  }

  console.log('Compiling...');
  const { abi, bytecode } = await compile();

  const provider = new ethers.JsonRpcProvider(RPC);
  const wallet = new ethers.Wallet(pk, provider);

  console.log('Deploying to Monad Testnet...');
  const factory = new ethers.ContractFactory(abi, bytecode, wallet);
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  const addr = await contract.getAddress();

  console.log('\n✅ TwoWalletTamagotchi deployed at:', addr);
  updateFrontendContractAddress(addr);
  console.log('\nKontrat adresi otomatik yazıldı.');
  console.log('\nKasa fonlamak için (2. cüzdan):');
  console.log(`cast send ${addr} "fund()" --value 1ether --rpc-url ${RPC} --private-key $TREASURY_KEY`);
}

deploy().catch((e) => {
  console.error(e);
  process.exit(1);
});
