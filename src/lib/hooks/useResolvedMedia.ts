import { useEffect, useState } from 'react';

import { urlMiniatura } from '@/lib/datos/medios';
import type { Medio } from '@/lib/datos/tipos';

/**
 * Estado de la miniatura de un medio, resuelta desde Firebase Storage.
 * Permanece `null` mientras carga; `string` cuando se resuelve.
 */
export interface ResolvedMedia {
  id: string;
  miniatura: string | null;
}

/**
 * Resuelve la URL de la MINIATURA de un medio para rejillas y tiras de previsualización.
 *
 * Sólo la miniatura: el original a tamaño completo lo pide el visor bajo demanda con
 * `urlOriginal`, no cada tarjeta de la rejilla. Resolver el original aquí duplicaba las
 * llamadas a Storage por cada archivo visible sin que nadie lo consumiera.
 *
 * La capa de datos cachea la URL por ruta (`medios.ts`), así que volver a una vista o
 * paginar no repite la llamada de red.
 *
 * @param medio - El medio (foto/audio) cuya miniatura se va a resolver
 * @returns Objeto con `id` y `miniatura` (null mientras carga)
 */
export function useResolvedMedia(medio: Medio): ResolvedMedia {
  const [resuelto, setResuelto] = useState<ResolvedMedia>({
    id: medio.id,
    miniatura: null,
  });

  useEffect(() => {
    let vivo = true;

    urlMiniatura(medio)
      .catch(() => null)
      .then((miniatura) => {
        if (vivo) {
          setResuelto({ id: medio.id, miniatura });
        }
      });

    return () => {
      vivo = false;
    };
  }, [medio]);

  return resuelto;
}
