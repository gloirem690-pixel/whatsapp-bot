export default {
    name: 'short',
    description: 'Raccourcit une URL (ex: .short https://exemple.com/page)',
    async execute({ sock, msg, jid, text }) {
        if (!text) {
            await sock.sendMessage(jid, {
                text: 'Usage : .short <url>'
            }, { quoted: msg })
            return
        }

        // Vérification basique du format URL
        if (!/^https?:\/\//i.test(text)) {
            await sock.sendMessage(jid, {
                text: '❌ L\'URL doit commencer par http:// ou https://'
            }, { quoted: msg })
            return
        }

        try {
            const url = `https://is.gd/create.php?format=simple&url=${encodeURIComponent(text)}`
            const res = await fetch(url)
            const short = (await res.text()).trim()

            if (!res.ok || short.startsWith('Error')) {
                throw new Error(short || `HTTP ${res.status}`)
            }

            await sock.sendMessage(jid, {
                text: `🔗 ${short}`
            }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, {
                text: `❌ Impossible de raccourcir l'URL : ${err.message}`
            }, { quoted: msg })
        }
    }
}