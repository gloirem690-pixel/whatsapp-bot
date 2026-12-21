// commands/toaudio.js
import { downloadMediaMessage } from '@qadeer-xtech/stablebail'
import { ffmpeg } from 'mediaforge'
import fs from 'node:fs'
import path from 'node:path'
import pino from 'pino'

const silentLogger = pino({ level: 'silent' })

export default {
    name: 'toaudio',
    description: 'Convertit une vidéo en audio (réponds à une vidéo avec .toaudio)',
    async execute({ sock, msg, jid }) {
        const ctx = msg.message?.extendedTextMessage?.contextInfo
        const quoted = ctx?.quotedMessage

        if (!quoted?.videoMessage) {
            await sock.sendMessage(jid, {
                text: '❌ Réponds à une vidéo avec .toaudio'
            }, { quoted: msg })
            return
        }

        const tempVideo = path.resolve(`./temp_toaudio_${Date.now()}.mp4`)
        const tempAudio = path.resolve(`./temp_toaudio_${Date.now()}.mp3`)

        try {
            // 1. Télécharger la vidéo citée
            const fakeMsg = {
                key: {
                    remoteJid: jid,
                    fromMe: false,
                    id: ctx.stanzaId || msg.key.id,
                    participant: msg.key.participant
                },
                message: quoted
            }

            const videoBuffer = await downloadMediaMessage(
                fakeMsg,
                'buffer',
                {},
                { logger: silentLogger }
            )

            if (!videoBuffer) {
                throw new Error('Échec du téléchargement de la vidéo')
            }

            // 2. Écrire la vidéo dans un fichier temporaire
            fs.writeFileSync(tempVideo, videoBuffer)

            // 3. Extraire l'audio avec FFmpeg (via mediaforge)
            await ffmpeg(tempVideo)
                .output(tempAudio)
                .noVideo()
                .audioCodec('libmp3lame')
                .audioBitrate('192k')
                .run()

            // 4. Lire le fichier audio généré
            const audioBuffer = fs.readFileSync(tempAudio)

            // 5. Envoyer l'audio
            await sock.sendMessage(jid, {
                audio: audioBuffer,
                mimetype: 'audio/mpeg'
            }, { quoted: msg })
        } catch (err) {
            console.error('Erreur .toaudio:', err)
            await sock.sendMessage(jid, {
                text: `❌ Impossible de convertir la vidéo : ${err.message}`
            }, { quoted: msg })
        } finally {
            // Nettoyage des fichiers temporaires
            try { if (fs.existsSync(tempVideo)) fs.unlinkSync(tempVideo) } catch {}
            try { if (fs.existsSync(tempAudio)) fs.unlinkSync(tempAudio) } catch {}
        }
    }
}