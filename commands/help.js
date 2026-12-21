export default {
	name: 'help',
	description: "Affiche l'aide d'utilisation du bot (ou .help <commande> pour le détail)",
	async execute({ sock, msg, jid, args, commands }) {
		const target = (args[0] || '').toLowerCase()

		if (target) {
			const command = commands?.get(target)
			if (!command) {
				await sock.sendMessage(jid, { text: `❌ Commande inconnue : .${target}\nTape \`.menu\` pour la liste complète.` }, { quoted: msg })
				return
			}
			await sock.sendMessage(jid, {
				text: `❓ *.${command.name}*\n${command.description}`
			}, { quoted: msg })
			return
		}

		const text = [
			'🤖 *Aide*',
			'',
			'Prefixe des commandes : `.`',
			'Exemple : `.ping`',
			'',
			'Tape `.menu` pour voir la liste complete des commandes disponibles.',
			'Tape `.help <commande>` pour le detail d\'une commande (ex : `.help defi`).',
			'',
			'✨ Nouveau : `.defi` — grimpe les 100 paliers du groupe en discutant !'
		].join('\n')

		await sock.sendMessage(jid, { text }, { quoted: msg })
	}
}
