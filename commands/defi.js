// commands/defi.js
// Commande ".defi" : affiche la progression du joueur dans le système de
// 100 paliers (voir lib/defi.js pour le moteur). Le comptage des messages
// se fait automatiquement en arrière-plan (index.js), cette commande ne
// fait qu'afficher les informations ou gérer les sous-commandes.
//
// Sous-commandes :
//   .defi            → tes statistiques (alias de .defi stats)
//   .defi stats       → idem, explicite
//   .defi top         → classement du groupe (top 10)
//   .defi history      → tes 10 derniers paliers franchis
//   .defi reset        → réinitialise TOUT le groupe (admin requis)
import { isGroup, canUseGroupCommand } from './_group-helper.js'
import { getStats, getLeaderboard, resetGroup, DEFI_CONSTANTS } from '../lib/defi.js'

function formatStats(stats, phone) {
	if (!stats) {
		return `📭 @${phone} n'a pas encore de progression dans ce groupe.\nÉcris quelques messages pour commencer à gagner des points (5 caractères = 1 point) !`
	}

	const lines = [
		`🏁 *Palier ${stats.level}/${DEFI_CONSTANTS.MAX_PALIER}* — ${stats.title}`,
		stats.bar,
		`⭐ Score : ${stats.score} pts (${stats.charCount} caractères)`,
		stats.rank ? `📊 Rang dans le groupe : #${stats.rank}` : null,
		stats.nextThreshold
			? `🎯 Encore ${stats.remaining} pt(s) (~${stats.remaining * 5} caractères) avant le prochain palier`
			: '🌟 Palier maximum atteint !'
	].filter(Boolean)

	return lines.join('\n')
}

export default {
	name: 'defi',
	description: 'Système de progression à 100 paliers (.defi top / stats / history / reset)',
	async execute({ sock, msg, jid, args }) {
		if (!isGroup(jid)) {
			await sock.sendMessage(jid, { text: '❌ Le défi est disponible uniquement dans les groupes (progression isolée par groupe).' }, { quoted: msg })
			return
		}

		const sub = (args[0] || 'stats').toLowerCase()
		const userJid = msg.key.participant || jid
		const phone = userJid.split('@')[0]

		try {
			if (sub === 'top') {
				const top = await getLeaderboard(jid, 10)
				if (!top.length) {
					await sock.sendMessage(jid, { text: 'ℹ️ Personne n\'a encore de score dans ce groupe.' }, { quoted: msg })
					return
				}
				const mentions = top.map(e => e.userJid)
				const lines = top.map((e, i) => {
					const medal = ['🥇', '🥈', '🥉'][i] || `${i + 1}.`
					return `${medal} @${e.userJid.split('@')[0]} — palier ${e.level}, ${e.score} pts`
				})
				await sock.sendMessage(jid, {
					text: `🏆 *Classement du défi*\n\n${lines.join('\n')}`,
					mentions
				}, { quoted: msg })
				return
			}

			if (sub === 'history' || sub === 'historique') {
				const stats = await getStats(jid, userJid)
				if (!stats?.history?.length) {
					await sock.sendMessage(jid, { text: 'ℹ️ Aucun palier franchi pour le moment.' }, { quoted: msg })
					return
				}
				const lines = stats.history
					.slice()
					.reverse()
					.map(h => `• Palier ${h.level} — ${new Date(h.reachedAt).toLocaleDateString('fr-FR')}`)
				await sock.sendMessage(jid, { text: `📜 *Historique de @${phone}*\n\n${lines.join('\n')}`, mentions: [userJid] }, { quoted: msg })
				return
			}

			if (sub === 'reset') {
				if (!(await canUseGroupCommand(sock, jid, msg))) {
					await sock.sendMessage(jid, { text: '❌ Admin requis pour réinitialiser le défi du groupe.' }, { quoted: msg })
					return
				}
				const deleted = await resetGroup(jid)
				await sock.sendMessage(jid, { text: `♻️ Défi réinitialisé pour ce groupe (${deleted} progression(s) effacée(s)).` }, { quoted: msg })
				return
			}

			// .defi / .defi stats (par défaut)
			const stats = await getStats(jid, userJid)
			await sock.sendMessage(jid, { text: formatStats(stats, phone), mentions: [userJid] }, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
		}
	}
}
