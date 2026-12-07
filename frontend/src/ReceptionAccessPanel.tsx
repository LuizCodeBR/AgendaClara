import { useEffect, useRef, useState } from 'react';
import { api, ApiError, errorMessage } from './api';
import { Message } from './components';

interface Entry { id: string; name: string; email: string; pending: boolean; version: number }
const base = '/api/admin/reception-access';

export default function ReceptionAccessPanel({ accountId, online, onUnauthorized }: {
  accountId: string; online: boolean; onUnauthorized: () => void;
}) {
  const [rows, setRows] = useState<Entry[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [invite, setInvite] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, refresh] = useState(0);
  const active = useRef<AbortController | null>(null);
  const denied = useRef(onUnauthorized);
  denied.current = onUnauthorized;
  function handleError(e: unknown) {
    setError(errorMessage(e));
    if (e instanceof ApiError && [401, 403, 412].includes(e.status)) {
      setRows([]); setInvite(''); denied.current();
    }
  }
  useEffect(() => {
    const request = new AbortController();
    active.current = request;
    setRows([]); setBusy(online); setInvite(''); setError('');
    if (online) api<Entry[]>(base, {headers: {'X-Agenda-Account': accountId}, signal: request.signal})
      .then(result => { if (!request.signal.aborted) setRows(result); })
      .catch(e => { if (!request.signal.aborted) handleError(e); })
      .finally(() => { if (!request.signal.aborted) setBusy(false); });
    return () => { request.abort(); active.current?.abort(); };
  }, [accountId, online, revision]);

  async function change(entry?: Entry) {
    if (!online || busy) return;
    if (entry && !window.confirm((entry.pending ? 'Cancelar o convite de ' : 'Revogar o acesso de ') + entry.name + '?')) return;
    const request = new AbortController();
    active.current = request;
    const options = { headers: {'X-Agenda-Account': accountId}, signal: request.signal };
    setBusy(true); setInvite(''); setError('');
    try {
      let link = '';
      let invitedId = '';
      if (!entry) {
        const result = await api<{id: string; token: string}>(base + '/invite', {...options, method: 'POST', body: JSON.stringify({name, email})});
        invitedId = result.id;
        link = window.location.origin + window.location.pathname + '#/convite-recepcao?token=' + encodeURIComponent(result.token);
      } else if (entry.pending) {
        await api(base + '/invitations/' + entry.id, {...options, method: 'DELETE'});
      } else {
        await api(base + '/' + entry.id + '/revoke', {...options, method: 'POST', body: JSON.stringify({version: entry.version})});
      }
      const current = await api<Entry[]>(base, options);
      if (request.signal.aborted) return;
      setRows(current);
      if (link && current.some(row => row.pending && row.id === invitedId)) {
        setInvite(link); setEmail(''); setName('');
      }
    } catch (e) {
      if (!request.signal.aborted) handleError(e);
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }
  return <section className="staff-access-card" aria-label="Acessos da recepção">
    <h3>Acessos da recepção</h3><p>Cada pessoa convidada pode consultar a agenda de toda a equipe deste estabelecimento.</p>
    <p>Se a pessoa perder a senha, revogue o acesso e gere outro convite para o mesmo e-mail.</p>
    <form className="stack-form" onSubmit={e => {e.preventDefault(); void change();}}>
      <fieldset disabled={busy || !online}>
        <label>Nome da pessoa da recepção<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} /></label>
        <label>E-mail da recepção<input type="email" required maxLength={180} value={email} onChange={e => setEmail(e.target.value)} /></label>
        <button className="button primary">Gerar convite de recepção</button>
      </fieldset>
    </form>
    {invite && <label>Convite privado da recepção · válido por 24 horas
      <textarea readOnly value={invite} onFocus={e => e.target.select()} /></label>}
    {error && <Message>{error}</Message>}
    <button className="button secondary" disabled={busy || !online} onClick={() => refresh(n => n + 1)}>Atualizar recepção</button>
    <ul>{rows.map(person => <li key={person.id}><strong>{person.name}</strong> · {person.email}
      <p>{person.pending ? 'Convite pendente' : 'Acesso ativo'}</p>
      <button className="button secondary" disabled={busy || !online} onClick={() => void change(person)}>
        {person.pending ? 'Cancelar convite' : 'Revogar acesso da recepção'}
      </button></li>)}</ul>
  </section>;
}
