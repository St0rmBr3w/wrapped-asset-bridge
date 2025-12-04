const { getWalletContract } = require("../utils/crossChainHelper")
const { getChainId, getToken, getSharedDecimals } = require("../utils/configLoader")

module.exports = async function (taskArgs, hre) {
	const originalNetworks = taskArgs.originalNetworks.split(",")
	const tokens = taskArgs.tokens.split(",")
	const wrappedNetwork = taskArgs.wrappedNetwork
	const wrappedTokenBridge = await getWalletContract(hre, wrappedNetwork, "WrappedTokenBridge")
	const wrappedProvider = wrappedTokenBridge.provider
	const wrappedGasPrice = await wrappedProvider.getGasPrice()
	const increasedWrappedGasPrice = wrappedGasPrice.mul(5).div(4)

	for(let i = 0; i < originalNetworks.length; i++) {
		const originalNetwork = originalNetworks[i]
		const originalTokenChainId = await getChainId(originalNetwork)
		const originalTokenBridge = await getWalletContract(hre, originalNetwork, "OriginalTokenBridge")
		const originalProvider = originalTokenBridge.provider
		const gasPrice = await originalProvider.getGasPrice()
		const increasedGasPrice = gasPrice.mul(5).div(4)

		for (let j = 0; j < tokens.length; j++) {
			const token = tokens[j]
			const decimals = getSharedDecimals(token)
			const originalToken = getToken(originalNetwork, token)
			if (!originalToken) continue
			const wrappedToken = getToken(wrappedNetwork, token)

			console.log(`\n[${originalNetwork}] OriginalTokenBridge at ${originalTokenBridge.address} calling registerToken(${originalToken}, ${decimals})`)
			let tx = await originalTokenBridge.registerToken(originalToken, decimals, { gasPrice: increasedGasPrice })
			console.log(tx.hash)

			console.log(`[${wrappedNetwork}] WrappedTokenBridge at ${wrappedTokenBridge.address} calling registerToken(${wrappedToken}, ${originalTokenChainId}, ${originalToken})`)
			tx = await wrappedTokenBridge.registerToken(wrappedToken, originalTokenChainId, originalToken, { gasPrice: increasedWrappedGasPrice })
			console.log(tx.hash)
		}
	}
}
