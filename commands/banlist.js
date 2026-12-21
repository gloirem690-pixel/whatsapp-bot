import { isGroup } from './_group-helper.js'
import { listBans } from '../lib/bans.js'

export default {
    name: 'banlist',
    description: 'Liste les membres bannis du groupe',
    async execute({ sock, msg, jid }) {
        if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
        try {
            const bans = await listBans(jid)
            if (!bans.length) return sock.sendMessage(jid, { text: '📋 Aucun membre banni dans ce groupe.' }, { quoted: msg })

            const lines = [`🚫 *Bannis (${bans.length})*`, '']
            for (const b of bans) {
                const id = b.userJid.split('@')[0]
                const date = b.bannedAt ? new Date(b.bannedAt).toLocaleDateString('fr-FR') : '—'
                lines.push(`• @${id}${b.reason ? ` — _${b.reason}_` : ''} _(le ${date})_`)
            }

            const mentions = bans.map(b => b.userJid)
            await sock.sendMessage(jid, { text: lines.join('\n'), mentions }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
        }
    }
}