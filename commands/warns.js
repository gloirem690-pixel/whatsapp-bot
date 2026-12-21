// commands/warns.js
import { isGroup, getTarget, resolveToLid } from './_group-helper.js'
import { getWarnCount } from '../lib/warns.js'

const WARN_LIMIT = Number(process.env.WARN_LIMIT || 3)

export default {
	name: 'warns',
	description: 'Affiche le nombre d\'avertissements d\'un membre (ou les tiens)',
	async execute({ sock, msg, jid, args }) {
		if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })

		const rawTarget = getTarget(msg, args) || msg.key.participant
		const target = await resolveToLid(sock, rawTarget)

		try {
			const count = await getWarnCount(jid, target)
			await sock.sendMessage(jid, {
				text: `⚠️ @${rawTarget.split('@')[0]} : ${count}/${WARN_LIMIT} avertissement(s)`,
				mentions: [rawTarget]
			}, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
		}
	}
}
