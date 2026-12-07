import { test, expect } from '@playwright/test';

test('a recepção ativa o convite, consulta a equipe e perde o acesso após revogação', async ({ page, browser, baseURL }, info) => {
  const email = 'recepcao-' + crypto.randomUUID() + '@example.test';
  const password = 'Senha longa de recepção fictícia!';
  await page.goto('/#/painel');
  await page.getByRole('button', { name: 'Barbearia Horizonte Marina · responsável' }).click();
  await page.getByRole('button', { name: 'Entrar no painel', exact: true }).click();
  await page.getByRole('button', { name: 'Acessos da equipe', exact: true }).click();
  await page.getByRole('button', { name: 'Gerenciar recepção' }).click();
  await page.getByLabel('Nome da pessoa da recepção').fill('Recepção fictícia');
  await page.getByLabel('E-mail da recepção').fill(email);
  await page.getByRole('button', { name: 'Gerar convite de recepção' }).click();
  const invitation = await page.getByLabel(/Convite privado da recepção/).inputValue();
  const context = await browser.newContext({ ...info.project.use, baseURL } as Parameters<typeof browser.newContext>[0]);
  try {
    const desk = await context.newPage();
    await desk.goto(invitation);
    await desk.getByLabel('Nova senha', { exact: true }).fill(password);
    await desk.getByLabel('Repita a nova senha').fill(password);
    await desk.getByRole('button', { name: 'Ativar meu acesso' }).click();
    await desk.getByRole('button', { name: 'Entrar na agenda da equipe' }).click();
    await desk.getByLabel('Senha', { exact: true }).fill(password);
    await desk.getByRole('button', { name: 'Entrar no painel', exact: true }).click();
    await expect(desk.getByRole('heading', {name:'Agenda da equipe'})).toBeVisible();
    await expect(desk.getByText(/no total · .* confirmados/)).toBeVisible();
    await expect(desk.getByRole('button', {name:'Acessos da equipe'})).toHaveCount(0);
    await page.getByRole('button', {name:'Atualizar recepção'}).click();
    page.once('dialog', d => d.accept());
    await page.getByRole('listitem').filter({hasText:email}).getByRole('button', {name:'Revogar acesso da recepção'}).click();
    await expect(page.getByRole('listitem').filter({hasText:email})).toHaveCount(0);
    await desk.getByRole('button', {name:'Atualizar agenda'}).click();
    await expect(desk.getByRole('button', {name:'Entrar no painel',exact:true})).toBeVisible();
  } finally {
    await context.close();
  }
});
