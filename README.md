<div align="center">
    <img alt="LayerZero" src="resources/LayerZeroLogo.png"/>
</div>

---

# Wrapped Asset Bridge

Wrapped asset bridge allows bridging `ERC20` tokens and native gas tokens (e.g. `ETH`) from existing EVM chains (e.g. Ethereum, Avalanche, BSC, etc.) to subnets or brand new EVM chains where those assets do not exist natively. It supports mapping the same wrapped token to multiple tokens on other chains. E.g. moving native USDC from Ethereum or Avalanche to NewChainX will result in the same wrapped asset on NewChainX. 


<br>


[badge-warning]: https://github.com/Mqxx/GitHub-Markdown/blob/main/blockquotes/badge/dark-theme/warning.svg 'Warning'

> ![badge-warning][badge-warning]<br>
> The bridge is not intended for bridging between existing L1 EVM chains (e.g. between Ethereum and Avalanche)

<br>

## Getting Started

### Setup

- Clone the repository
- run `yarn`

### Test

`yarn test`

Run the full suite of unit tests.

### Coverage

`yarn coverage`

Get the coverage report.

<br>

## Configuration

This repo uses the [LayerZero Metadata API](https://metadata.layerzero-api.com/v1/metadata/deployments) for chain configuration instead of hardcoded values. This ensures you always have access to the latest endpoint addresses and chain IDs.

### Adding New Chains

To add support for a new chain:

1. **Check if the chain has EPv1 support:**
   ```bash
   yarn list-chains --search <chain-name>
   ```

2. **Generate configs for the new chain:**
   ```bash
   yarn generate-configs --chains <chain-key>
   ```
   
   This will update:
   - `constants/chainIds.json` - LayerZero EPv1 chain IDs
   - `constants/layerzeroEndpoints.json` - EPv1 endpoint addresses
   - `constants/blockExplorerApi.json` - Block explorer URLs
   - `constants/nativeChainIds.json` - Native chain IDs (for Hardhat)

3. **Add project-specific config:**
   
   Manually update these files for your token addresses:
   - `constants/tokens.json` - Token addresses per chain
   - `constants/weths.json` - WETH addresses per chain
   - `constants/remoteChainIds.json` - Your bridge routing config

4. **Add RPC URL (optional):**
   
   Set in `.env` file:
   ```
   RPC_<CHAIN_NAME>=https://your-rpc-url
   ```
   
   Or the hardhat config will use public RPCs if available.

### Available Scripts

| Script | Description |
|--------|-------------|
| `yarn generate-configs` | Regenerate all configs from metadata API |
| `yarn generate-configs --chains chain1,chain2` | Generate configs for specific chains |
| `yarn generate-configs --force` | Force regenerate all configs |
| `yarn list-chains` | List all available EPv1 chains |
| `yarn list-chains --mainnet` | List only mainnet chains |
| `yarn list-chains --testnet` | List only testnet chains |
| `yarn list-chains --search <term>` | Search for chains by name |
| `yarn clear-cache` | Clear the metadata cache |

### Environment Variables

```bash
# Mnemonic for deployments
MNEMONIC="your mnemonic here"

# Optional: Custom RPC URLs (overrides defaults)
RPC_ETHEREUM=https://your-ethereum-rpc
RPC_BSC=https://your-bsc-rpc
RPC_ETHERLINK_TESTNET=https://your-etherlink-rpc

# Block explorer API keys (for verification)
SCAN_API_KEY_ethereum=your-etherscan-key
SCAN_API_KEY_bsc=your-bscscan-key

# Optional: Force metadata API usage (bypasses static files)
USE_METADATA_API=true
```

<br>

## Deployment and configuration

1. Deploy `OriginalTokenBridge.sol` on existing EVM chains.
2. Deploy `WrappedTokenBridge.sol` on the new EVM chain.
3. Call `setTrustedRemoteAddress` in `WrappedTokenBridge` contract and in each `OriginalTokenBridge` contract.
4. For each token you want to bridge (e.g., `USDC`, `WETH`, etc), deploy `WrappedERC20` contract on the new EVM chain. Make sure to set `decimals` in the `WrappedERC20` to the number of decimals used in the original token you want to bridge (e.g., `6` decimals for `USDC`, `18` decimals for `WETH`). If you want to add an additional functionality to the wrapped token, inherit it from `WrappedERC20` and add a custom logic to the derived contract.
5. For each token you want to bridge, call `registerToken(address token, uint8 sharedDecimals)` function in `OriginalTokenBridge` and `registerToken(address localToken, uint16 remoteChainId, address remoteToken)` function in `WrappedTokenBridge`. Each wrapped token can be mapped to multiple original tokens on different chains (e.g. `USDC` on the new chain is mapped to `USDC` on Ethereum and `USDC` on Avalanche).

### Deployment Commands

```bash
# Deploy bridges
npx hardhat deployBridges --original-networks "ethereum,bsc,polygon" --wrapped-network "your-new-chain"

# Set trusted remotes
npx hardhat setTrustedRemote --original-networks "ethereum,bsc,polygon" --wrapped-network "your-new-chain"

# Register tokens
npx hardhat registerTokens --original-networks "ethereum,bsc,polygon" --wrapped-network "your-new-chain" --tokens "WETH,USDC"
```

<br>

## Bridging from a native asset EVM chain to a new EVM chain

1. Call `estimateBridgeFee(bool useZro, bytes calldata adapterParams)` in `OriginalTokenBridge` contract.
2. Call `bridge(address token, uint amountLD, address to, LzLib.CallParams calldata callParams, bytes memory adapterParams)` in `OriginalTokenBridge` contract to bridge `ERC20` tokens passing `nativeFee` obtained earlier as a value. This will lock `ERC20` tokens in `OriginalTokenBridge` contract and send a LayerZero message to the `WrappedTokenBridge` on another chain to mint wrapped tokens. To bridge `ETH` use `bridgeNative(uint amountLD, address to, LzLib.CallParams calldata callParams, bytes memory adapterParams)` function and pass a sum of `nativeFee` and amount as a value.

</br>

## Bridging from a new EVM chain to a native asset EVM
1. Call `estimateBridgeFee(uint16 remoteChainId, bool useZro, bytes calldata adapterParams)` in `WrappedTokenBridge`.
2. Call `bridge(address localToken, uint16 remoteChainId, uint amount, address to, bool unwrapWeth, LzLib.CallParams calldata callParams, bytes memory adapterParams)` supplying `nativeFee` obtained earlier as a value. This will burn wrapped tokens and send a LayerZero message to `OriginalTokenBridge` contract on another chain to unlock original tokens.

<br>

## Metadata API

This repo uses the LayerZero metadata API to fetch chain configuration dynamically:

```
https://metadata.layerzero-api.com/v1/metadata/deployments
```

The API provides:
- EPv1 and EPv2 endpoint addresses
- LayerZero chain IDs (eids)
- Native chain IDs
- Block explorer URLs
- DVN information

### How it works

1. **Static configs (default):** The repo uses JSON files in `constants/` for configuration
2. **Metadata fetch:** Run `yarn generate-configs` to update static files from the API
3. **Fallback:** If a chain isn't in static files, the config loader fetches from the API
4. **Caching:** API responses are cached for 1 hour to reduce requests

### For new chains not in metadata

If you need to deploy to a chain that isn't yet in the metadata API:

1. Contact LayerZero to get the chain added
2. Or manually add the config to the JSON files:

```json
// constants/chainIds.json
{
  "your-chain": 12345
}

// constants/layerzeroEndpoints.json
{
  "your-chain": "0x..."
}

// constants/nativeChainIds.json  
{
  "your-chain": 98765
}
```
