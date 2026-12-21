import { isGroup, canUseGroupCommand } from './_group-helper.js'
import { downloadMediaMessage } from '@qadeer-xtech/stablebail'
import pino from 'pino'

const silentLogger = pino({ level: 'silent' })

export default {
    name: 'setpp',
    description: 'Change la photo du groupe (réponds à une image avec .setpp)',
    async execute({ sock, msg, jid }) {
        if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
        if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })

        const ctx = msg.message?.extendedTextMessage?.contextInfo
        const quoted = ctx?.quotedMessage

        if (!quoted?.imageMessage) {
            return sock.sendMessage(jid, { text: '❌ Réponds à une image avec .setpp' }, { quoted: msg })
        }

        try {
            const fakeMsg = {
                key: {
                    remoteJid: jid,
                    fromMe: false,
                    id: ctx.stanzaId || msg.key.id,
                    participant: msg.key.participant
                },
                message: quoted
            }
            const buffer = await downloadMediaMessage(fakeMsg, 'buffer', {}, { logger: silentLogger })
            await sock.updateProfilePicture(jid, buffer)
            await sock.sendMessage(jid, { text: '✅ Photo du groupe mise à jour.' }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, { text: `❌ Échec : ${err.message}` }, { quoted: msg })
        }
    }
}