// commands/calc.js
// Calculatrice sûre : petit évaluateur arithmétique maison (pas de eval()/
// Function() sur une entrée utilisateur, pour éviter tout risque d'exécution
// de code arbitraire). Supporte + - * / % ^ () et les nombres décimaux.

class CalcError extends Error {}

function tokenize(src) {
	const tokens = []
	let i = 0
	while (i < src.length) {
		const c = src[i]
		if (/\s/.test(c)) { i++; continue }
		if (/[0-9.]/.test(c)) {
			let num = ''
			while (i < src.length && /[0-9.]/.test(src[i])) { num += src[i]; i++ }
			if ((num.match(/\./g) || []).length > 1) throw new CalcError('Nombre invalide')
			tokens.push({ type: 'num', value: parseFloat(num) })
			continue
		}
		if ('+-*/%^()'.includes(c)) { tokens.push({ type: c }); i++; continue }
		throw new CalcError(`Caractère non autorisé : "${c}"`)
	}
	return tokens
}

// Grammaire (priorité croissante) : expr -> term (('+'|'-') term)*
//                                    term -> pow (('*'|'/'|'%') pow)*
//                                    pow  -> unary ('^' pow)?      (associatif à droite)
//                                    unary -> '-' unary | atom
//                                    atom -> number | '(' expr ')'
function parseExpr(tokens) {
	let pos = 0
	const peek = () => tokens[pos]
	const next = () => tokens[pos++]

	function atom() {
		const t = peek()
		if (!t) throw new CalcError('Expression incomplète')
		if (t.type === 'num') { next(); return t.value }
		if (t.type === '(') {
			next()
			const v = expr()
			if (peek()?.type !== ')') throw new CalcError('Parenthèse fermante manquante')
			next()
			return v
		}
		throw new CalcError('Expression invalide')
	}

	function unary() {
		if (peek()?.type === '-') { next(); return -unary() }
		if (peek()?.type === '+') { next(); return unary() }
		return atom()
	}

	function pow() {
		const base = unary()
		if (peek()?.type === '^') { next(); return Math.pow(base, pow()) }
		return base
	}

	function term() {
		let v = pow()
		while (peek()?.type === '*' || peek()?.type === '/' || peek()?.type === '%') {
			const op = next().type
			const rhs = pow()
			if (op === '*') v *= rhs
			else if (op === '/') { if (rhs === 0) throw new CalcError('Division par zéro'); v /= rhs }
			else v %= rhs
		}
		return v
	}

	function expr() {
		let v = term()
		while (peek()?.type === '+' || peek()?.type === '-') {
			const op = next().type
			const rhs = term()
			v = op === '+' ? v + rhs : v - rhs
		}
		return v
	}

	const result = expr()
	if (pos !== tokens.length) throw new CalcError('Expression invalide (caractères en trop)')
	return result
}

export default {
	name: 'calc',
	description: 'Calculatrice (+ - * / % ^ parenthèses), ex: .calc (2+3)*4',
	async execute({ sock, msg, jid, text }) {
		if (!text?.trim()) {
			await sock.sendMessage(jid, { text: 'Usage : .calc <expression>\nEx : .calc (2+3)*4^2' }, { quoted: msg })
			return
		}
		try {
			if (text.length > 200) throw new CalcError('Expression trop longue')
			const tokens = tokenize(text)
			const result = parseExpr(tokens)
			if (!Number.isFinite(result)) throw new CalcError('Résultat non défini')
			await sock.sendMessage(jid, { text: `🧮 ${text.trim()} = *${result}*` }, { quoted: msg })
		} catch (err) {
			await sock.sendMessage(jid, { text: `❌ ${err.message}` }, { quoted: msg })
		}
	}
}
