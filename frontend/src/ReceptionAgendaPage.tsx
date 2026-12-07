import { useEffect, useState } from 'react';
import { api, ApiError, errorMessage } from './api';
import { Message } from './components';
import { watchVisibleQuery } from './watchVisibleQuery';
import { todayInZone, time } from './format';
import { statusLabel } from './appointmentStatus';
import type { AppointmentStatus, CurrentUser } from './types';

interface Item {
  id: string;
  professionalName: string;
  customerName: string;
  serviceName: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
}

export default function ReceptionAgendaPage({ user, online, onUser }: {
  user: CurrentUser; online: boolean; onUser: (value: CurrentUser | null) => void;
}) {
  const zone = user.business.zoneId;
  const [date, setDate] = useState(() => todayInZone(zone));
  const [items, setItems] = useState<Item[] | null>(null);
  const [revision, refresh] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    const onFocus = () => refresh(n => n + 1);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setItems(null);
    setError('');
    if (online && date) {
      watchVisibleQuery<Item[]>('/api/reception/agenda?date=' + encodeURIComponent(date), {
        headers: { 'X-Agenda-Account': user.id ?? '' },
        signal: controller.signal,
        onData(rows) {
          setItems(rows);
          setError('');
        },
        onError(cause) {
          setItems(null);
          if (cause instanceof ApiError && [401, 403, 412].includes(cause.status)) {
            controller.abort();
            onUser(null);
          } else {
            setError(errorMessage(cause));
          }
        },
      });
    }
    return () => controller.abort();
  }, [date, revision, online, user.id, onUser]);

  return <section className="staff-agenda">
    <div className="team-heading"><div><span>{user.business.name} · Recepção</span><h1>Agenda da equipe</h1></div>
      <button className="button secondary" onClick={() => void api('/api/auth/logout', {method: 'POST'})
        .then(() => onUser(null)).catch(e => setError(errorMessage(e)))}>Sair</button></div>
    <div className="agenda-date-controls"><label>Dia da agenda<input type="date" value={date}
      onChange={e => { if (e.target.value) { setItems(null); setDate(e.target.value); } }} /></label>
      <button className="button secondary" disabled={!online} onClick={() => refresh(n => n + 1)}>Atualizar agenda</button></div>
    {error && <Message>{error}</Message>}
    {!online && <p>Reconecte para consultar a agenda.</p>}
    {online && !error && items === null && <p role="status">Consultando a equipe…</p>}
    {online && items && <><h2>Atendimentos do dia</h2>
      <p>{items.length} no total · {items.filter(x => x.status === 'BOOKED').length} confirmados</p>
      {!items.length && <p>Nenhum atendimento nesta data.</p>}
      <div className="staff-appointments">{items.map(item => <article className="staff-appointment" key={item.id}>
        <strong>{time(item.startsAt, zone)}–{time(item.endsAt, zone)}</strong><h3>{item.customerName}</h3>
        <p>{item.serviceName} · {item.professionalName}</p><span className="status-badge">{statusLabel[item.status]}</span>
      </article>)}</div></>}
  </section>;
}
