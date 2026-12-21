// commands/rps.js
// Pierre-papier-ciseaux contre le bot.
const CHOICES = ['pierre', 'papier', 'ciseaux']
const EMOJI = { pierre: '🪨', papier: '📄', ciseaux: '✂️' }
const BEATS = { pierre: 'ciseaux', papier: 'pierre', ciseaux: 'papier' }

export default {
	name: 'rps',
	description: 'Pierre-papier-ciseaux contre le bot (ex: .rps pierre)',
	async execute({ sock, msg, jid, args }) {
		const userChoice = (args[0] || '').toLowerCase()
		if (!CHOICES.includes(userChoice)) {
			await sock.sendMessage(jid, {
				text: 'Usage : .rps <pierre|papier|ciseaux>'
			}, { quoted: msg })
			return
		}

		const botChoice = CHOICES[Math.floor(Math.random() * CHOICES.length)]

		let result
		if (botChoice === userChoice) result = '🤝 Égalité !'
		else if (BEATS[userChoice] === botChoice) result = '🎉 Tu as gagné !'
		else result = '🤖 Le bot a gagné !'

		await sock.sendMessage(jid, {
			text: `Toi : ${EMOJI[userChoice]} ${userChoice}\nBot : ${EMOJI[botChoice]} ${botChoice}\n\n${result}`
		}, { quoted: msg })
	}
}
