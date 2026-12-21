export default {
    name: 'tagall',
    description: 'Mentionne tous les membres du groupe (groupes uniquement)',
    async execute({ sock, msg, jid, text }) {
        if (!jid.endsWith('@g.us')) {
            await sock.sendMessage(
                jid,
                { text: '❌ Commande uniquement en groupe' },
                { quoted: msg }
            )
            return
        }
        const metadata = await sock.groupMetadata(jid)
        const mentions = metadata.participants.map(p => p.id)
        const tagList = metadata.participants
            .map(p => `@${p.id.split('@')[0]}`)
            .join('\n')
        const header = text ? `📢 *${text}*\n\n` : '📢 *Annonce*\n\n'
        await sock.sendMessage(
            jid,
            { text: header + tagList, mentions },
            { quoted: msg }
        )
    }
}