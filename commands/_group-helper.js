// commands/_group-helper.js
// Fichier utilitaire — n'exporte pas de commande, donc ignoré par le handler.
// Fournit : isGroup, getTarget, resolveToLid, botIsAdmin, senderIsAdmin, senderIsOwner, canUseGroupCommand.

export function isGroup(jid) {
    return typeof jid === 'string' && jid.endsWith('@g.us')
}

export function getTarget(msg, args) {
    const ctx = msg.message?.extendedTextMessage?.contextInfo
    if (ctx?.mentionedJid?.length) return ctx.mentionedJid[0]
    if (ctx?.participant) return ctx.participant
    if (args?.[0]) {
        const digits = String(args[0]).replace(/\D/g, '')
        if (digits.length >= 8) return `${digits}@s.whatsapp.net`
    }
    return null
}

export async function resolveToLid(sock, targetJid) {
    if (!targetJid) return null
    if (targetJid.endsWith('@lid')) return targetJid

    try {
        if (typeof sock.findUserId === 'function') {
            const ids = await sock.findUserId(targetJid.split('@')[0])
            if (ids?.lid) return ids.lid
        }
    } catch (err) {
        console.log('DEBUG resolveToLid findUserId échoué:', err.message)
    }

    try {
        const mapping = sock.signalRepository?.lidMapping
        if (mapping?.getLIDForPN) {
            const lid = await mapping.getLIDForPN(targetJid)
            if (lid) return lid
        }
    } catch (err) {
        console.log('DEBUG resolveToLid getLIDForPN échoué:', err.message)
    }

    return targetJid
}

export async function botIsAdmin(sock, jid) {
    try {
        const meta = await sock.groupMetadata(jid)
        const botPhoneJid = sock.user.id.split(':')[0] + '@s.whatsapp.net'
        const botLidJid = sock.user.lid ? sock.user.lid.split(':')[0] + '@lid' : null

        const me = meta.participants.find(p =>
            p.id === botPhoneJid ||
            p.phoneNumber === botPhoneJid ||
            (botLidJid && p.id === botLidJid) ||
            (p.id && p.id.split(':')[0] === botPhoneJid.split('@')[0]) ||
            (botLidJid && p.id && p.id.split(':')[0] === botLidJid.split('@')[0])
        )

        if (!me) return false
        return me.admin === 'admin' || me.admin === 'superadmin' ||
               me.isAdmin === true || me.isSuperAdmin === true
    } catch (err) {
        console.log('DEBUG botIsAdmin erreur:', err.message)
        return false
    }
}

export async function senderIsAdmin(sock, groupJid, senderJid) {
    if (!senderJid) return false
    try {
        const meta = await sock.groupMetadata(groupJid)
        const senderBase = senderJid.split(':')[0]
        const participant = meta.participants.find(p =>
            p.id === senderJid ||
            p.phoneNumber === senderJid ||
            (p.id && p.id.split(':')[0] === senderBase)
        )
        if (!participant) return false
        return participant.admin === 'admin' || participant.admin === 'superadmin' ||
               participant.isAdmin === true || participant.isSuperAdmin === true
    } catch (err) {
        console.log('DEBUG senderIsAdmin erreur:', err.message)
        return false
    }
}

export function senderIsOwner(msg) {
    return msg.key.fromMe === true
}

/**
 * Autorisation combinée : owner OU admin du groupe.
 * C'est ce que toutes les commandes de groupe doivent utiliser.
 */
export async function canUseGroupCommand(sock, jid, msg) {
    if (senderIsOwner(msg)) return true
    const sender = msg.key.participant
    return await senderIsAdmin(sock, jid, sender)
}