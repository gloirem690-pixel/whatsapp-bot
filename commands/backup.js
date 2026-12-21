// commands/backup.js
// Exporte les réglages d'un groupe (bienvenue/au revoir, avertissements,
// bannissements) en un fichier JSON, envoyé en document. Ne contient aucune
// donnée sensible (pas de clé API, pas de session WhatsApp) : uniquement
// de la configuration opérationnelle du bot pour ce groupe.
import { isGroup, canUseGroupCommand } from './_group-helper.js'
import { getGroupSettings } from '../lib/groupSettings.js'
import { listWarns } from '../lib/warns.js'
import { listBans } from '../lib/bans.js'

export default {
	name: 'backup',
	description: 'Exporte les réglages du groupe en fichier JSON (admin requis)',
	async execute({ sock, msg, jid }) {
		if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
		if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })

		try {
			const [settings, warns, bans] = await Promise.all([
				getGroupSettings(jid),
				listWarns(jid),
				listBans(jid)
			])

			const payload = {
				version: 1,
				groupJid: jid,
				exportedAt: new Date().toISOString(),
				settings: settings || null,
				warns,
				bans
			}

			const json = JSON.stringify(payload, null, 2)
			const fileName = `backup-${jid.split('@')[0]}-${Date.now()}.json`

			await sock.sendMessage(jid, {
				document: Buffer.from(json, 'utf-8'),
				mimetype: 'application/json',
				fileName
			}, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Échec de la sauvegarde : ${err.message}` }, { quoted: msg })
		}
	}
}
