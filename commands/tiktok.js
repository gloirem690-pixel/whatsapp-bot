// commands/tiktok.js
// Télécharge une vidéo TikTok sans watermark via tikwm.com (API publique, sans clé).
export default {
    name: 'tiktok',
    description: 'Télécharge une vidéo TikTok sans watermark (ex: .tiktok https://vm.tiktok.com/...)',
    async execute({ sock, msg, jid, text }) {
        if (!text?.trim()) {
            await sock.sendMessage(jid, {
                text: 'Usage : .tiktok <URL TikTok>\nEx : .tiktok https://vm.tiktok.com/xxxxx'
            }, { quoted: msg })
            return
        }

        const url = text.trim()
        if (!/tiktok\.com/i.test(url)) {
            await sock.sendMessage(jid, { text: '❌ URL TikTok invalide' }, { quoted: msg })
            return
        }

        try {
            await sock.sendMessage(jid, { text: '⏳ Téléchargement...' }, { quoted: msg })

            // tikwm.com - API publique, gratuite, sans clé
            const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`
            const res = await fetch(apiUrl)

            if (!res.ok) throw new Error(`HTTP ${res.status}`)
            const data = await res.json()

            if (data.code !== 0 || !data.data) {
                throw new Error(data.msg || 'Vidéo introuvable ou privée')
            }

            // play = sans watermark, wmplay = avec watermark
            const videoUrl = 'https://www.tikwm.com' + (data.data.play || data.data.wmplay)
            const title = data.data.title || 'TikTok'
            const author = data.data.author?.unique_id || 'inconnu'

            // Vérifier la taille si disponible
            const sizeBytes = data.data.size || 0
            if (sizeBytes > 50 * 1024 * 1024) {
                throw new Error('Vidéo trop volumineuse (> 50 Mo)')
            }

            await sock.sendMessage(jid, {
                video: { url: videoUrl },
                caption: `🎵 ${title.slice(0, 100)}\n👤 @${author}`
            }, { quoted: msg })
        } catch (err) {
            console.error('Erreur .tiktok:', err)
            await sock.sendMessage(jid, {
                text: `❌ Échec : ${err.message}`
            }, { quoted: msg })
        }
    }
}