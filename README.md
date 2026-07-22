# BoxProgram — Generador de programación de CrossFit (MVP)

Genera la programación diaria, semanal o mensual de un box de CrossFit
(**calentamiento + WOD + estiramientos**) con el **coach en control**: la app
propone un borrador inteligente, el coach revisa, ajusta reps o ejercicios,
aprueba e imprime/exporta para la pizarra.

Construido con **Next.js 16 (App Router) + TypeScript + Tailwind CSS v4**.
Listo para desplegar en **Vercel**.

## Qué incluye este MVP

- **Perfiles de atleta:** clase normal, competidor, principiante/adaptado.
- **Horizontes:** día, semana y mes (el mes se ajusta semana a semana con
  "Regenerar esta semana").
- **Modos:** automático (la app programa sola) y guiado (el coach fija la
  modalidad/patrón a enfatizar y la app arma todo alrededor).
- **Estructura de sesión:** calentamiento específico, fuerza/habilidad opcional
  (según perfil y duración), WOD y cool-down.
- **Adaptación por duración:** 45 a 120 min.
- **Estructura semanal con días de descanso** (según días/semana).
- **WOD con 2–3 niveles de escalado** (Rx / Intermedio / Escalado).
- **Limitaciones específicas por cliente:** se excluyen los movimientos que
  estresan las zonas indicadas (hombro, rodilla, espalda baja, etc.).
- **Motor de variedad / anti-repetición:** rota modalidades (M/G/W), dominios de
  tiempo (corto/medio/largo) y patrones de movimiento, y evita repetir estímulos
  en días consecutivos. Cada WOD muestra *por qué* el motor lo eligió.
- **Edición:** cambiar ejercicios (alternativas del mismo patrón) y ajustar reps.
- **Exportar/Imprimir** (botón "Imprimir / PDF") con vista limpia para la pizarra.
- Nombres de movimientos en **inglés**; interfaz y explicaciones en **español**.

## Estructura del código

```
app/            Páginas y layout (App Router)
  page.tsx      Orquestador de la app (estado, generar, editar, imprimir)
components/
  ConfigPanel.tsx     Panel de configuración
  SessionDetail.tsx   Detalle de una sesión (bloques + escalados + edición)
lib/
  types.ts      Modelo de dominio
  exercises.ts  Base de ejercicios semilla (curada y etiquetada)
  engine.ts     Motor de generación (variedad, perfiles, escalados, etc.)
  rng.ts        Aleatoriedad controlada (semilla reproducible)
  labels.ts     Etiquetas en español
  render.ts     Formateo de prescripciones a texto
scripts/test.ts Script de prueba del motor (npx tsx scripts/test.ts)
```

## Correr en local

```bash
npm install
npm run dev        # http://localhost:3000
```

Otros comandos:

```bash
npm run build      # build de producción
npm start          # servir el build
npx tsx scripts/test.ts   # prueba del motor por consola
```

## Desplegar en Vercel

Opción recomendada (GitHub → Vercel):

1. Crea un repositorio en GitHub y sube este proyecto:
   ```bash
   git init && git add . && git commit -m "MVP BoxProgram"
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/<tu-repo>.git
   git push -u origin main
   ```
2. En https://vercel.com → **Add New… → Project** → importa el repo.
3. Vercel detecta Next.js automáticamente (sin configuración extra) → **Deploy**.

Alternativa (CLI):

```bash
npm i -g vercel
vercel          # sigue las indicaciones
vercel --prod   # despliegue a producción
```

## Próximos pasos

- **Conectar Supabase** como base de datos real de ejercicios (hoy la base es
  una semilla curada en `lib/exercises.ts`). El modelo de `Exercise` ya está
  pensado para mapearse a una tabla.
- **Gráficos/video por movimiento** (campo `media` ya previsto en el modelo).
- **Guardar y versionar programaciones**, y envío al coach que dicta la clase.
- **Autenticación** y multi-box.

## Notas de diseño

El motor es determinista por **semilla**: la misma configuración + semilla
produce el mismo plan, y "Nueva variación" / "Regenerar esta semana" cambian la
semilla para obtener una programación distinta pero igual de balanceada.

## Autenticación y multi-club (Supabase)

La app tiene **login por email/contraseña** y está organizada por **club (box)**:
cada usuario pertenece a uno o más clubes con un **rol** (dueño o coach), y los
datos (programaciones guardadas, atletas, resultados) están **aislados por club**
mediante políticas de seguridad por fila (RLS) en Postgres.

### Estructura de datos (Supabase)

- `profiles` — perfil del usuario (se crea solo al registrarse).
- `clubs` — el box. Incluye `join_code` (código para invitar) y campos listos
  para cobro futuro: `plan_status`, `plan_tier`, `seat_limit`.
- `memberships` — usuario ↔ club con `role` ('owner' | 'coach'). Es la base para
  cobrar **por usuario / por asiento**.
- `saved_programs` — programaciones guardadas por club.
- `athletes`, `results` — tablas listas para el **seguimiento de performance** de
  atletas (aún sin UI).
- RPC `create_club(club_name)`, `join_club(code)` y trigger que crea el perfil.

### Variables de entorno

Crea un archivo `.env.local` (ya incluido en este paquete) con:

```
NEXT_PUBLIC_SUPABASE_URL=https://iswjpkndkidgwlkpgczu.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
```

En **Vercel**, agrega esas dos variables en Project → Settings → Environment
Variables antes de desplegar.

### Usuario de prueba

Ya hay una cuenta demo lista para entrar (con un club "CrossFit Demo"):

```
Email:      demo@boxprogram.app
Contraseña: boxprogram123
```

O regístrate con tu propio correo y crea tu club.

### Notas de configuración (Supabase Dashboard)

- **Confirmación de email:** si quieres que el registro entre directo (sin
  confirmar correo), desactívalo en Authentication → Providers → Email →
  "Confirm email". Para producción se recomienda dejarlo activo.
- **Leaked password protection:** recomendado activarlo en Authentication →
  Policies (avisado por el linter de Supabase).
