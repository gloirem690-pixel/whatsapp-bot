export default {
    name: 'qrcode',
    description: 'Génère un QR code (ex: .qrcode https://exemple.com)',
    async execute({ sock, msg, jid, text }) {
        if (!text) {
            await sock.sendMessage(jid, {
                text: 'Usage : .qrcode <texte ou url>'
            }, { quoted: msg })
            return
        }

        try {
            const url =
                `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=` +
                encodeURIComponent(text)

            const res = await fetch(url)
            if (!res.ok) throw new Error(`HTTP ${res.status}`)

            const buffer = Buffer.from(await res.arrayBuffer())

            await sock.sendMessage(jid, {
                image: buffer,
                caption: '📱 QR code généré'
            }, { quoted: msg })
        } catch (err) {
            await sock.sendMessage(jid, {
                text: `❌ Impossible de générer le QR code : ${err.message}`
            }, { quoted: msg })
        }
    }
}