import { isGroup, canUseGroupCommand } from './_group-helper.js'

export default {
    name: 'lock',
    description: 'Verrouille les paramètres du groupe (nom, photo, description)',
    async execute({ sock, msg, jid }) {
        if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
        if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })
        try {
            await sock.groupSettingUpdate(jid, 'locked')
            await sock.sendMessage(jid, { text: '🔒 Paramètres du groupe verrouillés (admins uniquement).' }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
        }
    }
}