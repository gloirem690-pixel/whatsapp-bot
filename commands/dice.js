// commands/dice.js
export default {
	name: 'dice',
	description: 'Lance un ou plusieurs dés (ex: .dice, .dice 2d6)',
	async execute({ sock, msg, jid, args }) {
		const match = /^(\d{1,2})d(\d{1,3})$/i.exec(args[0] || '')
		const count = match ? Math.min(Math.max(parseInt(match[1], 10), 1), 10) : 1
		const faces = match ? Math.min(Math.max(parseInt(match[2], 10), 2), 1000) : 6

		const rolls = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * faces))
		const total = rolls.reduce((a, b) => a + b, 0)

		const text = count === 1
			? `🎲 Résultat : *${rolls[0]}* (sur ${faces})`
			: `🎲 Résultats (${count}d${faces}) : ${rolls.join(', ')}\n*Total : ${total}*`

		await sock.sendMessage(jid, { text }, { quoted: msg })
	}
}
