// commands/imagine.js
const POLLINATIONS_BASE = 'https://image.pollinations.ai/prompt'

export default {
    name: 'imagine',
    description: 'Génère une image à partir d\'un texte (ex: .imagine un chat dans l\'espace)',
    async execute({ sock, msg, jid, text }) {
        if (!text?.trim()) {
            await sock.sendMessage(jid, {
                text: 'Usage : .imagine <description>\nEx : .imagine un coucher de soleil sur Kinshasa'
            }, { quoted: msg })
            return
        }

        try {
            // Construction de l'URL (prompt encodé + modèle flux par défaut)
            const prompt = encodeURIComponent(text.trim())
            const url = `${POLLINATIONS_BASE}/${prompt}?model=flux&width=1024&height=1024&nologo=true`

            const res = await fetch(url)

            if (!res.ok) {
                throw new Error(`Pollinations HTTP ${res.status}`)
            }

            const buffer = Buffer.from(await res.arrayBuffer())

            await sock.sendMessage(jid, {
                image: buffer,
                caption: `🎨 _${text.trim().slice(0, 100)}_`
            }, { quoted: msg })
        } catch (err) {
            console.error('Erreur .imagine:', err)
            await sock.sendMessage(jid, {
                text: `❌ Impossible de générer l'image : ${err.message}`
            }, { quoted: msg })
        }
    }
}