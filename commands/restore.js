// commands/restore.js
// Réimporte un fichier JSON généré par .backup (réponds au document avec
// .restore). Remplace les réglages/avertissements/bans actuels du groupe.
import { downloadMediaMessage } from '@qadeer-xtech/stablebail'
import { isGroup, canUseGroupCommand } from './_group-helper.js'
import { setWelcome, setGoodbye } from '../lib/groupSettings.js'
import { restoreWarns } from '../lib/warns.js'
import { restoreBans } from '../lib/bans.js'
import pino from 'pino'

const silentLogger = pino({ level: 'silent' })

export default {
	name: 'restore',
	description: 'Réimporte une sauvegarde .backup (réponds au fichier JSON avec .restore)',
	async execute({ sock, msg, jid }) {
		if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
		if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })

		const ctx = msg.message?.extendedTextMessage?.contextInfo
		const quoted = ctx?.quotedMessage

		if (!quoted?.documentMessage) {
			await sock.sendMessage(jid, { text: '❌ Réponds au fichier JSON généré par .backup avec .restore' }, { quoted: msg })
			return
		}

		try {
			const fakeMsg = {
				key: { remoteJid: jid, fromMe: false, id: ctx.stanzaId || msg.key.id, participant: msg.key.participant },
				message: quoted
			}

			const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: silentLogger })
			if (!buffer) throw new Error('Échec du téléchargement du fichier')

			const payload = JSON.parse(buffer.toString('utf-8'))
			if (payload.version !== 1) throw new Error('Format de sauvegarde non reconnu')

			if (payload.settings) {
				await setWelcome(jid, !!payload.settings.welcomeEnabled, payload.settings.welcomeText ?? null)
				await setGoodbye(jid, !!payload.settings.goodbyeEnabled, payload.settings.goodbyeText ?? null)
			}
			await restoreWarns(jid, payload.warns || [])
			await restoreBans(jid, payload.bans || [])

			await sock.sendMessage(jid, {
				text: `✅ Sauvegarde restaurée (${(payload.warns || []).length} avertissement(s), ${(payload.bans || []).length} ban(s)).`
			}, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Échec de la restauration : ${err.message}` }, { quoted: msg })
		}
	}
}
