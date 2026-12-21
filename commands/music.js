// commands/music.js
// Télécharge une musique YouTube en MP3 via yt-dlp-exec (approche DownloaderX).
//
// Dépendances : yt-dlp-exec (binaire yt-dlp dans le PATH), ffmpeg (pour MP3)
// Limites : 10 min max, 50 Mo max

import ytdlpExec from 'yt-dlp-exec'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

const MAX_DURATION_SEC = 600              // 10 minutes
const MAX_SIZE_BYTES = 50 * 1024 * 1024   // 50 Mo
const EXEC_TIMEOUT_MS = 180_000           // 3 minutes max

// ---------- Helpers ----------

function sanitize(name) {
    return (name || 'music')
        .replace(/[\\/:*?"<>|]/g, '_')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 60)
}

function isUrl(text) {
    return /^https?:\/\//i.test(text)
}

/**
 * Construit la requête pour yt-dlp :
 *  - URL directe → telle quelle
 *  - titre → "ytsearch1:titre" (recherche YouTube, premier résultat)
 */
function buildQuery(input) {
    return isUrl(input) ? input : `ytsearch1:${input}`
}

// ---------- Commande ----------

export default {
    name: 'music',
    description: 'Télécharge une musique YouTube en MP3 (ex: .music Imagine Dragons Believer ou .music <URL>)',
    async execute({ sock, msg, jid, text }) {
        if (!text?.trim()) {
            await sock.sendMessage(jid, {
                text: [
                    '🎵 *Usage de .music*',
                    '',
                    '• `.music <artiste> <titre>` — recherche YouTube',
                    '• `.music <URL YouTube>` — téléchargement direct',
                    '',
                    'Exemples :',
                    '• `.music Imagine Dragons Believer`',
                    '• `.music https://youtu.be/xxxxx`',
                    '',
                    '⚠️ Limites : 10 min max, 50 Mo max'
                ].join('\n')
            }, { quoted: msg })
            return
        }

        const input = text.trim()
        const query = buildQuery(input)
        const tmpFile = path.join(os.tmpdir(), `music-${Date.now()}.mp3`)

        try {
            // 1. Annonce
            const label = isUrl(input) ? 'Analyse de l\'URL' : `Recherche de « ${input} »`
            await sock.sendMessage(jid, { text: `🔎 ${label}...` }, { quoted: msg })

            console.log('[.music] Requête yt-dlp :', query)

            // 2. Téléchargement + extraction audio en MP3
            //    yt-dlp gère lui-même la recherche, le téléchargement et la conversion
            //    via ffmpeg (extractAudio).
            const result = await Promise.race([
                ytdlpExec(query, {
                    extractAudio: true,
                    audioFormat: 'mp3',
                    audioQuality: '128K',
                    output: tmpFile,
                    noPlaylist: true,
                    maxFilesize: '50M',
                    retries: 3,
                    socketTimeout: 30,
                    noWarnings: true,
                    noCallHome: true,
                    noCheckCertificates: true,
                    preferFreeFormats: true,
                    addHeader: [
                        'referer:youtube.com',
                        'user-agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                    ]
                }),
                new Promise((_, reject) =>
                    setTimeout(() => reject(new Error(`Timeout après ${EXEC_TIMEOUT_MS / 1000}s`)), EXEC_TIMEOUT_MS)
                )
            ])

            // 3. Vérifier que le fichier existe
            if (!fs.existsSync(tmpFile)) {
                throw new Error('Fichier MP3 non généré par yt-dlp')
            }

            const stats = fs.statSync(tmpFile)

            // 4. Vérifier la taille
            if (stats.size > MAX_SIZE_BYTES) {
                fs.unlinkSync(tmpFile)
                throw new Error(`Fichier trop volumineux (${(stats.size / 1024 / 1024).toFixed(1)} Mo > 50 Mo)`)
            }

            if (stats.size < 10_000) {
                fs.unlinkSync(tmpFile)
                throw new Error('Fichier audio vide ou corrompu')
            }

            // 5. Envoyer l'audio
            const audioBuffer = fs.readFileSync(tmpFile)

            // Nom du fichier : on utilise l'input ou le titre si on peut l'extraire
            const fileName = `${sanitize(input)}.mp3`

            await sock.sendMessage(jid, {
                audio: audioBuffer,
                mimetype: 'audio/mpeg',
                fileName
            }, { quoted: msg })

            console.log(`[.music] OK — "${input}" (${(audioBuffer.length / 1024 / 1024).toFixed(2)} Mo)`)

            // 6. Nettoyage
            fs.unlinkSync(tmpFile)
        } catch (err) {
            console.error('[.music] Erreur :', err)
            console.error('[.music] Stack :', err.stack)

            // Nettoyage du fichier temporaire si présent
            try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile) } catch {}

            // Message utilisateur selon le type d'erreur
            let userMsg = `❌ Échec : ${err.message}`

            const errStr = String(err.message || err)

            if (/private|unavailable|age[- ]restricted/i.test(errStr)) {
                userMsg = '❌ Vidéo privée, supprimée ou à restriction d\'âge.'
            } else if (/timeout/i.test(errStr)) {
                userMsg = '❌ Délai dépassé (vidéo trop longue ou serveur YouTube lent).'
            } else if (/too large|50M|volumineux/i.test(errStr)) {
                userMsg = '❌ Fichier trop volumineux (> 50 Mo). Essaie une chanson plus courte.'
            } else if (/sign in|not a bot|429|confirm you/i.test(errStr)) {
                userMsg = '❌ YouTube bloque temporairement les téléchargements. Réessaie dans quelques minutes.'
            } else if (/ffmpeg|ffprobe/i.test(errStr)) {
                userMsg = '❌ ffmpeg introuvable. Vérifie qu\'il est installé et dans le PATH.'
            } else if (/yt-dlp/i.test(errStr)) {
                userMsg = '❌ yt-dlp introuvable. Vérifie qu\'il est installé et dans le PATH.'
            } else if (/404|not found/i.test(errStr)) {
                userMsg = '❌ Vidéo introuvable (URL invalide ou vidéo supprimée).'
            } else if (/no video|empty/i.test(errStr)) {
                userMsg = '❌ Aucun résultat pour cette recherche.'
            }

            await sock.sendMessage(jid, { text: userMsg }, { quoted: msg })
        }
    }
}