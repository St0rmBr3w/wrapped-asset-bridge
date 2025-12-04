const { getEndpoint } = require("../utils/configLoader")

module.exports = async function ({ deployments, getNamedAccounts, network }) {
	const { deploy } = deployments
	const { deployer } = await getNamedAccounts()
	console.log(`Deployer address: ${deployer}`)

	const lzEndpointAddress = await getEndpoint(network.name)
	console.log(`[${network.name}] Endpoint Address: ${lzEndpointAddress}`)

	await deploy("WrappedTokenBridge", {
		from: deployer,
		args: [lzEndpointAddress],
		log: true,
		waitConfirmations: 1,
		skipIfAlreadyDeployed: true
	})
}

module.exports.tags = ["WrappedTokenBridge"]
