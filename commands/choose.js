// commands/choose.js
export default {
	name: 'choose',
	description: 'Choisit au hasard parmi des options séparées par | (ex: .choose pizza | sushi | burger)',
	async execute({ sock, msg, jid, text }) {
		const options = (text || '').split('|').map(o => o.trim()).filter(Boolean)
		if (options.length < 2) {
			await sock.sendMessage(jid, {
				text: 'Usage : .choose option1 | option2 | option3 ...'
			}, { quoted: msg })
			return
		}
		const pick = options[Math.floor(Math.random() * options.length)]
		await sock.sendMessage(jid, { text: `🎯 Je choisis : *${pick}*` }, { quoted: msg })
	}
}
