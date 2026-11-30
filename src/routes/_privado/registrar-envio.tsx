import { createFileRoute } from '@tanstack/react-router';
import { EnviosSection } from '@/features/envios';

export const Route = createFileRoute('/_privado/registrar-envio')({
  component: RegistrarEnvio,
});

/** Alta de envíos del rol Checklist (única sección de ese rol). La guarda de `_privado`
 *  ya la limita; la lista de envíos de Analista/Cliente vive en `/envios`. */
function RegistrarEnvio() {
  return <EnviosSection />;
}
