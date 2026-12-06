// Login do admin, SEM servidor.
// A senha nunca fica no código: só o "hash" SHA-256 dela, no arquivo .env.local (gerado por `npm run senha`).
// ATENÇÃO: isso protege contra jogador comum, mas não é segurança de verdade (quem abre o DevTools pode
// ligar o modo construção à força). As edições ficam só no navegador de quem editou até você exportar o JSON.
// Para jogo online com vários admins, use um backend (ex.: Supabase Auth + tabela com RLS).
const USUARIO = import.meta.env.VITE_ADMIN_USUARIO
const HASH = import.meta.env.VITE_ADMIN_SENHA_SHA256

export const adminConfigurado = () => !!(USUARIO && HASH)

async function sha256(txt) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function entrar(usuario, senha) {
  if (!adminConfigurado()) return false
  const ok = usuario === USUARIO && (await sha256(senha)) === HASH
  if (ok) sessionStorage.setItem('admin', '1')
  return ok
}
export const estaLogado = () => sessionStorage.getItem('admin') === '1'
export const sair = () => sessionStorage.removeItem('admin')
