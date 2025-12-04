const { getChainId } = require("../utils/configLoader")

module.exports = async function (taskArgs, hre) {
	const signers = await ethers.getSigners()
	const owner = signers[0]
	const originalNetwork = taskArgs.originalNetwork
	const originalTokenChainId = await getChainId(originalNetwork)

	const amount = ethers.utils.parseUnits(taskArgs.amount, taskArgs.decimals)
	const token = taskArgs.token
	const bridge = await ethers.getContract("WrappedTokenBridge")

	const nativeFee = (await bridge.estimateBridgeFee(originalTokenChainId, false, "0x")).nativeFee
	const increasedNativeFee = nativeFee.mul(5).div(4) // 20% increase
	const callParams = {
		refundAddress: owner.address,
		zroPaymentAddress: ethers.constants.AddressZero
	}

	const tx = await bridge.bridge(token, originalTokenChainId, amount, owner.address, false, callParams, "0x", { value: increasedNativeFee })	
	await tx.wait()
	console.log(`Bridged ${tx.hash}`)
}
