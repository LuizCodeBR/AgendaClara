import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, ExternalLink, LayoutDashboard, LogOut, Plus, RefreshCw, Scissors, ShieldCheck, Users, X } from 'lucide-react';
import { api, ApiError, errorMessage } from './api';
import { Message, Modal } from './components';
import { dayLabel, initials, money, plusDays, time, todayInZone } from './format';
import type { Appointment, Business, BusinessSetup, Catalog, CurrentUser, DayAgenda } from './types';
import Login from './Login';
import CustomerAccessDialog from './CustomerAccessDialog';
import ProfessionalsPanel from './ProfessionalsPanel';
import DateHoursPanel from './DateHoursPanel';
import BusinessPanel from './BusinessPanel';
import BookingPolicyPanel from './BookingPolicyPanel';
import {OutcomeDialog,HistoryDialog} from './AppointmentOutcomeDialogs';
import {statusLabel} from './appointmentStatus';
import MailQueuePanel from './MailQueuePanel';
import DailySummaryPanel from './DailySummaryPanel';
import ReportsPanel from './ReportsPanel';
import ReceptionAgendaPage from './ReceptionAgendaPage';
import TeamAccessPanel from './TeamAccessPanel';
import ProfessionalAgendaPage from './ProfessionalAgendaPage';
import './team.css';
import { BlockDialog, RescheduleDialog } from './AdminDialogs';

const ignoreVisibility = (_business: Business, _published: boolean) => {};
const ignoreNavigation = (_blocked: boolean) => {};
export default function AdminPage({ user, onUser, demo, online, onBook, onNavigationBlocked = ignoreNavigation, onRegister, onForgot, onVerify, initialEmail, onBusinessVisibility = ignoreVisibility }: { onForgot?: () => void; onVerify?: (email: string) => void; onRegister?: () => void; initialEmail?: string; onBusinessVisibility?: (business: Business, published: boolean) => void; user: CurrentUser | null; onUser: (user: CurrentUser | null) => void; demo: boolean; online: boolean; onBook: (business: Business) => void; onNavigationBlocked?: (blocked: boolean) => void }) {
  if (!user) return <Login onForgot={onForgot} initialEmail={initialEmail} onRegister={onRegister} onUser={onUser} demo={demo} online={online} />;
  if (user.role === 'RECEPTION') return <ReceptionAgendaPage key={user.id} user={user} online={online} onUser={onUser} />;
  if(user.role==='PROFESSIONAL')return <ProfessionalAgendaPage key={user.id} user={user} onUser={onUser} online={online} onNavigationBlocked={onNavigationBlocked}/>;
  return <Dashboard onVerify={onVerify} key={user.business.id} user={user} onUser={onUser} online={online} onBook={onBook} onNavigationBlocked={onNavigationBlocked} onBusinessVisibility={onBusinessVisibility} />;
}
function Dashboard({ user, onUser, online, onBook, onNavigationBlocked, onBusinessVisibility, onVerify }: { onVerify?: (email: string) => void; onBusinessVisibility: (business: Business, published: boolean) => void; user: CurrentUser; onUser: (user: CurrentUser | null) => void; online: boolean; onBook: (business: Business) => void; onNavigationBlocked: (blocked: boolean) => void }) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [date, setDate] = useState('');
  const [agenda, setAgenda] = useState<DayAgenda | null>(null);
  const [tab, setTab] = useState<'agenda' | 'services' | 'team' | 'dates' | 'business' | 'emails' | 'policy' | 'summary' | 'reports' | 'access'>('agenda');
  const [setup, setSetup] = useState<BusinessSetup | null>(null);
  const [setupError, setSetupError] = useState('');
  const [teamDirty, setTeamDirty] = useState(false);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState(''); const [success, setSuccess] = useState('');
  const [refresh, setRefresh] = useState(0); const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [outcomeTarget,setOutcomeTarget]=useState<{appointment:Appointment;status:'COMPLETED'|'NO_SHOW'}|null>(null);
  const [historyTarget,setHistoryTarget]=useState<Appointment|null>(null);
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),30000);return()=>window.clearInterval(timer);},[]);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [accessTarget,setAccessTarget]=useState<Appointment|null>(null);
  const [moveTarget, setMoveTarget] = useState<Appointment | null>(null);
  const [blockOpen, setBlockOpen] = useState(false);
  const [catalogError, setCatalogError] = useState('');
  const [agendaError, setAgendaError] = useState('');
  useEffect(() => {
    onNavigationBlocked(teamDirty || pending);
    return () => onNavigationBlocked(false);
  }, [teamDirty, pending, onNavigationBlocked]);

  useEffect(() => {
    const controller = new AbortController(); setCatalogError('');
    api<Catalog>('/api/admin/catalog', { signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      setCatalog(result); setDate(current => current || result.suggestedDate);
    }).catch(error => { if (!controller.signal.aborted) { setCatalogError(errorMessage(error)); if (error instanceof ApiError && error.status === 401) onUser(null); } });
    return () => controller.abort();
  }, [user.business.id, refresh, onUser]);
  useEffect(() => {
    if (!date) { setLoading(false); return; }
    const controller = new AbortController(); setLoading(true); setAgenda(null); setAgendaError('');
    api<DayAgenda>('/api/admin/agenda?date=' + date, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setAgenda(result); })
      .catch(error => { if (!controller.signal.aborted) { setAgendaError(errorMessage(error)); if (error instanceof ApiError && error.status === 401) onUser(null); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [date, refresh, onUser]);

  useEffect(() => {
    const controller = new AbortController(); setSetupError('');
    api<BusinessSetup>('/api/admin/business', { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) { setSetup(result); onBusinessVisibility(result.business, result.published); }
    }).catch(error => { if (!controller.signal.aborted) { setSetupError(errorMessage(error)); if (error instanceof ApiError && error.status === 401) onUser(null); } });
    return () => controller.abort();
  }, [refresh, user.business.id, onBusinessVisibility, onUser]);

  async function run(action: () => Promise<unknown>, text: string) {
    setPending(true); setError(''); setSuccess('');
    try { await action(); setSuccess(text); setRefresh(value => value + 1); setCancelTarget(null); }
    catch (error) { setError(errorMessage(error)); if (error instanceof ApiError && error.status === 401) onUser(null); }
    finally { setPending(false); }
  }
  const reload = (text: string) => { setSuccess(text); setRefresh(value => value + 1); setMoveTarget(null); setBlockOpen(false);setOutcomeTarget(null); };
  const currentAgenda = !loading && !agendaError && agenda?.date === date ? agenda : null;
  const appointments = currentAgenda?.appointments ?? [];
  const confirmed = appointments.filter(item => item.status === 'BOOKED');
  const visible = appointments.filter(item => filter === 'all' || item.status === filter);
  const zone = user.business.zoneId;

  return <div className="admin-layout">
    <aside className="admin-sidebar"><span className="eyebrow">ESPAÇO DO NEGÓCIO</span><div className="admin-business-icon"><Scissors size={26} /></div><h2>{user.business.name}</h2><span className="business-category">{user.business.category}</span>
      <nav aria-label="Painel do negócio"><button className={tab==='access'?'active':''} disabled={teamDirty} onClick={()=>setTab('access')}><Users size={18}/> Acessos da equipe</button><button className={tab === 'reports' ? 'active' : ''} disabled={teamDirty} onClick={()=>setTab('reports')}><LayoutDashboard size={18}/> Indicadores e relatórios</button><button className={tab === 'summary' ? 'active' : ''} disabled={teamDirty} onClick={() => setTab('summary')}><CalendarDays size={18}/> Resumo diário</button><button className={tab === 'agenda' ? 'active' : ''} disabled={teamDirty} onClick={() => setTab('agenda')}><LayoutDashboard size={18} /> Minha agenda</button><button className={tab === 'services' ? 'active' : ''} disabled={teamDirty} onClick={() => setTab('services')}><Scissors size={18} /> Serviços</button><button className={tab === 'team' ? 'active' : ''} disabled={teamDirty && tab !== 'team'} onClick={() => setTab('team')}><Users size={18} /> Equipe e horários</button><button className={tab === 'dates' ? 'active' : ''} disabled={teamDirty && tab !== 'dates'} onClick={() => setTab('dates')}><CalendarDays size={18} /> Folgas e horários especiais</button><button className={tab === 'business' ? 'active' : ''} disabled={teamDirty} onClick={() => setTab('business')}><ExternalLink size={18} /> Página de reservas</button><button className={tab === 'policy' ? 'active' : ''} disabled={teamDirty && tab !== 'policy'} onClick={() => setTab('policy')}><Clock3 size={18}/> Regras de agendamento</button><button className={tab === 'emails' ? 'active' : ''} disabled={teamDirty} onClick={() => setTab('emails')}><ShieldCheck size={18} /> E-mails e envios</button></nav>
      <button className="public-link" disabled={teamDirty || !setup?.published} onClick={() => onBook(user.business)}>Ver página de reservas <ExternalLink size={14} /></button>
      <div className="admin-account"><span className="initial-avatar">{initials(user.name)}</span><div><strong>{user.name}</strong><small>Responsável</small></div><button aria-label="Sair do painel" className="icon-button" disabled={pending || teamDirty} onClick={() => void run(async () => { await api('/api/auth/logout', { method: 'POST' }); onUser(null); }, '')}><LogOut size={18} /></button></div>
    </aside>
    <div className="admin-content"><div className="admin-page-title"><div><span className="eyebrow">OLÁ, {user.name.toUpperCase()}</span><h1>{tab === 'access' ? 'Cada pessoa com seu próprio acesso.' : tab === 'reports' ? 'Entenda os resultados do seu negócio.' : tab === 'summary' ? 'Prepare o dia de cada profissional.' : tab === 'agenda' ? 'Seu dia, com clareza.' : tab === 'team' ? 'Pessoas e tempo bem cuidados.' : tab === 'dates' ? 'Cada dia tem seu ritmo.' : tab === 'policy' ? 'Prazos claros para cada atendimento.' : tab === 'business' ? 'Seu negócio, pronto para receber.' : tab === 'emails' ? 'Acompanhe cada mensagem.' : 'Cuidado em cada serviço.'}</h1><p>{tab === 'access' ? 'Convide profissionais e controle quem pode consultar a própria agenda.' : tab === 'reports' ? 'Consulte períodos, acompanhe resultados e exporte os números.' : tab === 'summary' ? 'Confira os atendimentos e compartilhe a programação pelo WhatsApp.' : tab === 'agenda' ? 'Organize os atendimentos e abra espaço para o que importa.' : tab === 'team' ? 'Organize a equipe e os horários disponíveis para seus clientes.' : tab === 'dates' ? 'Prepare feriados, folgas e expedientes diferentes por data.' : tab === 'policy' ? 'Defina a antecedência e os prazos oferecidos aos seus clientes.' : tab === 'business' ? 'Prepare os dados e escolha quando abrir sua página ao público.' : tab === 'emails' ? 'Veja tentativas, prazos e situações dos e-mails de acesso.' : 'Seu catálogo aparece na página de reservas do estabelecimento.'}</p></div><button className="button secondary" disabled={teamDirty || !setup?.published} onClick={() => onBook(user.business)}>Nova reserva <ArrowRight size={16} /></button></div>
      {setup && !setup.emailVerified && !user.email.endsWith("@demo.agendaclara.dev") && <div className="email-status-banner"><p>{setup.verificationRequired ? "Confirme seu e-mail para publicar a página. Você já pode preparar serviços, equipe e horários." : "Sua conta veio de uma versão anterior. Confirme seu e-mail para reforçar a segurança do acesso."}</p><button className="button secondary" disabled={teamDirty || pending} onClick={() => onVerify?.(user.email)}>Confirmar meu e-mail</button></div>}
      {setupError && <><Message>{setupError}</Message><button className="button secondary" onClick={() => setRefresh(value => value + 1)}>Recarregar publicação</button></>}
      {setup && !setup.published && tab !== 'business' && <div className="install-help"><p>Sua página está em rascunho. Prepare serviços, equipe e horários e depois publique.</p><button className="button secondary" disabled={teamDirty} onClick={() => setTab('business')}>Preparar página de reservas</button></div>}
      {catalogError && <><Message>{catalogError}</Message><button className="button secondary" onClick={() => setRefresh(value => value + 1)}>Recarregar catálogo</button></>}
      {error && <Message>{error}</Message>}{success && <Message kind="success">{success}</Message>}
      {tab === 'access' ? <TeamAccessPanel accountId={user.id??''} online={online} onUnauthorized={()=>onUser(null)} onDirty={setTeamDirty}/> : tab === 'reports' ? <ReportsPanel businessId={user.business.id} online={online} zoneId={zone} onUnauthorized={()=>onUser(null)}/> : tab === 'summary' ? <DailySummaryPanel online={online} zoneId={zone} onDirty={setTeamDirty} onUnauthorized={()=>onUser(null)}/> : tab === 'policy' ? <BookingPolicyPanel online={online} onDirty={setTeamDirty} onUnauthorized={()=>onUser(null)} onUpdated={()=>reload('Regras de agendamento atualizadas.')} /> : tab === 'emails' ? <MailQueuePanel zoneId={zone} online={online} onDirty={setTeamDirty} onUnauthorized={() => onUser(null)} /> : tab === 'business' ? setup ? <BusinessPanel state={setup} online={online} onConfigure={setTab} onUpdated={result => { setSetup(result); onBusinessVisibility(result.business, result.published); }} /> : <p role="status">Carregando configuração da página…</p> : tab === 'dates' ? <DateHoursPanel online={online} zoneId={zone} onDirty={setTeamDirty} onUpdated={() => reload('Exceção de expediente atualizada.')} /> : tab === 'team' ? <ProfessionalsPanel services={catalog?.services ?? null} online={online} zoneId={zone} onDirty={setTeamDirty} onUpdated={() => reload('Cadastro, serviços e expediente atualizados.')} /> : tab === 'services' ? catalog && <ServicesPanel catalog={catalog} online={online} onSaved={() => reload('Serviço adicionado. Vincule-o aos profissionais em Equipe e horários para liberar reservas.')} /> : <>
        <div className="stats-grid"><div className="stat-card"><span><CalendarDays size={16} /> Agendamentos</span><strong>{currentAgenda ? confirmed.length.toString().padStart(2, '0') : '—'}</strong><small>confirmados para o dia</small></div><div className="stat-card"><span><Users size={16} /> Profissionais</span><strong>{catalog?.professionals.length.toString().padStart(2, '0') ?? '—'}</strong><small>na sua equipe</small></div><div className="stat-card revenue"><span><Check size={16} /> Valor previsto</span><strong>{currentAgenda ? money(confirmed.reduce((sum, item) => sum + item.priceCents, 0)) : '—'}</strong><small>nos serviços confirmados</small></div></div>
        <section className="agenda-panel"><div className="agenda-toolbar"><div><span className="eyebrow">SUA AGENDA</span><h2>{date ? dayLabel(date) : 'Carregando…'}</h2></div><div className="agenda-date-controls"><button className="icon-button" aria-label="Dia anterior" onClick={() => setDate(plusDays(date, -1))} disabled={!date}><ChevronLeft size={18} /></button><input type="date" aria-label="Data da agenda" value={date} onChange={event => { if (event.target.value) setDate(event.target.value); }} /><button className="icon-button" aria-label="Próximo dia" onClick={() => setDate(plusDays(date, 1))} disabled={!date}><ChevronRight size={18} /></button></div></div>
          {currentAgenda&&<div className="outcome-summary" aria-label="Resultados do dia"><span>Concluídos: {appointments.filter(a=>a.status==='COMPLETED').length}</span><span>Faltas: {appointments.filter(a=>a.status==='NO_SHOW').length}</span><span>Aguardando resultado: {appointments.filter(a=>a.status==='BOOKED'&&new Date(a.endsAt).getTime()<=now).length}</span></div>}
          <div className="agenda-filters"><div className="filter-tabs" aria-label="Filtrar agendamentos">{[{ value: 'all', label: 'Todos' }, { value: 'BOOKED', label: 'Confirmados' }, { value: 'CANCELLED', label: 'Cancelados' },{value:'COMPLETED',label:'Concluídos'},{value:'NO_SHOW',label:'Faltas'}].map(item => <button key={item.value} className={filter === item.value ? 'active' : ''} aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}>{item.label}</button>)}</div><button className="button quiet" onClick={() => setBlockOpen(true)} disabled={!catalog || !date || date < todayInZone(zone) || !online}><Plus size={15} /> Bloquear período</button></div>
          {loading ? <div className="slots-state" role="status">Atualizando sua agenda…</div> : agendaError ? <><Message>{agendaError}</Message><button className="button secondary" onClick={() => setRefresh(value => value + 1)}>Tentar novamente</button></> : !currentAgenda ? null : !visible.length ? <div className="agenda-empty"><CalendarDays size={32} strokeWidth={1.2} /><h3>Um espaço livre por aqui.</h3><p>Nenhum agendamento neste filtro. Compartilhe sua página para receber reservas.</p></div> : <div className="appointment-list">{visible.map(item => <article className={'appointment-card ' + (item.status === 'CANCELLED' ? 'cancelled' : '')} key={item.id}><div className="appointment-time"><strong>{time(item.startsAt, zone)}</strong><span>{time(item.endsAt, zone)}</span></div><div className="appointment-customer"><span className="initial-avatar">{initials(item.customerName)}</span><div><h3>{item.customerName}</h3><p>{item.serviceName} <span>·</span> {item.professionalName}</p><small>{item.customerPhone} <span>·</span> {item.reference}</small></div></div><div className="appointment-status"><span className={'status-badge ' + (item.status === 'BOOKED' ? 'booked' : '')}>{statusLabel[item.status]}</span><strong>{money(item.priceCents)}</strong></div><div className="appointment-actions"><button className="icon-button" title="Acesso do cliente" aria-label={'Acesso do cliente '+item.customerName} disabled={!online||pending} onClick={()=>setAccessTarget(item)}><ShieldCheck size={16}/></button>{item.status === 'BOOKED' && new Date(item.startsAt).getTime() > Date.now() && <><button className="icon-button" title="Remarcar" aria-label={'Remarcar ' + item.customerName} disabled={!online || pending} onClick={() => setMoveTarget(item)}><RefreshCw size={16} /></button><button className="icon-button" title="Cancelar" aria-label={'Cancelar ' + item.customerName} disabled={!online || pending} onClick={() => setCancelTarget(item)}><X size={17} /></button></>}</div><div className="outcome-actions">
            <button className="button quiet" disabled={!online||pending} onClick={()=>setHistoryTarget(item)} aria-label={'Histórico de '+item.customerName}>Histórico</button>
            {item.status==='BOOKED'&&new Date(item.endsAt).getTime()<=now&&<><span className="field-note">Resultado ainda não registrado</span><button className="button secondary" disabled={!online||pending} onClick={()=>setOutcomeTarget({appointment:item,status:'COMPLETED'})} aria-label={'Concluir '+item.customerName}>Concluir atendimento</button><button className="button secondary" disabled={!online||pending} onClick={()=>setOutcomeTarget({appointment:item,status:'NO_SHOW'})} aria-label={'Registrar falta de '+item.customerName}>Registrar falta</button></>}
            {['COMPLETED','NO_SHOW'].includes(item.status)&&<button className="button secondary" disabled={!online||pending} onClick={()=>setOutcomeTarget({appointment:item,status:item.status==='COMPLETED'?'NO_SHOW':'COMPLETED'})} aria-label={'Corrigir resultado de '+item.customerName}>Corrigir resultado</button>}
          </div></article>)}</div>}
          {!!currentAgenda?.blocks.length && <div className="blocks-list"><h3><Clock3 size={16} /> Períodos bloqueados</h3>{currentAgenda.blocks.map(item => <div className="block-row" key={item.id}><span><strong>{time(item.startsAt, zone)} – {time(item.endsAt, zone)}</strong> {catalog?.professionals.find(person => person.id === item.professionalId)?.name}<small>{item.reason}</small></span><button className="button quiet" disabled={pending || !online} onClick={() => void run(() => api('/api/admin/blocks/' + item.id, { method: 'DELETE' }), 'Período liberado.')}>Remover bloqueio</button></div>)}</div>}
        </section><p className="admin-security-note"><ShieldCheck size={14} /> Você está visualizando apenas os dados de {user.business.name}.</p>
      </>}
    </div>
    {outcomeTarget&&<OutcomeDialog appointment={outcomeTarget.appointment} initial={outcomeTarget.status} online={online} onClose={()=>setOutcomeTarget(null)} onSaved={()=>reload('Resultado atualizado. O histórico foi preservado.')} onPending={setPending}/>}
    {historyTarget&&<HistoryDialog key={historyTarget.id} appointment={historyTarget} zone={zone} online={online} onClose={()=>setHistoryTarget(null)}/>}
    {cancelTarget && <Modal title="Cancelar este agendamento?" busy={pending} onClose={() => setCancelTarget(null)}><p className="modal-description">{cancelTarget.customerName} · {cancelTarget.serviceName}<br />{time(cancelTarget.startsAt, zone)} com {cancelTarget.professionalName}. O horário será liberado para novas reservas.</p><div className="modal-actions"><button className="button secondary" disabled={pending} onClick={() => setCancelTarget(null)}>Manter reserva</button><button className="button danger" disabled={pending || !online} onClick={() => void run(() => api('/api/admin/appointments/' + cancelTarget.id + '/cancel', { method: 'POST', body:JSON.stringify({version:cancelTarget.version}) }), 'Agendamento cancelado. O horário foi liberado.')}>{pending ? 'Cancelando…' : 'Sim, cancelar'}</button></div>{error && <Message>{error}</Message>}</Modal>}
    {moveTarget && catalog && <RescheduleDialog appointment={moveTarget} catalog={catalog} online={online} onClose={() => setMoveTarget(null)} onSaved={() => reload('Agendamento remarcado.')} />}
    {accessTarget&&<CustomerAccessDialog appointment={accessTarget} online={online} onClose={()=>setAccessTarget(null)} onUpdated={()=>reload('Acesso privado do cliente atualizado.')} onPending={setPending}/>}
    {blockOpen && catalog && <BlockDialog catalog={catalog} date={date} online={online} onClose={() => setBlockOpen(false)} onSaved={() => reload('Período bloqueado.')} />}
  </div>;
}
function ServicesPanel({ catalog, online, onSaved }: { catalog: Catalog; online: boolean; onSaved: () => void }) {
  const [name, setName] = useState(''); const [description, setDescription] = useState('');
  const [duration, setDuration] = useState(30); const [price, setPrice] = useState('');
  const [error, setError] = useState(''); const [pending, setPending] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setPending(true); setError('');
    try {
      await api('/api/admin/services', { method: 'POST', body: JSON.stringify({ name, description, durationMinutes: duration, priceCents: Math.round(Number(price) * 100) }) });
      setName(''); setDescription(''); setPrice(''); onSaved();
    } catch (error) { setError(errorMessage(error)); } finally { setPending(false); }
  }
  return <div className="services-admin"><section className="agenda-panel"><h2>Seu catálogo</h2>{catalog.services.map(service => <div className="catalog-row" key={service.id}><Scissors size={18} /><div><strong>{service.name}</strong><p>{service.description}</p><small>{service.durationMinutes} minutos</small></div><strong>{money(service.priceCents)}</strong></div>)}</section><section className="agenda-panel"><h2>Adicionar serviço</h2><p className="field-note">Depois de cadastrar, escolha quem atende este serviço em Equipe e horários.</p><form className="stack-form" onSubmit={event => void submit(event)}><label>Nome do serviço<input required maxLength={100} value={name} onChange={event => setName(event.target.value)} /></label><label>Descrição<input required maxLength={240} value={description} onChange={event => setDescription(event.target.value)} /></label><div className="form-row"><label>Duração<select value={duration} onChange={event => setDuration(Number(event.target.value))}>{Array.from({ length: 16 }, (_, i) => (i + 1) * 15).map(value => <option key={value} value={value}>{value} minutos</option>)}</select></label><label>Preço (R$)<input required type="number" min="0" max="10000" step="0.01" value={price} onChange={event => setPrice(event.target.value)} /></label></div>{error && <Message>{error}</Message>}<button className="button primary full" disabled={pending || !online}>{pending ? 'Adicionando…' : 'Adicionar ao catálogo'}<Plus size={16} /></button></form></section></div>;
}
