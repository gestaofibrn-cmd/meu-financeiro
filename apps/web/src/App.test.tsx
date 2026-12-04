import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { db } from './db/schema';

beforeEach(async () => {
  await db.delete();
  await db.open();
});
afterEach(() => cleanup());

describe('tela inicial', () => {
  it('mostra o dashboard vazio com opções para começar', async () => {
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Seu dinheiro, com clareza.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /adicionar uma conta/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /importar arquivo/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /explorar com dados de demonstração/i })).toBeInTheDocument();
  });

  it('abre a lista de lançamentos pela navegação', async () => {
    render(<App />);
    await screen.findByRole('heading', { name: 'Seu dinheiro, com clareza.' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Transações' })[0]);

    expect(await screen.findByRole('heading', { name: 'Transações', level: 1 })).toBeInTheDocument();
  });
});
