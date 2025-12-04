#!/usr/bin/env node
/**
 * Script to list available chains from LayerZero metadata
 *
 * Usage:
 *   node scripts/listChains.js [--mainnet] [--testnet] [--search <term>]
 *
 * Options:
 *   --mainnet  Show only mainnet chains
 *   --testnet  Show only testnet chains
 *   --search   Filter chains by name
 */

const { fetchLzMetadata, getEpv1Chains, clearCache } = require("../utils/fetchMetadata")

const args = process.argv.slice(2)
const mainnetOnly = args.includes("--mainnet")
const testnetOnly = args.includes("--testnet")
const searchIndex = args.findIndex((a) => a === "--search")
const searchTerm = searchIndex !== -1 ? args[searchIndex + 1]?.toLowerCase() : null

async function main() {
    console.log("🔄 Fetching LayerZero metadata...\n")
    clearCache()

    const metadata = await fetchLzMetadata(false)
    let chains = getEpv1Chains(metadata)

    // Filter by stage
    if (mainnetOnly) {
        chains = chains.filter((c) => c.stage === "mainnet")
    } else if (testnetOnly) {
        chains = chains.filter((c) => c.stage === "testnet")
    }

    // Filter by search term
    if (searchTerm) {
        chains = chains.filter((c) => c.chainKey?.toLowerCase().includes(searchTerm))
    }

    // Sort by chainKey
    chains.sort((a, b) => a.chainKey?.localeCompare(b.chainKey))

    console.log("Available EPv1 Chains:")
    console.log("=".repeat(80))
    console.log(
        `${"Chain Key".padEnd(30)} ${"EID".padEnd(8)} ${"Native ID".padEnd(12)} ${"Stage".padEnd(10)} Status`
    )
    console.log("-".repeat(80))

    for (const chain of chains) {
        const status = chain.chainStatus === "ACTIVE" ? "✓" : chain.chainStatus === "DEPRECATED" ? "⚠️" : "?"
        console.log(
            `${(chain.chainKey || "unknown").padEnd(30)} ${String(chain.eid).padEnd(8)} ${String(
                chain.nativeChainId || "N/A"
            ).padEnd(12)} ${(chain.stage || "unknown").padEnd(10)} ${status} ${chain.chainStatus || ""}`
        )
    }

    console.log("-".repeat(80))
    console.log(`Total: ${chains.length} chains`)
}

main().catch((error) => {
    console.error("❌ Error:", error.message)
    process.exit(1)
})

