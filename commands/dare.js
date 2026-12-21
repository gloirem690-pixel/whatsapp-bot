// commands/dare.js
const GAGES = [
	'Envoie le dernier emoji que tu as utilisé sans contexte.',
	'Change ta photo de profil WhatsApp pendant 1 heure par quelque chose de ridicule.',
	'Envoie un message vocal en chantant.',
	'Écris ton prochain message uniquement en emojis.',
	'Raconte la blague la plus nulle que tu connaisses.',
	'Envoie une photo de ce qu\'il y a devant toi, là, maintenant.',
	'Appelle la personne au-dessus de toi dans la conversation et dis juste "coucou".',
	'Parle uniquement en rimes pendant les 5 prochains messages.',
	'Partage ton dernier screenshot (sans rien expliquer).',
	'Écris un compliment sincère pour le membre du groupe le plus silencieux.'
]

export default {
	name: 'dare',
	description: 'Action ou vérité : tire un gage "action"',
	async execute({ sock, msg, jid }) {
		const g = GAGES[Math.floor(Math.random() * GAGES.length)]
		await sock.sendMessage(jid, { text: `🔥 *Action :* ${g}` }, { quoted: msg })
	}
}
