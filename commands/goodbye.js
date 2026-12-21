// commands/goodbye.js
import { isGroup, canUseGroupCommand } from './_group-helper.js'
import { setGoodbye } from '../lib/groupSettings.js'

export default {
	name: 'goodbye',
	description: 'Active/désactive le message au revoir (admin). Variables : {user} {group}',
	async execute({ sock, msg, jid, args }) {
		if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
		if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })

		const mode = (args[0] || '').toLowerCase()

		if (mode === 'on') {
			const customText = args.slice(1).join(' ')
			await setGoodbye(jid, true, customText || null)
			await sock.sendMessage(jid, {
				text: `✅ Au revoir activé.${customText ? `\nMessage : ${customText}` : '\nMessage par défaut utilisé.'}`
			}, { quoted: msg })
			return
		}

		if (mode === 'off') {
			await setGoodbye(jid, false)
			await sock.sendMessage(jid, { text: '✅ Au revoir désactivé.' }, { quoted: msg })
			return
		}

		await sock.sendMessage(jid, {
			text: 'Usage : .goodbye on [message] | .goodbye off\nVariables disponibles : {user} {group}\nEx : .goodbye on 👋 {user} a quitté {group}.'
		}, { quoted: msg })
	}
}
