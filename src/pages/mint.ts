// ========================================
//  Mint Page
// ========================================

import type { PetType } from '../game/pet';
import { createPet, savePet, getPetEmoji } from '../game/pet';
import { mintOnChainPet } from '../web3/wallet';

const PET_TYPES: { type: PetType; name: string; desc: string }[] = [
  { type: 'robot', name: 'Robot', desc: 'Verimli. Hesaplı. Mantıklı.' },
  { type: 'alien', name: 'Uzaylı', desc: 'Yaratıcı. Garip. Sezgisel.' },
  { type: 'dragon', name: 'Ejderha', desc: 'Agresif. Güçlü. Risk sever.' },
];

let selectedType: PetType | null = null;

export function renderMint(onMinted: () => void): string {
  selectedType = null;

  setTimeout(() => {
    // Card selection
    document.querySelectorAll('.pet-select-card').forEach(card => {
      card.addEventListener('click', () => {
        selectedType = card.getAttribute('data-type') as PetType;
        document.querySelectorAll('.pet-select-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        const mintBtn = document.getElementById('btn-mint') as HTMLButtonElement;
        if (mintBtn) mintBtn.disabled = false;
      });
    });

    // Mint button
    const mintBtn = document.getElementById('btn-mint');
    if (mintBtn) {
      mintBtn.addEventListener('click', async () => {
        if (!selectedType) return;

        const nameInput = document.getElementById('pet-name-input') as HTMLInputElement;
        const customName = nameInput?.value.trim() || undefined;

        // Show minting overlay
        const overlay = document.createElement('div');
        overlay.className = 'minting-overlay';
        overlay.innerHTML = `
          <div class="minting-spinner"></div>
          <div class="minting-text">NFT Mint Ediliyor...</div>
          <div class="minting-subtext">Cüzdandan onay bekleniyor.</div>
        `;
        document.body.appendChild(overlay);

        // Execute actual minting transaction
        const result = await mintOnChainPet();

        if (!result.success) {
          overlay.innerHTML = `
            <div class="mint-success">
              <span class="success-icon" style="color: #ef4444;">❌</span>
              <h2 class="text-gradient">Mint Başarısız</h2>
              <p style="color: var(--text-secondary); margin-bottom: var(--space-md);">
                ${result.error || 'İşlem reddedildi veya hata oluştu.'}
              </p>
              <button class="btn btn-primary" onclick="this.parentElement.parentElement.remove()">Kapat</button>
            </div>
          `;
          return;
        }

        const txHash = result.hash || "0x000...000";

        overlay.innerHTML = `
          <div class="minting-spinner"></div>
          <div class="minting-text">İşlem Onaylanıyor...</div>
          <div class="minting-subtext">Ağ üzerinde onay bekleniyor...</div>
          <div class="minting-tx"><a href="https://testnet.monadexplorer.com/tx/${txHash}" target="_blank" style="color: var(--monad-accent);">TX: ${txHash.slice(0, 10)}...${txHash.slice(-8)}</a></div>
        `;

        // Simulate wait for confirmation (In a real app, you would wait on the receipt)
        await new Promise(resolve => setTimeout(resolve, 3000));

        // Create local pet state
        const pet = createPet(selectedType, customName);
        savePet(pet);

        // Show success
        overlay.innerHTML = `
          <div class="mint-success">
            <span class="success-icon">${getPetEmoji(pet.type)}</span>
            <h2 class="text-gradient">${pet.name} Doğdu! 🎉</h2>
            <p style="color: var(--text-secondary); margin-bottom: var(--space-md);">
              NFT başarıyla Monad Testnet'te mintlendi.
            </p>
            <div class="badge badge-green">Mint Başarılı ✓</div>
          </div>
        `;

        await new Promise(resolve => setTimeout(resolve, 3000));
        overlay.remove();
        onMinted();
      });
    }
  }, 100);

  return `
    <div class="mint-page">
      <div class="mint-container">
        <h1 class="mint-title text-gradient">Pet'ini Seç & Mint Et</h1>
        <p class="mint-subtitle">Her pet farklı bir kişiliğe ve stratejiye sahiptir</p>

        <div class="pet-selection-grid">
          ${PET_TYPES.map(pt => `
            <div class="pet-select-card glass-card" data-type="${pt.type}">
              <span class="pet-emoji">${getPetEmoji(pt.type)}</span>
              <div class="pet-type-name">${pt.name}</div>
              <div class="pet-type-desc">${pt.desc}</div>
            </div>
          `).join('')}
        </div>

        <div class="name-input-group">
          <input 
            type="text" 
            id="pet-name-input"
            class="name-input" 
            placeholder="Pet'ine isim ver (opsiyonel)" 
            maxlength="20"
          />
        </div>

        <button id="btn-mint" class="btn btn-primary btn-mint" disabled>
          🔨 Mint Et (Free)
        </button>
      </div>
    </div>
  `;
}
