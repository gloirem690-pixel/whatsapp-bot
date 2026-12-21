// commands/purge.js
// Supprime les N derniers messages reçus dans le groupe (pour tous), à
// partir du buffer mémoire de lib/recent.js.
// Limitation assumée : ne couvre que les messages reçus depuis le dernier
// démarrage du bot (buffer en mémoire, voir lib/recent.js).
import { isGroup, canUseGroupCommand, botIsAdmin } from './_group-helper.js'
import { takeRecent } from '../lib/recent.js'

const MAX_PURGE = 100

export default {
	name: 'purge',
	description: 'Supprime les N derniers messages du groupe (admin requis, max 100)',
	async execute({ sock, msg, jid, args }) {
		if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
		if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })

		if (!(await botIsAdmin(sock, jid))) {
			await sock.sendMessage(jid, { text: '❌ Le bot doit être admin pour supprimer les messages des autres membres.' }, { quoted: msg })
			return
		}

		const count = Math.min(Math.max(parseInt(args[0], 10) || 0, 1), MAX_PURGE)
		if (!count) {
			await sock.sendMessage(jid, { text: 'Usage : .purge <nombre> (max 100)' }, { quoted: msg })
			return
		}

		const keys = takeRecent(jid, count)
		if (!keys.length) {
			await sock.sendMessage(jid, { text: 'ℹ️ Aucun message récent en mémoire à supprimer (redémarrage récent du bot ?).' }, { quoted: msg })
			return
		}

		let deleted = 0
		for (const key of keys) {
			try {
				await sock.sendMessage(jid, { delete: key })
				deleted++
			} catch {
				// certains messages peuvent déjà être supprimés ou trop anciens
			}
		}

		await sock.sendMessage(jid, { text: `🧹 ${deleted}/${keys.length} message(s) supprimé(s).` })
	}
}
