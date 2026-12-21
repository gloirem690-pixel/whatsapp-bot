export default {
    name: 'owner',
    description: 'Affiche le contact du propriétaire',
    async execute({ sock, msg, jid }) {
        const number = process.env.PHONE_NUMBER || 'non configuré'
        await sock.sendMessage(
            jid,
            { text: `👤 Propriétaire : wa.me/${number}` },
            { quoted: msg }
        )
    }
}