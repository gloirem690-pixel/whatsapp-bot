// commands/tts.js
import { EdgeTTS } from 'edge-tts-universal'

const VOIX_FR = {
    homme: 'fr-FR-HenriNeural',
    femme: 'fr-FR-DeniseNeural',
    'homme-ca': 'fr-CA-SylvainNeural',
    'femme-ca': 'fr-CA-SylvieNeural'
}

export default {
    name: 'tts',
    description: 'Transforme un texte en audio (ex: .tts Bonjour le monde)',
    async execute({ sock, msg, jid, text, args }) {
        if (!text?.trim()) {
            await sock.sendMessage(jid, {
                text: 'Usage : .tts [voix] <texte>\nEx : .tts Bonjour\nVoix : homme, femme, homme-ca, femme-ca'
            }, { quoted: msg })
            return
        }

        let voice = VOIX_FR.femme
        let texte = text

        const premierMot = args[0]?.toLowerCase()
        if (premierMot && VOIX_FR[premierMot]) {
            voice = VOIX_FR[premierMot]
            texte = args.slice(1).join(' ')
        }

        if (!texte.trim()) {
            await sock.sendMessage(jid, { text: '❌ Aucun texte à synthétiser.' }, { quoted: msg })
            return
        }

        try {
            const tts = new EdgeTTS(texte, voice)
            const result = await tts.synthesize()

            // ✅ Conversion correcte : result.audio est un Blob
            const audioBuffer = Buffer.from(await result.audio.arrayBuffer())

            await sock.sendMessage(jid, {
                audio: audioBuffer,
                mimetype: 'audio/mpeg',
                ptt: false
            }, { quoted: msg })
        } catch (err) {
            console.error('Erreur .tts:', err)
            await sock.sendMessage(jid, {
                text: `❌ Impossible de générer l'audio : ${err.message}`
            }, { quoted: msg })
        }
    }
}