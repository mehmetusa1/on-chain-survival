// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Script.sol";
import "../src/TwoWalletTamagotchi.sol";

contract DeployScript is Script {
    function run() external {
        vm.startBroadcast();
        TwoWalletTamagotchi c = new TwoWalletTamagotchi();
        console.log("TwoWalletTamagotchi deployed at:", address(c));
        vm.stopBroadcast();
    }
}
