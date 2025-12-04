#!/usr/bin/env node
/**
 * Script to generate static JSON config files from LayerZero metadata API
 *
 * Usage:
 *   node scripts/generateConfigs.js [--force] [--chains chain1,chain2,...]
 *
 * Options:
 *   --force    Regenerate all configs even if they exist
 *   --chains   Only generate configs for specified chains (comma-separated)
 *
 * This script generates/updates:
 *   - constants/chainIds.json
 *   - constants/layerzeroEndpoints.json
 *   - constants/blockExplorerApi.json
 *
 * It preserves existing entries and adds new ones from metadata.
 */

const fs = require("fs")
const path = require("path")
const {
    fetchLzMetadata,
    getEpv1ChainIds,
    getEpv1Endpoints,
    getBlockExplorers,
    getNativeChainIds,
    getEpv1Chains,
    clearCache,
} = require("../utils/fetchMetadata")

const CONSTANTS_DIR = path.resolve(__dirname, "../constants")

// Parse command line arguments
const args = process.argv.slice(2)
const forceRegenerate = args.includes("--force")
const chainsArgIndex = args.findIndex((a) => a === "--chains")
const targetChains = chainsArgIndex !== -1 ? args[chainsArgIndex + 1]?.split(",") : null

/**
 * Reads existing JSON file or returns empty object
 */
function readExistingConfig(filename) {
    const filepath = path.join(CONSTANTS_DIR, filename)
    if (fs.existsSync(filepath) && !forceRegenerate) {
        return JSON.parse(fs.readFileSync(filepath, "utf8"))
    }
    return {}
}

/**
 * Writes JSON config file with proper formatting
 */
function writeConfig(filename, data) {
    const filepath = path.join(CONSTANTS_DIR, filename)
    fs.writeFileSync(filepath, JSON.stringify(data, null, 2))
    console.log(`✓ Updated ${filename}`)
}

/**
 * Merges new data into existing config, optionally filtering by target chains
 */
function mergeConfigs(existing, newData, filterChains = null) {
    const merged = { ...existing }
    for (const [key, value] of Object.entries(newData)) {
        if (filterChains && !filterChains.includes(key)) continue
        if (!merged[key]) {
            merged[key] = value
            console.log(`  + Added ${key}: ${typeof value === "object" ? JSON.stringify(value) : value}`)
        }
    }
    return merged
}

/**
 * Main function to generate configs
 */
async function main() {
    console.log("🔄 Fetching LayerZero metadata...\n")

    // Clear cache to ensure fresh data
    clearCache()

    const metadata = await fetchLzMetadata(false)

    // Get data from metadata
    const chainIds = getEpv1ChainIds(metadata)
    const endpoints = getEpv1Endpoints(metadata)
    const explorers = getBlockExplorers(metadata)
    const nativeChainIds = getNativeChainIds(metadata)

    // Summary
    const epv1Chains = getEpv1Chains(metadata)
    console.log(`Found ${epv1Chains.length} chains with EPv1 deployments`)
    console.log(`  - Mainnet: ${epv1Chains.filter((c) => c.stage === "mainnet").length}`)
    console.log(`  - Testnet: ${epv1Chains.filter((c) => c.stage === "testnet").length}\n`)

    if (targetChains) {
        console.log(`Filtering for chains: ${targetChains.join(", ")}\n`)
    }

    // Generate chainIds.json
    console.log("📝 Updating chainIds.json...")
    const existingChainIds = readExistingConfig("chainIds.json")
    const mergedChainIds = mergeConfigs(existingChainIds, chainIds, targetChains)
    writeConfig("chainIds.json", mergedChainIds)

    // Generate layerzeroEndpoints.json
    console.log("\n📝 Updating layerzeroEndpoints.json...")
    const existingEndpoints = readExistingConfig("layerzeroEndpoints.json")
    const mergedEndpoints = mergeConfigs(existingEndpoints, endpoints, targetChains)
    writeConfig("layerzeroEndpoints.json", mergedEndpoints)

    // Generate blockExplorerApi.json
    console.log("\n📝 Updating blockExplorerApi.json...")
    const existingExplorers = readExistingConfig("blockExplorerApi.json")
    const mergedExplorers = mergeConfigs(existingExplorers, explorers, targetChains)
    writeConfig("blockExplorerApi.json", mergedExplorers)

    // Generate a reference file for native chain IDs (useful for hardhat config)
    console.log("\n📝 Generating nativeChainIds.json (reference)...")
    const existingNativeIds = readExistingConfig("nativeChainIds.json")
    const mergedNativeIds = mergeConfigs(existingNativeIds, nativeChainIds, targetChains)
    writeConfig("nativeChainIds.json", mergedNativeIds)

    console.log("\n✅ Config generation complete!")

    // Print helpful info for adding new networks
    if (targetChains) {
        console.log("\n📋 Summary of added chains:")
        for (const chain of targetChains) {
            if (chainIds[chain]) {
                console.log(`\n  ${chain}:`)
                console.log(`    LZ Chain ID (eid): ${chainIds[chain]}`)
                console.log(`    Endpoint: ${endpoints[chain]}`)
                console.log(`    Native Chain ID: ${nativeChainIds[chain]}`)
                console.log(`    Explorer: ${explorers[chain] || "Not available"}`)
            } else {
                console.log(`\n  ⚠️  ${chain}: Not found in metadata (may not have EPv1 deployment)`)
            }
        }
    }
}

main().catch((error) => {
    console.error("❌ Error:", error.message)
    process.exit(1)
})

