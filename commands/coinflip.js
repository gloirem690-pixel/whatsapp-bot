// commands/coinflip.js
export default {
	name: 'coinflip',
	description: 'Pile ou face',
	async execute({ sock, msg, jid }) {
		const result = Math.random() < 0.5 ? 'Pile 🪙' : 'Face 🪙'
		await sock.sendMessage(jid, { text: `🪙 ${result}` }, { quoted: msg })
	}
}
