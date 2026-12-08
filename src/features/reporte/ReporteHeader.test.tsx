import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ReporteHeader } from './ReporteHeader';

describe('ReporteHeader', () => {
  it('un solo botón Exportar CSV abre el menú y no existe el viejo botón Reportes', async () => {
    const onExportarCsv = vi.fn();
    const usuario = userEvent.setup();
    render(
      <ReporteHeader
        folio="2026-09"
        seleccion={{ atajo: 'mes' }}
        onPeriodoChange={() => {}}
        onExportarCsv={onExportarCsv}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Reportes' })).not.toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    expect(onExportarCsv).toHaveBeenCalledTimes(1);
  });
});
