function formatUptime(totalSeconds) {
    const days = Math.floor(totalSeconds / 86400)
    const hours = Math.floor((totalSeconds % 86400) / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = Math.floor(totalSeconds % 60)

    const parts = []
    if (days) parts.push(`${days}j`)
    if (hours) parts.push(`${hours}h`)
    if (minutes) parts.push(`${minutes}m`)
    parts.push(`${seconds}s`)

    return parts.join(' ')
}

export default {
    name: 'uptime',
    description: 'Depuis combien de temps le bot tourne',
    async execute({ sock, msg, jid }) {
        const uptime = formatUptime(process.uptime())
        await sock.sendMessage(jid, {
            text: `⏱️ Le bot tourne depuis : ${uptime}`
        }, { quoted: msg })
    }
}