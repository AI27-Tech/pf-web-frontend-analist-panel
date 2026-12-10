import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import type { GraficasReporte } from '@/lib/datos/metricas';

import { PanelGrafica } from './PanelGrafica';
import { CONTORNO_MEXICO } from './contornoMexico';
import { COLORES, ESTILO_TOOLTIP } from './tema';

/**
 * Las gráficas del reporte, cada una presentacional sobre los datos que ya calculó
 * `lib/datos/metricas`.
 *
 * Cada gráfica maneja su estado vacío y de error.
 */

const ejeComun = {
  stroke: 'var(--color-text-muted)',
  fontSize: 11,
  tickLine: false,
  axisLine: false,
} as const;

/** Mensaje centrado para una gráfica sin datos. */
function GraficaVacia({ mensaje }: { mensaje: string }) {
  return (
    <div className="text-text-muted flex h-full items-center justify-center text-center text-xs">
      {mensaje}
    </div>
  );
}

/** Descartes agrupados por motivo, en barras horizontales. */
export function GraficaDescartes({ datos }: { datos: GraficasReporte['descartesPorMotivo'] }) {
  return (
    <PanelGrafica
      titulo="Descartes por motivo"
      subtitulo="Seguimientos descartados y la razón registrada"
    >
      {datos.length === 0 ? (
        <GraficaVacia mensaje="No hubo seguimientos descartados en el periodo." />
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={datos} layout="vertical" margin={{ left: 8, right: 16 }}>
            <CartesianGrid horizontal={false} stroke={COLORES.borde} />
            <XAxis type="number" allowDecimals={false} {...ejeComun} />
            <YAxis
              type="category"
              dataKey="categoria"
              width={140}
              {...ejeComun}
              tick={{ fontSize: 11, fill: 'var(--color-text)' }}
            />
            <Tooltip contentStyle={ESTILO_TOOLTIP} cursor={{ fill: 'var(--color-surface-high)' }} />
            <Bar dataKey="valor" fill={COLORES.danger} radius={[0, 4, 4, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </PanelGrafica>
  );
}

/** Distribución horaria de capturas, en línea sobre las 24 horas del día. */
export function GraficaCapturasPorHora({ datos }: { datos: GraficasReporte['capturasPorHora'] }) {
  const total = datos.reduce((suma, punto) => suma + punto.valor, 0);

  return (
    <PanelGrafica
      titulo="Capturas por hora"
      subtitulo="A qué horas del día se registra la evidencia"
    >
      {total === 0 ? (
        <GraficaVacia mensaje="No hay capturas en el periodo." />
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={datos} margin={{ left: -16, right: 8 }}>
            <CartesianGrid vertical={false} stroke={COLORES.borde} />
            <XAxis dataKey="etiqueta" interval={3} {...ejeComun} />
            <YAxis allowDecimals={false} {...ejeComun} />
            <Tooltip contentStyle={ESTILO_TOOLTIP} />
            <Line
              type="monotone"
              dataKey="valor"
              stroke={COLORES.accent}
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </PanelGrafica>
  );
}

/** GB acumulados de evidencia a lo largo del periodo, en área. */
export function GraficaGbAcumulados({ datos }: { datos: GraficasReporte['gbAcumulados'] }) {
  const totalGb = datos[datos.length - 1]?.valor ?? 0;

  return (
    <PanelGrafica
      titulo="Almacenamiento acumulado"
      subtitulo="Crecimiento de la evidencia en el periodo"
      extra={
        <span className="text-accent cifras-tabulares text-sm font-semibold">
          {totalGb.toFixed(2)} GB
        </span>
      }
    >
      {datos.length === 0 ? (
        <GraficaVacia mensaje="No hay evidencia acumulada en el periodo." />
      ) : (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={datos} margin={{ left: -16, right: 8 }}>
            <defs>
              <linearGradient id="gradiente-gb" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-accent)" stopOpacity={0.4} />
                <stop offset="100%" stopColor="var(--color-accent)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={COLORES.borde} />
            <XAxis dataKey="etiqueta" {...ejeComun} />
            <YAxis allowDecimals {...ejeComun} width={40} unit=" GB" />
            <Tooltip
              contentStyle={ESTILO_TOOLTIP}
              formatter={(valor) => [`${valor} GB`, 'Acumulado']}
            />
            <Area
              type="monotone"
              dataKey="valor"
              stroke={COLORES.accent}
              strokeWidth={2}
              fill="url(#gradiente-gb)"
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </PanelGrafica>
  );
}

/** Ventana geográfica del mapa: México y un poco de margen. Grados = unidades del SVG. */
const LIMITES_MEXICO = { oeste: -118.5, este: -86, sur: 14, norte: 33 };

function proyectarX(longitud: number): number {
  return longitud - LIMITES_MEXICO.oeste;
}

function proyectarY(latitud: number): number {
  return LIMITES_MEXICO.norte - latitud;
}

/** Contorno del país ya proyectado, como un único `path`. Se calcula una sola vez. */
const CONTORNO_PROYECTADO = CONTORNO_MEXICO.map((anillo) => {
  const puntos = anillo.map(
    ([longitud, latitud]) => `${proyectarX(longitud).toFixed(2)},${proyectarY(latitud).toFixed(2)}`,
  );
  return `M${puntos.join('L')}Z`;
}).join('');

/**
 * Mapa de calor de las coordenadas de captura sobre el contorno de México: cada celda de
 * la retícula es un círculo cuyo radio crece con las capturas que contiene.
 *
 * Es una demo de viabilidad: enseña si las coordenadas alcanzan y cómo se ven, no un
 * recorrido. Un mapa con calles pide un proveedor de tiles, que no está decidido. Se dibuja
 * en SVG propio y no en recharts porque ahí los ejes se estiran a la tarjeta y el país
 * saldría deformado.
 */
export function GraficaMapaCalorGeo({ datos }: { datos: GraficasReporte['mapaGeo'] }) {
  const { celdas, conGps, total } = datos;
  const ancho = LIMITES_MEXICO.este - LIMITES_MEXICO.oeste;
  const alto = LIMITES_MEXICO.norte - LIMITES_MEXICO.sur;
  const maximo = Math.max(1, ...celdas.map((celda) => celda.capturas));
  // Radio en grados: entre ~10 km para una sola captura y ~60 km para la celda más llena.
  const radio = (capturas: number) => 0.09 + 0.45 * Math.sqrt(capturas / maximo);

  return (
    <PanelGrafica
      titulo="Mapa de calor de capturas"
      subtitulo={`GPS de captura sobre México · ${conGps} de ${total} capturas con coordenadas`}
      alto={300}
    >
      {celdas.length === 0 ? (
        <GraficaVacia mensaje="No hay capturas con GPS en el periodo." />
      ) : (
        <svg
          viewBox={`0 0 ${ancho} ${alto}`}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full"
          role="img"
          aria-label={`${conGps} capturas con GPS en ${celdas.length} zonas del periodo`}
        >
          <path
            d={CONTORNO_PROYECTADO}
            fill={COLORES.superficie}
            stroke={COLORES.borde}
            strokeWidth={0.05}
            strokeLinejoin="round"
          />
          {celdas.map((celda) => (
            <circle
              key={`${celda.latitud},${celda.longitud}`}
              cx={proyectarX(celda.longitud)}
              cy={proyectarY(celda.latitud)}
              r={radio(celda.capturas)}
              fill={COLORES.accent}
              fillOpacity={0.45}
            >
              <title>
                {`${celda.capturas} ${celda.capturas === 1 ? 'captura' : 'capturas'} · ${celda.latitud}, ${celda.longitud}`}
              </title>
            </circle>
          ))}
        </svg>
      )}
    </PanelGrafica>
  );
}
