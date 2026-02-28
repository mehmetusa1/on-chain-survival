# TwoWalletTamagotchi Deploy

Tüm para akışı sadece bu iki cüzdan arasında:
- **1. Cüzdan (Oyuncu):** `0x6650F3F0F0Ea49e8E1a62FD280114A2C9dFe74ED`
- **2. Cüzdan (Kasa):** `0x96Cdfb4346A2Ceb444e6c3bBB14f9d65df2E7C6b`

## 1. Oyuncu cüzdanını fonla

https://faucet.monad.xyz adresinden `0x6650F3F0F0Ea49e8E1a62FD280114A2C9dFe74ED` adresine MON al.

## 2. Deploy (Node.js)

```bash
# 1. cüzdanın private key'i ile
set DEPLOYER_PRIVATE_KEY=0x...
npm run deploy
```

## 3. Frontend güncelle

`src/web3/wallet.ts` içinde:
```ts
export const TWO_WALLET_CONTRACT_ADDRESS = "0x..."; // deploy çıktısındaki adres
```

## 4. Kasa fonlaması

Oyuncu kazandığında ödeme yapılabilmesi için 2. cüzdan kontratı fonlamalı:

```bash
cast send <CONTRACT_ADDRESS> "fund()" --value 1ether --rpc-url https://testnet-rpc.monad.xyz --private-key $TREASURY_PRIVATE_KEY
```

(Foundry gerekir: `cast` komutu)
