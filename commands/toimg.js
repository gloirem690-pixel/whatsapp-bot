// commands/toimg.js
// Convertit un sticker (webp) cité en image PNG classique.
import { downloadMediaMessage } from '@qadeer-xtech/stablebail'
import { ffmpeg } from 'mediaforge'
import fs from 'node:fs'
import path from 'node:path'
import pino from 'pino'

const silentLogger = pino({ level: 'silent' })

export default {
	name: 'toimg',
	description: 'Convertit un sticker en image PNG (réponds à un sticker avec .toimg)',
	async execute({ sock, msg, jid }) {
		const ctx = msg.message?.extendedTextMessage?.contextInfo
		const quoted = ctx?.quotedMessage

		if (!quoted?.stickerMessage) {
			await sock.sendMessage(jid, { text: '❌ Réponds à un sticker avec .toimg' }, { quoted: msg })
			return
		}

		const stamp = Date.now()
		const tempIn = path.resolve(`./temp_toimg_in_${stamp}.webp`)
		const tempOut = path.resolve(`./temp_toimg_out_${stamp}.png`)

		try {
			const fakeMsg = {
				key: { remoteJid: jid, fromMe: false, id: ctx.stanzaId || msg.key.id, participant: msg.key.participant },
				message: quoted
			}

			const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: silentLogger })
			if (!buffer) throw new Error('Échec du téléchargement du sticker')

			fs.writeFileSync(tempIn, buffer)

			await ffmpeg(tempIn).output(tempOut).run()

			const imageBuffer = fs.readFileSync(tempOut)
			await sock.sendMessage(jid, { image: imageBuffer }, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Impossible de convertir le sticker : ${err.message}` }, { quoted: msg })
		} finally {
			try { if (fs.existsSync(tempIn)) fs.unlinkSync(tempIn) } catch {}
			try { if (fs.existsSync(tempOut)) fs.unlinkSync(tempOut) } catch {}
		}
	}
}
