import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { api, ApiError } from './api';
import ProfessionalAgendaPage from './ProfessionalAgendaPage';
import ReceptionAgendaPage from './ReceptionAgendaPage';
import { appointment, owner } from './test/fixtures';

vi.mock('./api', async load => ({ ...await load<typeof import('./api')>(), api: vi.fn() }));
const mocked = vi.mocked(api);
const noop = () => {};
const day = '2030-06-04';

it.each(['reception', 'professional'] as const)('atualiza reserva, horário e cancelamento na mesma agenda de %s', async role => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(day + 'T14:00:00Z'));
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  let rows: typeof appointment[] = [];
  const onUser = vi.fn();
  mocked.mockReset();
  mocked.mockImplementation(async path => {
    expect(path).toBe('/api/' + role + '/agenda?date=' + day);
    return role === 'reception' ? rows : { date: day, zoneId: owner.business.zoneId, professionalName: 'Ana', appointments: rows };
  });
  const user = { ...owner, id: role };
  const tick = () => act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
  try {
    await act(async () => {
      render(role === 'reception'
        ? <ReceptionAgendaPage user={user} online onUser={onUser} />
        : <ProfessionalAgendaPage user={user} online onUser={onUser} onNavigationBlocked={noop} />);
    });
    expect(screen.getByText('Nenhum atendimento nesta data.')).toBeVisible();
    hidden.mockReturnValue(true);
    rows = [appointment];
    await tick();
    expect(mocked).toHaveBeenCalledTimes(1);
    hidden.mockReturnValue(false);
    await act(async () => { fireEvent(document, new Event('visibilitychange')); });
    expect(screen.getByText(appointment.customerName)).toBeVisible();
    expect(screen.getByText('09:00–09:30')).toBeVisible();

    rows = [{ ...appointment, startsAt: day + 'T15:00:00Z', endsAt: day + 'T15:30:00Z' }];
    await tick();
    const card = screen.getByRole('article');
    expect(within(card).getByText('12:00–12:30')).toBeVisible();
    expect(screen.queryByText('09:00–09:30')).toBeNull();
    rows = [{ ...rows[0], status: 'CANCELLED' }];
    await tick();
    expect(within(card).getByText('Cancelado')).toBeVisible();
    expect(screen.getByText('1 no total · 0 confirmados')).toBeVisible();
    expect(mocked.mock.calls.every(([, opts]) => (opts?.headers as Record<string,string>)['X-Agenda-Account'] === role)).toBe(true);

    mocked.mockRejectedValueOnce(new ApiError('Acesso revogado', 403));
    await tick();
    expect(onUser).toHaveBeenCalledWith(null);
    expect(screen.queryByText(appointment.customerName)).toBeNull();
    const reads = mocked.mock.calls.length;
    await tick();
    expect(mocked.mock.calls).toHaveLength(reads);
  } finally {
    hidden.mockRestore();
    vi.useRealTimers();
  }
});
