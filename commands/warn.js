// commands/warn.js
import { isGroup, getTarget, resolveToLid, canUseGroupCommand, botIsAdmin } from './_group-helper.js'
import { addWarn } from '../lib/warns.js'

const WARN_LIMIT = Number(process.env.WARN_LIMIT || 3)

export default {
	name: 'warn',
	description: `Avertit un membre (expulsion auto. au ${WARN_LIMIT}e avertissement)`,
	async execute({ sock, msg, jid, args }) {
		if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
		if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })

		const rawTarget = getTarget(msg, args)
		if (!rawTarget) return sock.sendMessage(jid, { text: 'Usage : réponds ou mentionne @user avec .warn <raison>' }, { quoted: msg })

		const reason = args.slice(1).join(' ') || 'Non précisée'
		const target = await resolveToLid(sock, rawTarget)
		const byJid = msg.key.participant || jid

		try {
			const count = await addWarn(jid, target, reason, byJid)

			if (count >= WARN_LIMIT) {
				await sock.sendMessage(jid, {
					text: `⚠️ @${rawTarget.split('@')[0]} a atteint ${count}/${WARN_LIMIT} avertissements → expulsion.`,
					mentions: [rawTarget]
				}, { quoted: msg })

				if (await botIsAdmin(sock, jid)) {
					await sock.groupParticipantsUpdate(jid, [target], 'remove').catch(() => {})
				}
			} else {
				await sock.sendMessage(jid, {
					text: `⚠️ @${rawTarget.split('@')[0]} averti (${count}/${WARN_LIMIT})\nRaison : _${reason}_`,
					mentions: [rawTarget]
				}, { quoted: msg })
			}
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
		}
	}
}
