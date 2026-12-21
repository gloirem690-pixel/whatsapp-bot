import { isGroup } from './_group-helper.js'

export default {
    name: 'members',
    description: 'Liste tous les membres du groupe avec leur statut',
    async execute({ sock, msg, jid }) {
        if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
        try {
            const meta = await sock.groupMetadata(jid)
            const lines = [`👥 *Membres (${meta.participants.length})*`, '']

            for (const p of meta.participants) {
                const role = p.admin === 'superadmin' ? '👑' : p.admin === 'admin' ? '🛡️' : '👤'
                const id = (p.phoneNumber || p.id || '').split('@')[0]
                lines.push(`${role} @${id}`)
            }

            const mentions = meta.participants.map(p => p.id)
            await sock.sendMessage(jid, { text: lines.join('\n'), mentions }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
        }
    }
}