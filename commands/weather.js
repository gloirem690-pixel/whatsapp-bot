export default {
    name: 'weather',
    description: 'Météo actuelle d\'une ville (ex: .weather Kinshasa)',
    async execute({ sock, msg, jid, text }) {
        if (!text) {
            await sock.sendMessage(jid, {
                text: 'Usage : .weather <ville>\nEx : .weather Kinshasa'
            }, { quoted: msg })
            return
        }

        try {
            const url = `https://wttr.in/${encodeURIComponent(text)}?format=3`
            const res = await fetch(url, {
                headers: { 'User-Agent': 'curl/8.0' } // wttr.in exige un User-Agent
            })

            if (!res.ok) throw new Error(`HTTP ${res.status}`)

            const data = (await res.text()).trim()
            if (!data || data.includes('Unknown location')) {
                await sock.sendMessage(jid, {
                    text: `❌ Ville introuvable : ${text}`
                }, { quoted: msg })
                return
            }

            await sock.sendMessage(jid, { text: `🌤️ ${data}` }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, {
                text: `❌ Impossible de récupérer la météo : ${err.message}`
            }, { quoted: msg })
        }
    }
}