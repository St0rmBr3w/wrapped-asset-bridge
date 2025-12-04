const { getEndpoint, getRemoteChainId, getWeth } = require("../utils/configLoader")

module.exports = async function ({ deployments, getNamedAccounts, network }) {
	const { deploy } = deployments
	const { deployer } = await getNamedAccounts()
	console.log(`Deployer address: ${deployer}`)

	const lzEndpointAddress = await getEndpoint(network.name)
	console.log(`[${network.name}] Endpoint Address: ${lzEndpointAddress}`)

	const remoteChainId = getRemoteChainId(network.name)
	console.log(`[${network.name}] Remote Chain Id: ${remoteChainId}`)

	const weth = getWeth(network.name)
	console.log(`[${network.name}] WETH Address: ${weth}`)

	await deploy("OriginalTokenBridge", {
		from: deployer,
		args: [lzEndpointAddress, remoteChainId, weth],
		log: true,
		waitConfirmations: 1,
		skipIfAlreadyDeployed: true
	})
}

module.exports.tags = ["OriginalTokenBridge"]
