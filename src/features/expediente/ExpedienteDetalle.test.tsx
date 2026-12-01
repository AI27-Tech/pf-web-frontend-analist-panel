import { render, screen } from '@testing-library/react';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { describe, expect, it } from 'vitest';

import type { Viaje } from '@/lib/datos/tipos';

import { ExpedienteDetalle } from './ExpedienteDetalle';

function crearViaje(sobrescribir: Partial<Viaje> = {}): Viaje {
  return {
    id: 'viaje-01',
    placas: 'YZ-498-LK',
    custodioCorreo: 'b0001@ai27.com',
    custodioName: 'Cap. Jesús Pérez R.',
    custodioUid: 'custodio-01',
    fechaLocal: '2026-09-01',
    abiertoEn: new Date('2026-09-01T08:30:00-06:00'),
    cerradoEn: new Date('2026-09-01T09:30:00-06:00'),
    comentario: null,
    isUpdated: false,
    ciclo: 'CERRADO',
    motivoDescarte: null,
    subida: 'FALLIDA',
    completo: false,
    mediosEsperados: 5,
    uploadedFiles: 0,
    estados: [],
    etiquetas: [],
    fotos: 0,
    audios: 0,
    ...sobrescribir,
  };
}

function renderConRouter(viaje: Viaje) {
  const rootRoute = createRootRoute({
    component: () => <ExpedienteDetalle viaje={viaje} medios={[]} />,
  });
  const router = createRouter({
    routeTree: rootRoute,
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
  return render(<RouterProvider router={router} />);
}

describe('ExpedienteDetalle · aviso de subida incompleta', () => {
  it('un cerrado sin evidencia subida lo avisa', async () => {
    renderConRouter(crearViaje());

    expect(await screen.findByText(/se cerró sin evidencia subida/)).toBeInTheDocument();
  });

  it('un cerrado con parte de la evidencia lo avisa con el conteo', async () => {
    renderConRouter(crearViaje({ uploadedFiles: 2 }));

    expect(
      await screen.findByText(/se cerró sin completar la subida de evidencia: 2 de 5/),
    ).toBeInTheDocument();
  });

  it('un cerrado con la subida completa no muestra el aviso', async () => {
    renderConRouter(crearViaje({ subida: 'COMPLETA', uploadedFiles: 5, completo: true }));

    await screen.findByText('YZ-498-LK');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('un seguimiento activo no muestra el aviso', async () => {
    renderConRouter(crearViaje({ ciclo: 'ACTIVO', subida: 'EN_PROGRESO', mediosEsperados: 0 }));

    await screen.findByText('YZ-498-LK');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('un descartado lo avisa con su motivo', async () => {
    renderConRouter(
      crearViaje({ ciclo: 'DESCARTADO', motivoDescarte: 'Número económico equivocado' }),
    );

    expect(
      await screen.findByText(/fue descartado: Número económico equivocado/),
    ).toBeInTheDocument();
  });
});
