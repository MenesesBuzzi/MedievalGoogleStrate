// Cria/atualiza o .env.local com o usuário admin e o hash da senha.
// Uso: npm run senha -- admin MinhaSenhaForte
import fs from 'node:fs'
import { createHash } from 'node:crypto'
const [usuario, senha] = process.argv.slice(2)
if (!usuario || !senha) { console.log('Uso: npm run senha -- <usuario> <senha>'); process.exit(1) }
const hash = createHash('sha256').update(senha).digest('hex')
fs.writeFileSync('.env.local', `VITE_ADMIN_USUARIO=${usuario}\nVITE_ADMIN_SENHA_SHA256=${hash}\n`)
console.log('Pronto! .env.local criado. Reinicie o "npm run dev" para valer.')
