import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Viaje } from '@/lib/datos/tipos';

import { ViajeCard } from './ViajeCard';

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

describe('ViajeCard · badge de subida incompleta', () => {
  it('un cerrado con evidencia pendiente muestra el badge', () => {
    render(<ViajeCard viaje={crearViaje()} onAbrir={() => {}} />);

    expect(screen.getByText('Subida incompleta')).toBeInTheDocument();
  });

  it('un cerrado con la subida completa no lo muestra', () => {
    render(
      <ViajeCard
        viaje={crearViaje({ subida: 'COMPLETA', uploadedFiles: 5, completo: true })}
        onAbrir={() => {}}
      />,
    );

    expect(screen.queryByText('Subida incompleta')).not.toBeInTheDocument();
  });

  it('un seguimiento activo no lo muestra', () => {
    render(
      <ViajeCard
        viaje={crearViaje({ ciclo: 'ACTIVO', subida: 'EN_PROGRESO', mediosEsperados: 0 })}
        onAbrir={() => {}}
      />,
    );

    expect(screen.queryByText('Subida incompleta')).not.toBeInTheDocument();
  });

  it('un descartado muestra el badge Descartado', () => {
    render(
      <ViajeCard
        viaje={crearViaje({ ciclo: 'DESCARTADO', motivoDescarte: 'Número económico equivocado' })}
        onAbrir={() => {}}
      />,
    );

    expect(screen.getByText('Descartado')).toBeInTheDocument();
    expect(screen.queryByText('Subida incompleta')).not.toBeInTheDocument();
  });
});
