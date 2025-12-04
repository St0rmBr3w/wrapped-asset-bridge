const fs = require("fs")
const path = require("path")

const METADATA_URL = "https://metadata.layerzero-api.com/v1/metadata/deployments"
const CACHE_FILE = path.resolve(__dirname, "../.metadata-cache.json")
const CACHE_TTL_MS = 1000 * 60 * 60 // 1 hour

/**
 * Fetches LayerZero metadata from the API with optional caching
 * @param {boolean} useCache - Whether to use cached data if available
 * @returns {Promise<Object>} - The metadata object
 */
async function fetchLzMetadata(useCache = true) {
    if (useCache && fs.existsSync(CACHE_FILE)) {
        const cached = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8"))
        if (Date.now() - cached.timestamp < CACHE_TTL_MS) {
            return cached.data
        }
    }

    console.log("Fetching LayerZero metadata from API...")
    const response = await fetch(METADATA_URL)
    if (!response.ok) {
        throw new Error(`Failed to fetch metadata: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()

    // Cache the result
    fs.writeFileSync(CACHE_FILE, JSON.stringify({ timestamp: Date.now(), data }, null, 2))

    return data
}

/**
 * Gets EPv1 chain IDs from metadata
 * Maps chainKey -> LZ EPv1 eid
 * @param {Object} metadata - The metadata object
 * @returns {Object} - { chainKey: eid }
 */
function getEpv1ChainIds(metadata) {
    const chainIds = {}
    for (const [key, value] of Object.entries(metadata)) {
        if (!value.deployments) continue
        const v1Deployment = value.deployments.find((d) => d.version === 1)
        if (v1Deployment?.eid) {
            // Use chainKey from the deployment or fallback to the top-level chainKey
            const chainKey = v1Deployment.chainKey || value.chainKey
            if (chainKey) {
                chainIds[chainKey] = parseInt(v1Deployment.eid)
            }
        }
    }
    return chainIds
}

/**
 * Gets EPv1 endpoint addresses from metadata
 * Maps chainKey -> endpoint address
 * @param {Object} metadata - The metadata object
 * @returns {Object} - { chainKey: endpointAddress }
 */
function getEpv1Endpoints(metadata) {
    const endpoints = {}
    for (const [key, value] of Object.entries(metadata)) {
        if (!value.deployments) continue
        const v1Deployment = value.deployments.find((d) => d.version === 1)
        if (v1Deployment?.endpoint?.address) {
            const chainKey = v1Deployment.chainKey || value.chainKey
            if (chainKey) {
                endpoints[chainKey] = v1Deployment.endpoint.address
            }
        }
    }
    return endpoints
}

/**
 * Gets native chain IDs from metadata (for Hardhat network config)
 * Maps chainKey -> native chain ID
 * @param {Object} metadata - The metadata object
 * @returns {Object} - { chainKey: nativeChainId }
 */
function getNativeChainIds(metadata) {
    const nativeIds = {}
    for (const [key, value] of Object.entries(metadata)) {
        if (value.chainDetails?.nativeChainId) {
            const chainKey = value.chainKey || key
            nativeIds[chainKey] = value.chainDetails.nativeChainId
        }
    }
    return nativeIds
}

/**
 * Gets chain details including RPC URLs and block explorers
 * @param {Object} metadata - The metadata object
 * @returns {Object} - { chainKey: { nativeChainId, nativeCurrency, blockExplorers, rpcs } }
 */
function getChainDetails(metadata) {
    const details = {}
    for (const [key, value] of Object.entries(metadata)) {
        if (!value.chainDetails) continue
        const chainKey = value.chainKey || key
        details[chainKey] = {
            nativeChainId: value.chainDetails.nativeChainId,
            nativeCurrency: value.chainDetails.nativeCurrency,
            blockExplorers: value.blockExplorers || [],
            chainStatus: value.chainDetails.chainStatus,
            chainType: value.chainDetails.chainType,
        }
    }
    return details
}

/**
 * Gets block explorer API URLs from metadata
 * Maps chainKey -> block explorer URL
 * @param {Object} metadata - The metadata object
 * @returns {Object} - { chainKey: explorerUrl }
 */
function getBlockExplorers(metadata) {
    const explorers = {}
    for (const [key, value] of Object.entries(metadata)) {
        if (value.blockExplorers?.length > 0) {
            const chainKey = value.chainKey || key
            explorers[chainKey] = value.blockExplorers[0].url
        }
    }
    return explorers
}

/**
 * Finds chain info by LZ EPv1 chain ID
 * @param {Object} metadata - The metadata object
 * @param {number} eid - The EPv1 endpoint ID
 * @returns {Object|null} - Chain info or null
 */
function findChainByEid(metadata, eid) {
    for (const [key, value] of Object.entries(metadata)) {
        if (!value.deployments) continue
        const v1Deployment = value.deployments.find((d) => d.version === 1 && parseInt(d.eid) === eid)
        if (v1Deployment) {
            return {
                chainKey: v1Deployment.chainKey || value.chainKey,
                eid: parseInt(v1Deployment.eid),
                endpoint: v1Deployment.endpoint?.address,
                nativeChainId: value.chainDetails?.nativeChainId,
                ...value.chainDetails,
            }
        }
    }
    return null
}

/**
 * Finds chain info by native chain ID
 * @param {Object} metadata - The metadata object
 * @param {number} nativeChainId - The native chain ID (e.g., 1 for Ethereum)
 * @returns {Object|null} - Chain info or null
 */
function findChainByNativeId(metadata, nativeChainId) {
    for (const [key, value] of Object.entries(metadata)) {
        if (value.chainDetails?.nativeChainId === nativeChainId) {
            const v1Deployment = value.deployments?.find((d) => d.version === 1)
            return {
                chainKey: value.chainKey || key,
                eid: v1Deployment ? parseInt(v1Deployment.eid) : null,
                endpoint: v1Deployment?.endpoint?.address,
                nativeChainId: value.chainDetails.nativeChainId,
                ...value.chainDetails,
            }
        }
    }
    return null
}

/**
 * Gets all chains that have EPv1 deployments
 * @param {Object} metadata - The metadata object
 * @param {string} stage - Optional filter by stage (mainnet/testnet)
 * @returns {Array} - Array of chain info objects
 */
function getEpv1Chains(metadata, stage = null) {
    const chains = []
    for (const [key, value] of Object.entries(metadata)) {
        if (!value.deployments) continue
        const v1Deployment = value.deployments.find((d) => d.version === 1)
        if (v1Deployment) {
            if (stage && v1Deployment.stage !== stage) continue
            chains.push({
                chainKey: v1Deployment.chainKey || value.chainKey,
                eid: parseInt(v1Deployment.eid),
                endpoint: v1Deployment.endpoint?.address,
                stage: v1Deployment.stage,
                nativeChainId: value.chainDetails?.nativeChainId,
                chainStatus: value.chainDetails?.chainStatus,
            })
        }
    }
    return chains
}

/**
 * Gets EPv1 chain ID for a given network name
 * @param {string} networkName - The network name (chainKey)
 * @returns {Promise<number|null>} - The EPv1 chain ID or null
 */
async function getChainId(networkName) {
    const metadata = await fetchLzMetadata()
    const chainIds = getEpv1ChainIds(metadata)
    return chainIds[networkName] || null
}

/**
 * Gets EPv1 endpoint address for a given network name
 * @param {string} networkName - The network name (chainKey)
 * @returns {Promise<string|null>} - The endpoint address or null
 */
async function getEndpoint(networkName) {
    const metadata = await fetchLzMetadata()
    const endpoints = getEpv1Endpoints(metadata)
    return endpoints[networkName] || null
}

/**
 * Clears the metadata cache
 */
function clearCache() {
    if (fs.existsSync(CACHE_FILE)) {
        fs.unlinkSync(CACHE_FILE)
        console.log("Metadata cache cleared")
    }
}

module.exports = {
    METADATA_URL,
    fetchLzMetadata,
    getEpv1ChainIds,
    getEpv1Endpoints,
    getNativeChainIds,
    getChainDetails,
    getBlockExplorers,
    findChainByEid,
    findChainByNativeId,
    getEpv1Chains,
    getChainId,
    getEndpoint,
    clearCache,
}

