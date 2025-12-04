/**
 * Config loader that supports both static JSON files and dynamic metadata fetching
 *
 * This module provides a unified interface for loading chain configuration.
 * It first tries to load from static JSON files, then falls back to metadata API.
 *
 * Environment variables:
 *   USE_METADATA_API=true  - Force use of metadata API instead of static files
 */

const fs = require("fs")
const path = require("path")
const { fetchLzMetadata, getEpv1ChainIds, getEpv1Endpoints, getBlockExplorers } = require("./fetchMetadata")

const CONSTANTS_DIR = path.resolve(__dirname, "../constants")

// Check if we should use metadata API
const USE_METADATA_API = process.env.USE_METADATA_API === "true"

// Cache for loaded configs
let configCache = null
let metadataCache = null

/**
 * Loads a static JSON config file
 */
function loadStaticConfig(filename) {
    const filepath = path.join(CONSTANTS_DIR, filename)
    if (fs.existsSync(filepath)) {
        return JSON.parse(fs.readFileSync(filepath, "utf8"))
    }
    return null
}

/**
 * Gets the LZ chain ID for a network
 * @param {string} networkName - The network name (chainKey)
 * @returns {Promise<number>} - The LZ EPv1 chain ID
 */
async function getChainId(networkName) {
    // Try static config first
    if (!USE_METADATA_API) {
        const staticChainIds = loadStaticConfig("chainIds.json")
        if (staticChainIds && staticChainIds[networkName]) {
            return staticChainIds[networkName]
        }
    }

    // Fall back to metadata API
    if (!metadataCache) {
        metadataCache = await fetchLzMetadata()
    }
    const chainIds = getEpv1ChainIds(metadataCache)
    const chainId = chainIds[networkName]

    if (!chainId) {
        throw new Error(`No LZ chain ID found for network: ${networkName}. Run 'npm run generate-configs -- --chains ${networkName}' to add it.`)
    }

    return chainId
}

/**
 * Gets the LZ endpoint address for a network
 * @param {string} networkName - The network name (chainKey)
 * @returns {Promise<string>} - The endpoint address
 */
async function getEndpoint(networkName) {
    // Try static config first
    if (!USE_METADATA_API) {
        const staticEndpoints = loadStaticConfig("layerzeroEndpoints.json")
        if (staticEndpoints && staticEndpoints[networkName]) {
            return staticEndpoints[networkName]
        }
    }

    // Fall back to metadata API
    if (!metadataCache) {
        metadataCache = await fetchLzMetadata()
    }
    const endpoints = getEpv1Endpoints(metadataCache)
    const endpoint = endpoints[networkName]

    if (!endpoint) {
        throw new Error(`No LZ endpoint found for network: ${networkName}. Run 'npm run generate-configs -- --chains ${networkName}' to add it.`)
    }

    return endpoint
}

/**
 * Gets the remote chain ID for bridging
 * @param {string} networkName - The source network name
 * @returns {number|null} - The remote chain ID or null
 */
function getRemoteChainId(networkName) {
    const remoteChainIds = loadStaticConfig("remoteChainIds.json")
    return remoteChainIds?.[networkName] || null
}

/**
 * Gets the WETH address for a network
 * @param {string} networkName - The network name
 * @returns {string|null} - The WETH address or null
 */
function getWeth(networkName) {
    const weths = loadStaticConfig("weths.json")
    return weths?.[networkName] || null
}

/**
 * Gets the token address for a network and token symbol
 * @param {string} networkName - The network name
 * @param {string} tokenSymbol - The token symbol (e.g., "USDC")
 * @returns {string|null} - The token address or null
 */
function getToken(networkName, tokenSymbol) {
    const tokens = loadStaticConfig("tokens.json")
    return tokens?.[networkName]?.[tokenSymbol] || null
}

/**
 * Gets the shared decimals for a token
 * @param {string} tokenSymbol - The token symbol
 * @returns {number|null} - The shared decimals or null
 */
function getSharedDecimals(tokenSymbol) {
    const sharedDecimals = loadStaticConfig("sharedDecimals.json")
    return sharedDecimals?.[tokenSymbol] || null
}

/**
 * Gets the block explorer URL for a network
 * @param {string} networkName - The network name
 * @returns {Promise<string|null>} - The explorer URL or null
 */
async function getBlockExplorer(networkName) {
    // Try static config first
    if (!USE_METADATA_API) {
        const staticExplorers = loadStaticConfig("blockExplorerApi.json")
        if (staticExplorers && staticExplorers[networkName]) {
            return staticExplorers[networkName]
        }
    }

    // Fall back to metadata API
    if (!metadataCache) {
        metadataCache = await fetchLzMetadata()
    }
    const explorers = getBlockExplorers(metadataCache)
    return explorers[networkName] || null
}

/**
 * Validates that all required config exists for a network
 * @param {string} networkName - The network name
 * @param {Object} options - What to validate
 * @returns {Promise<Object>} - Validation result
 */
async function validateNetworkConfig(networkName, options = {}) {
    const result = {
        valid: true,
        errors: [],
        config: {},
    }

    try {
        result.config.chainId = await getChainId(networkName)
    } catch (e) {
        result.valid = false
        result.errors.push(e.message)
    }

    try {
        result.config.endpoint = await getEndpoint(networkName)
    } catch (e) {
        result.valid = false
        result.errors.push(e.message)
    }

    if (options.requireWeth) {
        const weth = getWeth(networkName)
        if (!weth) {
            result.valid = false
            result.errors.push(`No WETH address found for network: ${networkName}`)
        } else {
            result.config.weth = weth
        }
    }

    if (options.requireRemoteChainId) {
        const remoteChainId = getRemoteChainId(networkName)
        if (!remoteChainId) {
            result.valid = false
            result.errors.push(`No remote chain ID found for network: ${networkName}`)
        } else {
            result.config.remoteChainId = remoteChainId
        }
    }

    return result
}

/**
 * Clears the config cache (useful for testing or refreshing)
 */
function clearConfigCache() {
    configCache = null
    metadataCache = null
}

module.exports = {
    getChainId,
    getEndpoint,
    getRemoteChainId,
    getWeth,
    getToken,
    getSharedDecimals,
    getBlockExplorer,
    validateNetworkConfig,
    clearConfigCache,
}

