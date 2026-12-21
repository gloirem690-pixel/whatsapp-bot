// commands/groupstats.js
// Statistiques d'activité du groupe, basées sur le classement du défi
// (nombre de caractères/points envoyés) — évite de dupliquer un second
// hook de comptage de messages.
import { isGroup } from './_group-helper.js'
import { getLeaderboard } from '../lib/defi.js'

export default {
	name: 'groupstats',
	description: 'Affiche les membres les plus actifs du groupe',
	async execute({ sock, msg, jid }) {
		if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })

		try {
			const top = await getLeaderboard(jid, 10)
			if (!top.length) {
				await sock.sendMessage(jid, { text: 'ℹ️ Aucune activité enregistrée pour le moment.' }, { quoted: msg })
				return
			}

			const mentions = top.map(e => e.userJid)
			const lines = top.map((e, i) => {
				const medal = ['🥇', '🥈', '🥉'][i] || `${i + 1}.`
				return `${medal} @${e.userJid.split('@')[0]} — niveau ${e.level}, ${e.score} pts`
			})

			await sock.sendMessage(jid, {
				text: `📊 *Membres les plus actifs*\n\n${lines.join('\n')}`,
				mentions
			}, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
		}
	}
}
