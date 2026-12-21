export default {
	name: 'info',
	description: 'Affiche les informations techniques du bot',
	async execute({ sock, msg, jid }) {
		const text = [
			'ℹ️ *Informations du bot*',
			'',
			'• Runtime : Node.js 20 LTS (ESM)',
			'• Bibliotheque WhatsApp : @qadeer-xtech/stablebail (fork Baileys 7.2.3)',
			"• Authentification : code d'appairage (pairing code)",
			'• Stockage de session : MongoDB Atlas',
			'• Hebergement : Render (plan gratuit)'
		].join('\n')

		await sock.sendMessage(jid, { text }, { quoted: msg })
	}
}
