// commands/lyrics.js
// Recherche les paroles d'une chanson via lyrics.ovh (gratuit, sans clé).
export default {
    name: 'lyrics',
    description: 'Affiche les paroles d\'une chanson (ex: .lyrics Imagine Dragons Believer)',
    async execute({ sock, msg, jid, text }) {
        if (!text?.trim()) {
            await sock.sendMessage(jid, {
                text: 'Usage : .lyrics <artiste> <titre>\nEx : .lyrics Imagine Dragons Believer'
            }, { quoted: msg })
            return
        }

        try {
            const query = text.trim()
            const words = query.split(/\s+/)

            // Stratégie : essayer plusieurs combinaisons artiste/titre
            // 1. Premier mot = artiste, reste = titre
            // 2. Deux premiers mots = artiste, reste = titre
            // 3. Tout = titre, artiste vide
            const attempts = []

            if (words.length >= 2) {
                attempts.push([words[0], words.slice(1).join(' ')])
            }
            if (words.length >= 3) {
                attempts.push([words.slice(0, 2).join(' '), words.slice(2).join(' ')])
            }

            let found = null
            for (const [artist, title] of attempts) {
                const apiUrl = `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`
                const res = await fetch(apiUrl)
                if (res.ok) {
                    const data = await res.json()
                    if (data.lyrics) {
                        found = { artist, title, lyrics: data.lyrics }
                        break
                    }
                }
            }

            if (!found) {
                await sock.sendMessage(jid, {
                    text: `❌ Paroles introuvables pour « ${query} »\nEssaie : .lyrics <artiste> <titre>`
                }, { quoted: msg })
                return
            }

            // Nettoyer et limiter
            const cleanLyrics = found.lyrics.replace(/\r/g, '').trim().slice(0, 2000)
            const truncated = found.lyrics.length > 2000

            const message = [
                `🎵 *${found.title}*`,
                `👤 ${found.artist}`,
                '',
                cleanLyrics,
                truncated ? '\n_(tronqué — trop long pour WhatsApp)_' : ''
            ].join('\n')

            await sock.sendMessage(jid, { text: message }, { quoted: msg })
        } catch (err) {
            console.error('Erreur .lyrics:', err)
            await sock.sendMessage(jid, {
                text: `❌ Erreur : ${err.message}`
            }, { quoted: msg })
        }
    }
}