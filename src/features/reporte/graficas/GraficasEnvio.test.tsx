import { render, screen } from '@testing-library/react';
import { cloneElement, type ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { GraficaEnvios } from './GraficasEnvio';

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({
      children,
    }: {
      children: ReactElement<{ width?: number; height?: number }>;
    }) => cloneElement(children, { width: 500, height: 300 }),
  };
});

const envios = [
  { shipmentId: 'S-100', seguimientos: 2, validaciones: 4, unidades: ['Ana'] },
  { shipmentId: 'Sin envío', seguimientos: 1, validaciones: 3, unidades: ['Beto'] },
];

describe('GraficaEnvios', () => {
  it('no muestra la barra «Sin envío»', async () => {
    render(<GraficaEnvios envios={envios} seleccion={null} onSeleccionar={() => {}} />);

    expect((await screen.findAllByText('S-100')).length).toBeGreaterThan(0);
    expect(screen.queryAllByText('Sin envío')).toHaveLength(0);
  });
});
