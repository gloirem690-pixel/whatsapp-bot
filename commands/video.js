// commands/video.js
// Télécharge une vidéo YouTube en MP4 via yt-dlp-exec (approche DownloaderX).
//
// Dépendances : yt-dlp-exec (binaire yt-dlp dans le PATH), ffmpeg (pour le merge audio+vidéo)
// Limites : 10 min max, 50 Mo max (limites WhatsApp)

import ytdlpExec from 'yt-dlp-exec'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

const MAX_DURATION_SEC = 600              // 10 minutes
const MAX_SIZE_BYTES = 50 * 1024 * 1024   // 50 Mo
const EXEC_TIMEOUT_MS = 300_000           // 5 minutes max

// ---------- Helpers ----------

function sanitize(name) {
    return (name || 'video')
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
    name: 'video',
    description: 'Télécharge une vidéo YouTube en MP4 (ex: .video Imagine Dragons Believer ou .video <URL>)',
    async execute({ sock, msg, jid, text }) {
        if (!text?.trim()) {
            await sock.sendMessage(jid, {
                text: [
                    '🎬 *Usage de .video*',
                    '',
                    '• `.video <titre>` — recherche YouTube',
                    '• `.video <URL YouTube>` — téléchargement direct',
                    '',
                    'Exemples :',
                    '• `.video Imagine Dragons Believer`',
                    '• `.video https://youtu.be/xxxxx`',
                    '',
                    '⚠️ Limites : 10 min max, 50 Mo max',
                    'Pour l\'audio seul, utilise `.music`'
                ].join('\n')
            }, { quoted: msg })
            return
        }

        const input = text.trim()
        const query = buildQuery(input)
        const tmpFile = path.join(os.tmpdir(), `video-${Date.now()}.mp4`)

        try {
            // 1. Annonce
            const label = isUrl(input) ? 'Analyse de l\'URL' : `Recherche de « ${input} »`
            await sock.sendMessage(jid, { text: `🔎 ${label}...` }, { quoted: msg })

            console.log('[.video] Requête yt-dlp :', query)

            // 2. Téléchargement vidéo en MP4
            //    yt-dlp gère la recherche, le téléchargement et le merge audio+vidéo via ffmpeg.
            //    Format : "bestvideo[height<=720]+bestaudio/best[height<=720]"
            //    pour limiter la résolution (et donc la taille) tout en gardant une bonne qualité.
            await Promise.race([
                ytdlpExec(query, {
                    format: 'bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=720]+bestaudio/best[height<=720]/best',
                    mergeOutputFormat: 'mp4',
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
                throw new Error('Fichier MP4 non généré par yt-dlp')
            }

            const stats = fs.statSync(tmpFile)

            // 4. Vérifier la taille
            if (stats.size > MAX_SIZE_BYTES) {
                fs.unlinkSync(tmpFile)
                throw new Error(`Fichier trop volumineux (${(stats.size / 1024 / 1024).toFixed(1)} Mo > 50 Mo)`)
            }

            if (stats.size < 50_000) {
                fs.unlinkSync(tmpFile)
                throw new Error('Fichier vidéo vide ou corrompu')
            }

            // 5. Envoyer la vidéo
            await sock.sendMessage(jid, { text: '📤 Envoi de la vidéo...' }, { quoted: msg })

            const videoBuffer = fs.readFileSync(tmpFile)
            const fileName = `${sanitize(input)}.mp4`

            await sock.sendMessage(jid, {
                video: videoBuffer,
                mimetype: 'video/mp4',
                fileName,
                caption: `🎬 _${input.slice(0, 100)}_`
            }, { quoted: msg })

            console.log(`[.video] OK — "${input}" (${(videoBuffer.length / 1024 / 1024).toFixed(2)} Mo)`)

            // 6. Nettoyage
            fs.unlinkSync(tmpFile)
        } catch (err) {
            console.error('[.video] Erreur :', err)
            console.error('[.video] Stack :', err.stack)

            try { if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile) } catch {}

            // Message utilisateur selon le type d'erreur
            let userMsg = `❌ Échec : ${err.message}`

            const errStr = String(err.message || err)

            if (/private|unavailable|age[- ]restricted/i.test(errStr)) {
                userMsg = '❌ Vidéo privée, supprimée ou à restriction d\'âge.'
            } else if (/timeout/i.test(errStr)) {
                userMsg = '❌ Délai dépassé (vidéo trop longue ou serveur YouTube lent).'
            } else if (/too large|50M|volumineux|max-filesize/i.test(errStr)) {
                userMsg = '❌ Vidéo trop volumineuse (> 50 Mo). Essaie une vidéo plus courte ou utilise `.music` pour l\'audio.'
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