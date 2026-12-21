export default {
    name: 'ping',
    description: 'Teste la latence du bot',
    async execute({ sock, msg, jid }) {
        const start = Date.now()

        const sent = await sock.sendMessage(jid, { text: '🏓 pong...' }, { quoted: msg })

        const latency = Date.now() - start

        await sock.sendMessage(jid, {
            text: `🏓 pong\n⏱️ Latence : ${latency} ms`
        }, { quoted: sent })
    }
}