// commands/gif.js
// Convertit une courte vidéo citée en GIF de bonne qualité (méthode palette,
// deux passes), via le helper toGif de mediaforge.
import { downloadMediaMessage } from '@qadeer-xtech/stablebail'
import { toGif } from 'mediaforge'
import fs from 'node:fs'
import path from 'node:path'
import pino from 'pino'

const silentLogger = pino({ level: 'silent' })
const MAX_SECONDS = 8

export default {
	name: 'gif',
	description: 'Convertit une vidéo (max 8s) en GIF (réponds à une vidéo avec .gif)',
	async execute({ sock, msg, jid }) {
		const ctx = msg.message?.extendedTextMessage?.contextInfo
		const quoted = ctx?.quotedMessage

		if (!quoted?.videoMessage) {
			await sock.sendMessage(jid, { text: '❌ Réponds à une vidéo (max 8s) avec .gif' }, { quoted: msg })
			return
		}

		const stamp = Date.now()
		const tempIn = path.resolve(`./temp_gif_in_${stamp}.mp4`)
		const tempOut = path.resolve(`./temp_gif_out_${stamp}.gif`)

		try {
			const fakeMsg = {
				key: { remoteJid: jid, fromMe: false, id: ctx.stanzaId || msg.key.id, participant: msg.key.participant },
				message: quoted
			}

			const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: silentLogger })
			if (!buffer) throw new Error('Échec du téléchargement de la vidéo')

			fs.writeFileSync(tempIn, buffer)

			await toGif({ input: tempIn, output: tempOut, width: 480, fps: 12, duration: MAX_SECONDS })

			const gifBuffer = fs.readFileSync(tempOut)
			await sock.sendMessage(jid, {
				video: gifBuffer,
				gifPlayback: true,
				caption: '🖼️ Voici ton GIF'
			}, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Impossible de créer le GIF : ${err.message}` }, { quoted: msg })
		} finally {
			try { if (fs.existsSync(tempIn)) fs.unlinkSync(tempIn) } catch {}
			try { if (fs.existsSync(tempOut)) fs.unlinkSync(tempOut) } catch {}
		}
	}
}
