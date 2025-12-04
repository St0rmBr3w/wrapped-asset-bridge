require("dotenv").config();

require('hardhat-contract-sizer');
require("@nomiclabs/hardhat-waffle");
require("solidity-coverage");
require('hardhat-gas-reporter');
require('hardhat-deploy');
require('hardhat-deploy-ethers');
require('@openzeppelin/hardhat-upgrades');
require('./tasks');

// This is a sample Hardhat task. To learn how to create your own go to
// https://hardhat.org/guides/create-task.html
task("accounts", "Prints the list of accounts", async (taskArgs, hre) => {
  const accounts = await hre.ethers.getSigners();

  for (const account of accounts) {
    console.log(account.address);
  }
});

function getMnemonic(networkName) {
  if (networkName) {
    const mnemonic = process.env['MNEMONIC_' + networkName.toUpperCase()]
    if (mnemonic && mnemonic !== '') {
      return mnemonic
    }
  }

  const mnemonic = process.env.MNEMONIC
  if (!mnemonic || mnemonic === '') {
    return 'test test test test test test test test test test test junk'
  }

  return mnemonic
}

function accounts(chainKey) {
  return { mnemonic: getMnemonic(chainKey) }
}

/**
 * Gets the RPC URL for a network from environment variables
 * Falls back to public endpoints for known networks
 */
function getRpcUrl(networkName) {
  // Check for custom RPC URL in env
  const envKey = `RPC_${networkName.toUpperCase().replace(/-/g, '_')}`
  if (process.env[envKey]) {
    return process.env[envKey]
  }

  // Fallback to known public endpoints
  const publicRpcs = {
    // Mainnets
    'ethereum': 'https://eth.llamarpc.com',
    'bsc': 'https://bsc-dataseed1.binance.org',
    'avalanche': 'https://api.avax.network/ext/bc/C/rpc',
    'polygon': 'https://polygon-rpc.com',
    'arbitrum': 'https://arb1.arbitrum.io/rpc',
    'optimism': 'https://mainnet.optimism.io',
    'fantom': 'https://rpcapi.fantom.network',
    'coredao': 'https://rpc.coredao.org',
    'base': 'https://mainnet.base.org',
    'linea': 'https://rpc.linea.build',
    'mantle': 'https://rpc.mantle.xyz',
    'scroll': 'https://rpc.scroll.io',
    'zksync': 'https://mainnet.era.zksync.io',
    'xlayer': 'https://rpc.xlayer.tech',
    
    // Testnets
    'goerli': 'https://rpc.ankr.com/eth_goerli',
    'sepolia': 'https://rpc.sepolia.org',
    'bsc-testnet': 'https://data-seed-prebsc-1-s1.binance.org:8545',
    'fuji': 'https://api.avax-test.network/ext/bc/C/rpc',
    'mumbai': 'https://rpc-mumbai.maticvigil.com/',
    'arbitrum-goerli': 'https://goerli-rollup.arbitrum.io/rpc/',
    'arbitrum-sepolia': 'https://sepolia-rollup.arbitrum.io/rpc',
    'optimism-goerli': 'https://goerli.optimism.io/',
    'optimism-sepolia': 'https://sepolia.optimism.io',
    'fantom-testnet': 'https://rpc.testnet.fantom.network/',
    'coredao-testnet': 'https://rpc.test.btcs.network/',
    'base-sepolia': 'https://sepolia.base.org',
    'linea-goerli': 'https://rpc.goerli.linea.build',
    'mantle-testnet': 'https://rpc.testnet.mantle.xyz',
    'scroll-sepolia': 'https://sepolia-rpc.scroll.io',
    
    // Etherlink
    'etherlink': 'https://node.mainnet.etherlink.com',
    'etherlink-testnet': 'https://node.ghostnet.etherlink.com',
    'etherlinkshadownet-testnet': 'https://node.shadownet.etherlink.com',
  }

  return publicRpcs[networkName] || null
}

/**
 * Loads native chain IDs from the generated config file
 */
function loadNativeChainIds() {
  const fs = require('fs')
  const path = require('path')
  const configPath = path.resolve(__dirname, 'constants/nativeChainIds.json')
  
  if (fs.existsSync(configPath)) {
    return JSON.parse(fs.readFileSync(configPath, 'utf8'))
  }
  
  // Fallback to hardcoded values for common networks
  return {
    // Mainnets
    'ethereum': 1,
    'bsc': 56,
    'avalanche': 43114,
    'polygon': 137,
    'arbitrum': 42161,
    'optimism': 10,
    'fantom': 250,
    'coredao': 1116,
    'base': 8453,
    'linea': 59144,
    'mantle': 5000,
    'scroll': 534352,
    'zksync': 324,
    'xlayer': 196,
    
    // Testnets
    'goerli': 5,
    'sepolia': 11155111,
    'bsc-testnet': 97,
    'fuji': 43113,
    'mumbai': 80001,
    'arbitrum-goerli': 421613,
    'arbitrum-sepolia': 421614,
    'optimism-goerli': 420,
    'optimism-sepolia': 11155420,
    'fantom-testnet': 4002,
    'coredao-testnet': 1115,
    'base-sepolia': 84532,
    'linea-goerli': 59140,
    'mantle-testnet': 5001,
    'scroll-sepolia': 534351,
    
    // Etherlink
    'etherlink': 42793,
    'etherlink-testnet': 128123,
    'etherlinkshadownet-testnet': 127823,
  }
}

/**
 * Creates a network config dynamically
 */
function createNetworkConfig(networkName) {
  const rpcUrl = getRpcUrl(networkName)
  const nativeChainIds = loadNativeChainIds()
  const chainId = nativeChainIds[networkName]
  
  if (!rpcUrl || !chainId) {
    return null
  }
  
  return {
    url: rpcUrl,
    chainId: chainId,
    accounts: accounts(networkName),
  }
}

/**
 * Builds the networks configuration
 * Includes both hardcoded networks and dynamically loaded ones
 */
function buildNetworksConfig() {
  const networks = {}
  const nativeChainIds = loadNativeChainIds()
  
  // Add all networks from nativeChainIds
  for (const networkName of Object.keys(nativeChainIds)) {
    const config = createNetworkConfig(networkName)
    if (config) {
      networks[networkName] = config
    }
  }
  
  return networks
}

// You need to export an object to set up your config
// Go to https://hardhat.org/config/ to learn more

/**
 * @type import('hardhat/config').HardhatUserConfig
 */
module.exports = {

  solidity: {
    compilers: [
      {
        version: "0.8.17",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200
          }
        }
      }    
    ]
  },
  contractSizer: {
    alphaSort: false,
    runOnCompile: true,
    disambiguatePaths: false,
  },

  namedAccounts: {
    deployer: {
      default: 0,    // wallet address 0, of the mnemonic in .env
    }
  },

  networks: buildNetworksConfig()
};
