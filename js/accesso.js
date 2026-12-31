// Accesso: entrare, creare l'account, recuperare la password.
import { sb } from './dati.js';

export function vistaAccesso(ui, esc) {
  const m = { entra: ['Bentornato', 'Entra', 'current-password'], registrati: ['Crea il tuo account', 'Crea account', 'new-password'], recupera: ['Password dimenticata', 'Inviami il link', ''], nuova: ['Scegli una nuova password', 'Salva password', 'new-password'] }[ui.modo];
  return `<div class="pagina" style="justify-content:center;gap:22px"><img src="icone/icona.svg" alt="" width="84" height="84" style="border-radius:20px"><h1>${ui.modo === 'entra' ? 'Dindy' : m[0]}</h1>
  <form class="modulo" data-f="accesso">
    ${ui.modo === 'nuova' ? '' : `<label class="etichetta">Email<input class="campo" name="email" type="email" autocomplete="username" inputmode="email" autocapitalize="none" required value="${esc(ui.email || '')}"></label>`}
    ${m[2] ? `<label class="etichetta">Password<input class="campo" name="password" type="password" autocomplete="${m[2]}" ${ui.modo === 'entra' ? '' : 'minlength="10"'} required>${ui.modo === 'entra' ? '' : '<span class="piccolo">Almeno 10 caratteri</span>'}</label>` : ''}
    ${ui.errore ? `<p class="errore" role="alert">${esc(ui.errore)}</p>` : ''}${ui.messaggio ? `<p role="status">${esc(ui.messaggio)}</p>` : ''}
    <button class="primario" ${ui.occupato ? 'disabled' : ''}>${ui.occupato ? 'Un momento…' : m[1]}</button>
  </form>
  <div class="fila" style="gap:20px">${ui.modo === 'entra' ? '<button class="link" data-a="modo" data-v="registrati">Crea account</button><button class="link" data-a="modo" data-v="recupera">Password dimenticata</button>' : ui.modo === 'nuova' ? '' : '<button class="link" data-a="modo" data-v="entra">Torna all’accesso</button>'}</div></div>`;
}

const spiega = (e) => /non ammessa|database error saving/i.test(e.message) ? 'Questa email non è abilitata a creare un account.' : /invalid login/i.test(e.message) ? 'Email o password non corretti.' : /not confirmed/i.test(e.message) ? 'Devi prima confermare l’email: apri il link che ti abbiamo inviato.' : /rate limit|security purposes/i.test(e.message) ? 'Troppi tentativi. Aspetta qualche minuto e riprova.' : /password/i.test(e.message) ? 'Password non accettata. Provane una più lunga o diversa.' : 'Non riesco a collegarmi. Controlla la connessione e riprova.';

export async function inviaAccesso(modulo, ui, disegna) {
  const f = new FormData(modulo), modo = ui.modo, redirect = location.origin + location.pathname;
  const email = (f.get('email') || '').trim().toLowerCase(), password = f.get('password');
  Object.assign(ui, { occupato: true, errore: '', messaggio: '', email: email || ui.email }); disegna();
  let r;
  try {
    r = modo === 'entra' ? await sb.auth.signInWithPassword({ email, password })
      : modo === 'registrati' ? await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirect } })
      : modo === 'recupera' ? await sb.auth.resetPasswordForEmail(email, { redirectTo: redirect })
      : await sb.auth.updateUser({ password });
  } catch (x) { r = { error: x }; }
  ui.occupato = false;
  if (r.error) ui.errore = spiega(r.error);
  else if (modo === 'registrati' && !r.data.session) Object.assign(ui, { modo: 'entra', messaggio: 'Ti abbiamo inviato un’email. Tocca il link per confermare, poi torna qui ed entra.' });
  else if (modo === 'recupera') ui.messaggio = 'Se l’email è registrata, riceverai un link per scegliere una nuova password.';
  else if (modo === 'nuova') Object.assign(ui, { modo: 'entra', vista: 'home', recupero: false });
}
