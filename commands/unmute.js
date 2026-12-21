import { isGroup, canUseGroupCommand } from './_group-helper.js'

export default {
    name: 'unmute',
    description: 'Désactive le mode annonce (tout le monde peut écrire)',
    async execute({ sock, msg, jid }) {
        if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
        if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })
        try {
            await sock.groupSettingUpdate(jid, 'not_announcement')
            await sock.sendMessage(jid, { text: '🔊 Mode annonce désactivé. Tout le monde peut écrire.' }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
        }
    }
}