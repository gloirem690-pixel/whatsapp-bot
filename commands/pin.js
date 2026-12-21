// commands/pin.js
// Recherche d'images Pinterest via christus-api.vercel.app
// Adapté du code img.js fourni par l'utilisateur.

export default {
    name: 'pin',
    description: 'Recherche des images Pinterest (ex: .pin hacker setup)',
    async execute({ sock, msg, jid, text }) {
        if (!text?.trim()) {
            await sock.sendMessage(jid, {
                text: '🖼️ Fournis des mots-clés\nExemple : .pin hacker setup'
            }, { quoted: msg })
            return
        }

        const query = text.trim()

        try {
            await sock.sendMessage(jid, {
                text: `🔍 Recherche d'images pour "${query}"...`
            }, { quoted: msg })

            const apiUrl = `https://christus-api.vercel.app/image/Pinterest?query=${encodeURIComponent(query)}&limit=10`

            const response = await fetch(apiUrl, {
                signal: AbortSignal.timeout(15000)
            })

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`)
            }

            const data = await response.json()

            if (
                !data ||
                !data.status ||
                !Array.isArray(data.results) ||
                data.results.length === 0
            ) {
                await sock.sendMessage(jid, {
                    text: '❌ Aucune image trouvée.'
                }, { quoted: msg })
                return
            }

            const images = data.results
                .filter(item =>
                    item.imageUrl &&
                    /\.(jpg|jpeg|png|webp)$/i.test(item.imageUrl)
                )
                .slice(0, 5)

            if (images.length === 0) {
                await sock.sendMessage(jid, {
                    text: '❌ Aucune image valide trouvée.'
                }, { quoted: msg })
                return
            }

            for (const image of images) {
                try {
                    await sock.sendMessage(jid, {
                        image: { url: image.imageUrl },
                        caption:
                            `📷 ${query}\n` +
                            `${image.title && image.title !== 'No title' ? image.title + '\n' : ''}` +
                            `© Digital Crew 243`
                    })

                    // Pause 1s entre chaque image pour éviter le rate-limit
                    await new Promise(r => setTimeout(r, 1000))
                } catch (err) {
                    console.warn('[.pin] Image ignorée:', err.message)
                    continue
                }
            }

            console.log(`[.pin] OK — "${query}" (${images.length} image(s))`)
        } catch (error) {
            console.error('[.pin] Erreur:', error.message)
            await sock.sendMessage(jid, {
                text: '❌ Erreur API Pinterest.'
            }, { quoted: msg })
        }
    }
}