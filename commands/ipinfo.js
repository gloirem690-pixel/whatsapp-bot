export default {
    name: 'ipinfo',
    description: 'Infos sur une adresse IP (ex: .ipinfo 8.8.8.8)',
    async execute({ sock, msg, jid, args }) {
        const ip = args[0]

        try {
            const url = ip
                ? `https://ipapi.co/${encodeURIComponent(ip)}/json/`
                : 'https://ipapi.co/json/'

            const res = await fetch(url)
            if (!res.ok) throw new Error(`HTTP ${res.status}`)

            const data = await res.json()

            if (data.error) {
                await sock.sendMessage(jid, {
                    text: `❌ ${data.reason || 'IP invalide'}`
                }, { quoted: msg })
                return
            }

            const lines = [
                `🌐 *IP :* ${data.ip || 'inconnue'}`,
                `📍 *Pays :* ${data.country_name || '—'} (${data.country_code || '—'})`,
                `🏙️ *Région :* ${data.region || '—'}`,
                `🏘️ *Ville :* ${data.city || '—'}`,
                `📡 *FAI :* ${data.org || '—'}`,
                `🕐 *Fuseau :* ${data.timezone || '—'}`
            ]

            await sock.sendMessage(jid, {
                text: lines.join('\n')
            }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, {
                text: `❌ Impossible de récupérer les infos : ${err.message}`
            }, { quoted: msg })
        }
    }
}