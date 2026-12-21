import { isGroup, botIsAdmin } from './_group-helper.js'

export default {
    name: 'add',
    description: 'Ajoute un membre au groupe (admin requis, ex: .add 243812345678)',
    async execute({ sock, msg, jid, args }) {
        if (!isGroup(jid)) {
            await sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
            return
        }

        if (!(await botIsAdmin(sock, jid))) {
            await sock.sendMessage(jid, { text: '❌ Le bot doit être admin' }, { quoted: msg })
            return
        }

        const digits = (args[0] || '').replace(/\D/g, '')
        if (digits.length < 8) {
            await sock.sendMessage(jid, {
                text: 'Usage : .add <numéro>\nEx : .add 243812345678'
            }, { quoted: msg })
            return
        }

        const target = `${digits}@s.whatsapp.net`

        try {
            await sock.groupParticipantsUpdate(jid, [target], 'add')
            await sock.sendMessage(jid, {
                text: `✅ ${digits} ajouté au groupe`
            }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, {
                text: `❌ Échec de l'ajout : ${err.message}`
            }, { quoted: msg })
        }
    }
}