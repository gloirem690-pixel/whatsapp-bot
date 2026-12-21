// commands/poll.js
export default {
	name: 'poll',
	description: 'Crée un sondage WhatsApp (ex: .poll Pizza ou sushi ? | Pizza | Sushi)',
	async execute({ sock, msg, jid, text }) {
		const parts = (text || '').split('|').map(p => p.trim()).filter(Boolean)
		const [question, ...options] = parts

		if (!question || options.length < 2) {
			await sock.sendMessage(jid, {
				text: 'Usage : .poll Question | Option1 | Option2 | ...\nEx : .poll Pizza ou sushi ? | Pizza | Sushi'
			}, { quoted: msg })
			return
		}
		if (options.length > 12) {
			await sock.sendMessage(jid, { text: '❌ Maximum 12 options.' }, { quoted: msg })
			return
		}

		try {
			await sock.sendMessage(jid, {
				poll: { name: question, values: options, selectableCount: 1 }
			}, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Impossible de créer le sondage : ${err.message}` }, { quoted: msg })
		}
	}
}
