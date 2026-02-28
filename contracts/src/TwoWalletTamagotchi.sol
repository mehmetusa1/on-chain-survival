// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title TwoWalletTamagotchi
/// @notice Tüm para akışı sadece iki cüzdan arasında: Oyuncu (1) <-> Kasa (2)
/// @dev Besleme: 1→2 | Kazanma: 2→1 | Kaybetme: 1→2
contract TwoWalletTamagotchi {
    // Sabit adresler - sadece bu iki cüzdan arasında işlem
    address public constant PLAYER = 0x6650F3F0F0Ea49e8E1a62FD280114A2C9dFe74ED;
    address public constant TREASURY = 0x96Cdfb4346A2Ceb444e6c3bBB14f9d65df2E7C6b;

    uint256 public constant FEED_COST = 0.01 ether;

    uint256 private _nextTokenId = 1;
    mapping(uint256 => address) private _owners;
    mapping(address => uint256) private _balances;
    mapping(uint256 => uint256) private _ownedIndex;
    mapping(address => uint256[]) private _ownedTokens;

    struct PetStats {
        uint256 hunger;
        uint256 energy;
        uint256 xp;
        uint256 level;
        uint256 lastUpdate;
        bool isActive;
    }
    mapping(uint256 => PetStats) private _petStats;

    error OnlyPlayer();
    error OnlyTreasury();
    error NotOwner();
    error InvalidAmount();
    error InsufficientFunds();

    modifier onlyPlayer() {
        if (msg.sender != PLAYER) revert OnlyPlayer();
        _;
    }

    modifier onlyTreasury() {
        if (msg.sender != TREASURY) revert OnlyTreasury();
        _;
    }

    /// @notice Kasa, kontratı ödül havuzu için fonlar
    function fund() external payable onlyTreasury {}

    /// @notice Pet mint et (sadece oyuncu)
    function mintPet() external onlyPlayer {
        uint256 tokenId = _nextTokenId++;
        _mint(PLAYER, tokenId);
        _petStats[tokenId] = PetStats({
            hunger: 90,
            energy: 100,
            xp: 0,
            level: 1,
            lastUpdate: block.timestamp,
            isActive: true
        });
    }

    /// @notice Pet besle - 0.01 MON kontratta kalır (likidite havuzu)
    function feed(uint256 tokenId) external payable onlyPlayer {
        if (_owners[tokenId] != PLAYER) revert NotOwner();
        if (msg.value != FEED_COST) revert InvalidAmount();

        // Para kontrat bakiyesinde kalır (no transfer to treasury)

        PetStats storage stats = _petStats[tokenId];
        stats.hunger = stats.hunger >= 80 ? 100 : stats.hunger + 20;
        stats.lastUpdate = block.timestamp;
    }

    /// @notice İş sonucu - kazanma: kontrat öder, kaybetme: oyuncu kontrata öder
    /// @param  tokenId Pet ID
    /// @param  isSuccess true = kazandı (kontrat→oyuncu), false = kaybetti (oyuncu→kontrat)
    /// @param  amount MON miktarı (wei)
    function work(uint256 tokenId, bool isSuccess, uint256 amount) external payable onlyPlayer {
        if (_owners[tokenId] != PLAYER) revert NotOwner();

        if (isSuccess) {
            // Kazanma: Kontrat → Oyuncu
            if (address(this).balance < amount) revert InsufficientFunds();
            (bool ok,) = PLAYER.call{value: amount}("");
            require(ok, "Payout failed");
        } else {
            // Kaybetme: Oyuncu (1) → Kontrat (Para burada kalır)
            if (msg.value != amount) revert InvalidAmount();
        }

        PetStats storage stats = _petStats[tokenId];
        stats.xp += 50;
        stats.lastUpdate = block.timestamp;
    }

    /// @notice Kasa excess MON miktarını çekebilir
    function withdraw(uint256 amount) external onlyTreasury {
        if (address(this).balance < amount) revert InsufficientFunds();
        (bool ok,) = TREASURY.call{value: amount}("");
        require(ok, "Withdraw failed");
    }

    /// @notice Pet durumu (frontend uyumluluğu)
    function getPetStatus(uint256 tokenId) external view returns (string memory mood, PetStats memory currentStats) {
        currentStats = _petStats[tokenId];
        mood = currentStats.hunger > 50 ? "happy" : "hungry";
    }

    function balanceOf(address owner) external view returns (uint256) {
        return _balances[owner];
    }

    function tokenOfOwnerByIndex(address owner, uint256 index) external view returns (uint256) {
        return _ownedTokens[owner][index];
    }

    function _mint(address to, uint256 tokenId) private {
        _owners[tokenId] = to;
        _balances[to]++;
        uint256 index = _ownedTokens[to].length;
        _ownedIndex[tokenId] = index;
        _ownedTokens[to].push(tokenId);
    }
}
