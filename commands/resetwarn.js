// commands/resetwarn.js
import { isGroup, getTarget, resolveToLid, canUseGroupCommand } from './_group-helper.js'
import { resetWarns } from '../lib/warns.js'

export default {
	name: 'resetwarn',
	description: 'Réinitialise les avertissements d\'un membre (admin requis)',
	async execute({ sock, msg, jid, args }) {
		if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
		if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })

		const rawTarget = getTarget(msg, args)
		if (!rawTarget) return sock.sendMessage(jid, { text: 'Usage : réponds ou mentionne @user avec .resetwarn' }, { quoted: msg })

		const target = await resolveToLid(sock, rawTarget)

		try {
			const ok = await resetWarns(jid, target)
			await sock.sendMessage(jid, {
				text: ok ? `✅ Avertissements de @${rawTarget.split('@')[0]} réinitialisés` : 'ℹ️ Ce membre n\'avait aucun avertissement',
				mentions: [rawTarget]
			}, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
		}
	}
}
