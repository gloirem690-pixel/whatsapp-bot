// commands/8ball.js
const REPONSES = [
	'Oui, certainement.', 'Sans aucun doute.', 'Tu peux y compter.', 'C\'est certain.',
	'Très probable.', 'Les signes sont favorables.', 'Oui.',
	'Réponse floue, réessaie.', 'Redemande plus tard.', 'Mieux vaut ne pas te le dire maintenant.',
	'Impossible à prédire pour l\'instant.', 'Concentre-toi et redemande.',
	'N\'y compte pas.', 'Ma réponse est non.', 'Mes sources disent non.',
	'Très douteux.', 'Perspectives pas très bonnes.'
]

export default {
	name: '8ball',
	description: 'Pose une question à la boule magique (ex: .8ball Vais-je réussir ?)',
	async execute({ sock, msg, jid, text }) {
		if (!text?.trim()) {
			await sock.sendMessage(jid, { text: 'Usage : .8ball <question>' }, { quoted: msg })
			return
		}
		const reponse = REPONSES[Math.floor(Math.random() * REPONSES.length)]
		await sock.sendMessage(jid, { text: `🎱 ${reponse}` }, { quoted: msg })
	}
}
