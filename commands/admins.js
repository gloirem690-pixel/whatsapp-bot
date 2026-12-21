import { isGroup } from './_group-helper.js'

export default {
    name: 'admins',
    description: 'Liste tous les administrateurs du groupe',
    async execute({ sock, msg, jid }) {
        if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
        try {
            const meta = await sock.groupMetadata(jid)
            const admins = meta.participants.filter(p => p.admin === 'admin' || p.admin === 'superadmin')

            const lines = [`🛡️ *Administrateurs (${admins.length})*`, '']
            for (const a of admins) {
                const tag = a.admin === 'superadmin' ? '👑' : '🛡️'
                const id = (a.phoneNumber || a.id || '').split('@')[0]
                lines.push(`${tag} @${id}`)
            }

            const mentions = admins.map(a => a.id)
            await sock.sendMessage(jid, { text: lines.join('\n'), mentions }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
        }
    }
}