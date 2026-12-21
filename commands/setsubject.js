import { isGroup, canUseGroupCommand } from './_group-helper.js'

export default {
    name: 'setsubject',
    description: 'Change le nom du groupe (ex: .setsubject Mon Groupe)',
    async execute({ sock, msg, jid, text }) {
        if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
        if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })
        if (!text?.trim()) return sock.sendMessage(jid, { text: 'Usage : .setsubject <nouveau nom>' }, { quoted: msg })
        try {
            await sock.groupUpdateSubject(jid, text.trim())
            await sock.sendMessage(jid, { text: `✅ Nom du groupe changé en : *${text.trim()}*` }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
        }
    }
}