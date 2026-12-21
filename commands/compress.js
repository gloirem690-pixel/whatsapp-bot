// commands/compress.js
// Recompresse une vidéo citée (bitrate/résolution réduits) pour obtenir un
// fichier plus léger, utile avant un envoi ou un partage.
import { downloadMediaMessage } from '@qadeer-xtech/stablebail'
import { ffmpeg } from 'mediaforge'
import fs from 'node:fs'
import path from 'node:path'
import pino from 'pino'

const silentLogger = pino({ level: 'silent' })

export default {
	name: 'compress',
	description: 'Compresse une vidéo pour réduire sa taille (réponds à une vidéo avec .compress)',
	async execute({ sock, msg, jid }) {
		const ctx = msg.message?.extendedTextMessage?.contextInfo
		const quoted = ctx?.quotedMessage

		if (!quoted?.videoMessage) {
			await sock.sendMessage(jid, { text: '❌ Réponds à une vidéo avec .compress' }, { quoted: msg })
			return
		}

		const stamp = Date.now()
		const tempIn = path.resolve(`./temp_compress_in_${stamp}.mp4`)
		const tempOut = path.resolve(`./temp_compress_out_${stamp}.mp4`)

		try {
			const fakeMsg = {
				key: { remoteJid: jid, fromMe: false, id: ctx.stanzaId || msg.key.id, participant: msg.key.participant },
				message: quoted
			}

			const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: silentLogger })
			if (!buffer) throw new Error('Échec du téléchargement de la vidéo')

			const originalSize = buffer.length
			fs.writeFileSync(tempIn, buffer)

			await ffmpeg(tempIn)
				.output(tempOut)
				.videoCodec('libx264')
				.crf(32)
				.videoFilter('scale=640:-2')
				.audioCodec('aac')
				.audioBitrate('96k')
				.addOutputOption('-preset', 'fast', '-movflags', '+faststart')
				.run()

			const compressedBuffer = fs.readFileSync(tempOut)
			const ratio = Math.round((1 - compressedBuffer.length / originalSize) * 100)

			await sock.sendMessage(jid, {
				video: compressedBuffer,
				caption: `📉 Compressée : ${(originalSize / 1024 / 1024).toFixed(1)} Mo → ${(compressedBuffer.length / 1024 / 1024).toFixed(1)} Mo (${ratio > 0 ? `-${ratio}%` : 'taille quasi inchangée'})`
			}, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ Impossible de compresser la vidéo : ${err.message}` }, { quoted: msg })
		} finally {
			try { if (fs.existsSync(tempIn)) fs.unlinkSync(tempIn) } catch {}
			try { if (fs.existsSync(tempOut)) fs.unlinkSync(tempOut) } catch {}
		}
	}
}
