import { isGroup, canUseGroupCommand } from './_group-helper.js'

export default {
    name: 'setdesc',
    description: 'Change la description du groupe (ex: .setdesc Bienvenue)',
    async execute({ sock, msg, jid, text }) {
        if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
        if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })
        if (!text?.trim()) return sock.sendMessage(jid, { text: 'Usage : .setdesc <nouvelle description>' }, { quoted: msg })
        try {
            await sock.groupUpdateDescription(jid, text.trim())
            await sock.sendMessage(jid, { text: '✅ Description du groupe mise à jour.' }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
        }
    }
}