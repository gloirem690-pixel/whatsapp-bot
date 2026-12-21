// commands/welcome.js
import { isGroup, canUseGroupCommand } from './_group-helper.js'
import { setWelcome } from '../lib/groupSettings.js'

export default {
	name: 'welcome',
	description: 'Active/désactive le message de bienvenue (admin). Variables : {user} {group}',
	async execute({ sock, msg, jid, args, text }) {
		if (!isGroup(jid)) return sock.sendMessage(jid, { text: '❌ Commande uniquement en groupe' }, { quoted: msg })
		if (!(await canUseGroupCommand(sock, jid, msg))) return sock.sendMessage(jid, { text: '❌ Admin requis.' }, { quoted: msg })

		const mode = (args[0] || '').toLowerCase()

		if (mode === 'on') {
			const customText = args.slice(1).join(' ')
			await setWelcome(jid, true, customText || null)
			await sock.sendMessage(jid, {
				text: `✅ Bienvenue activée.${customText ? `\nMessage : ${customText}` : '\nMessage par défaut utilisé.'}`
			}, { quoted: msg })
			return
		}

		if (mode === 'off') {
			await setWelcome(jid, false)
			await sock.sendMessage(jid, { text: '✅ Bienvenue désactivée.' }, { quoted: msg })
			return
		}

		await sock.sendMessage(jid, {
			text: 'Usage : .welcome on [message] | .welcome off\nVariables disponibles : {user} {group}\nEx : .welcome on 👋 {user} bienvenue dans {group} !'
		}, { quoted: msg })
	}
}
