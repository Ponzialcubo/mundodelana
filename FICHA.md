# Mundo Lana — ficha

Tienda online de **ganchillo hecho a mano** (amigurumis, piezas por encargo) de la dueña, que también lleva el panel.
Web: https://mundolana.es · Panel: https://mundolana.es/admin (detrás de una «puerta» secreta de Caddy, ver abajo).

## Piezas
- **Next.js 16 (App Router) + React 19 + Tailwind 4 + Prisma 6 + PostgreSQL 16.** Código en `src/`, esquema en `prisma/schema.prisma`, migraciones en `prisma/migrations/` (se aplican solas al arrancar: `docker-entrypoint.sh`).
- Ojo: Next 16 tiene cambios respecto a versiones anteriores (`params` y `searchParams` son promesas, `middleware.ts` protege `/admin`). Ver `AGENTS.md`.
- Producción: `docker-compose.prod.yml` (servicios `app` y `db`; contenedores `mundodelana-app-1`, `mundodelana-db-1`). **Nunca** `docker-compose.yml` a secas: es el de desarrollo.
- Desplegar: **push a `main`** → GitHub Actions construye `ghcr.io/ponzialcubo/mundodelana:<sha>` y el VPS lo descarga solo en ≤ 2 min (`/opt/ops-mcp/desplegar.sh mundodelana`, conf en `/opt/ops-mcp/despliegues/`), comprueba `/api/health` y vuelve atrás si falla. **Nunca compilar en el servidor.** Vuelta atrás: `desplegar.sh mundodelana --atras`.
- Salud: `GET /api/health` (comprueba la base de datos). El contenedor tiene healthcheck con ella.
- Fotos y vídeos subidos: volumen `uploads_data` en `/app/uploads`.
- Código también en GitHub (`Ponzialcubo/mundodelana`, rama `main`). `deploy.sh` hace `git pull`: si se usa, antes revisar que no pise cambios hechos en el servidor.
- Administradoras: tabla `Admin`. Entran con contraseña o con Google si el correo (verificado) está en la tabla (`src/lib/admin-google.ts`); al entrar con Google en la tienda, «Mi cuenta» enseña el botón «Panel».
- Caddy: `/opt/caddy/sites/mundolana.es.caddy`. La puerta del panel (`/admin*`, `/api/admin*`) se gestiona con `/opt/ops-mcp/puerta.sh mundolana.es url|on|off`.

## Partes visibles (dónde vive cada cosa)
- Públicas, en `src/app/(public)/`: portada (`page.tsx`), catálogo (`catalogo`, `categoria/[slug]`, `marca/[slug]` = personajes), ficha de producto (`producto/[slug]`), encargos (`encargo`), «Sobre mí» (`sobre-mi`), «Cómo funciona», preguntas frecuentes (`faq`), contacto, fechas especiales (`fechas/[slug]`), textos legales.
- Cuenta de clienta en `src/app/(cuenta)/cuenta/` (pedidos, datos, mensajes). Acceso con email y contraseña o con Google.
- Componentes en `src/components/` (públicos) y `src/components/admin/` (panel). Estilos globales y colores en `src/app/globals.css` (`--color-pink`, `--color-cream`, `--color-ink`… y los del panel `--color-admin-*`).
- **Textos de las páginas**: valores por defecto en `src/lib/site-texts.ts`. La dueña puede sobrescribirlos desde Panel → «Páginas de la web» (tabla `SiteText`). Si una clave tiene fila en `SiteText`, manda la fila y cambiar el código no se verá: en ese caso decirle que lo cambie ella en el panel o proponerle el texto.
- Panel en `src/app/admin/(dashboard)/`, **5 apartados**: Inicio · Clientas (pedidos, mensajes, suscriptoras) · Productos (piezas, categorías, personajes) · Mi web (páginas, fechas especiales) · Instagram (publicar, crear productos con mis fotos). Aparte, Asistente y Ajustes. Menú y pestañas en `src/components/admin/admin-nav.ts` + `SectionTabs.tsx`. Contacto, preguntas, opiniones y textos legales se editan en «Mi web» (campo `form` de `src/lib/site-pages.ts`). `/admin/perfil`, `/diseno`, `/legal` y `/mas` redirigen.
- Regla de Next: un componente con `"use client"` no puede exportar constantes que lea una página de servidor (llegan como referencia, no como valor). Las constantes compartidas van en `src/lib/`.

## Asistente IA (9 nov 2026)
- Panel → «Asistente» (sustituye a «Ideas»; `/admin/ideas` redirige). La dueña habla con la IA y le encarga cambios; los publica el agente del servidor (`/opt/sites/agente/README.md`).
- Puente: `src/lib/asistente.ts` y `src/app/api/admin/asistente/[...ruta]/route.ts` (la clave nunca llega al navegador). Pantallas en `src/components/admin/asistente/`.
- `.env`: `AGENTE_URL`, `AGENTE_KEY` (pasados al contenedor en `docker-compose.prod.yml`).
- Lo que hace el agente aquí se ve en https://agente.sergiolab.es (Apps y tiendas → Mundo Lana). Copias previas a cada cambio: `/opt/backups/agente/mundolana/`.
- ⚠️ El agente modifica el código de esta carpeta. Antes de cambiar algo a mano, partir SIEMPRE del código del servidor.

## IA de los botones del panel (9 nov 2026)
- Ficha de producto con fotos, textos de producto y categoría, posts de redes y prompts de imagen ya **no gastan créditos de la API**: los escribe el agente con su suscripción (`src/lib/ia.ts` → `POST /api/v1/herramientas/generar` del agente).
- Modelos: `sonnet` solo en ficha con fotos y posts de redes (se nota la calidad); `haiku` en el resto. Fotos reducidas a 768 px (antes 1024): mitad de tokens.
- **Sin API de pago, ni de respaldo**: si el agente no responde, el panel dice «prueba en un minuto» y el fallo queda anotado en el agente. La app no tiene `ANTHROPIC_API_KEY` ni el SDK.
- Consumo por tarea en https://agente.sergiolab.es → Ajustes y consumo (filas «IA · …»).
- Cambios en la web o el panel: siempre por el Asistente (tickets), nunca con llamadas a la API desde la app.

## Rediseño con lana en 3D (31 dic 2026)
- Colores del logo (rosa, lila, tinta berenjena) en `globals.css`; letra Young Serif (títulos de la tienda) y Figtree (textos y todo el panel, clase `.panel`), en `src/app/fonts`. Borde festoneado: clases `scallop-b` / `scallop-t` con `--band`.
- **Piezas en 3D (three.js)**: `src/lib/wool/crochet.ts` teje cada pieza punto a punto (globo, osito, conejo, flor, corazon, estrella, calabaza, arbol, donut, ovillo); `src/components/public/wool/WoolPiece.tsx` las muestra. three.js solo se descarga cuando la pieza va a verse; sin WebGL o con ahorro de datos sale la imagen fija de `public/lana/`. Con «reducir movimiento» no se mueven y en móviles lentos bajan de calidad solas. Qué pieza y colores lleva cada bloque o fecha: `src/lib/wool/colors.ts`.
- Cabecera de las páginas: `PageBanner` (pieza 3D) o `SplitHero` (la foto de Elvira si la ha subido; si no, pieza 3D). Las fotos «hero» subidas en el panel salen ahora en el banner final de la portada (`IdeaBanner`).
- **Ficha de producto**: fotos + precio y botón «Rellenar con IA» (`/api/admin/productos/autorrellenar`), que escribe nombre, textos, materiales, categoría, personaje, relacionados y Google. Nunca pisa lo que haya escrito ella; se puede deshacer o pedir otra versión. En la lista, «Completar con IA» abre la ficha con `?ia=1`.

## Segunda vuelta: interactiva, rápida y panel sencillo (31 dic 2026)
- **Portada**: el globo se desteje en dos ovillos al bajar y se teje al subir (`HomeHero`, `scene.ts` → `setProgress`), se gira con la tira de hilo (`TurnStrip`) o arrastrándolo, y los puntos reaccionan al dedo (`feelTouch` en `crochet.ts`). 
- **Carga**: cada pieza 3D enseña desde el principio su foto (`public/lana/p/*-{240,448,640}.webp`, lista en `src/lib/wool/posters.json`); three.js solo se descarga con el primer movimiento del visitante. Una combinación nueva de pieza y color necesita su foto o usará la genérica `public/lana/<pieza>.webp`.
- **Fotos**: al subirlas se pasan a WebP y se preparan los tamaños de la tienda (`src/lib/warm-image.ts`); si cambian tamaños o calidades, cambiar también `scripts/warm-images.sh`.
- **SEO**: datos para Google en `src/components/JsonLd.tsx` y `OrganizationJsonLd.tsx` (producto solo si tiene precio); título y descripción de la portada salen de Ajustes (antes no se usaban); imagen al compartir `public/og.jpg` (`src/lib/og.ts`); descripciones cortas se completan con `fullDescription`.
- Contraste: texto secundario como mínimo `text-ink/70`.

## El mundo de lana y «Elígelo a tu gusto» real (31 dic 2026)
- La bola de la portada es la Tierra: `world()` en `crochet.ts`, mapa en `src/lib/wool/world-map.ts` (mares, climas), con nubes, árboles, montañas, ballenas y un corazón en Galicia. Colores en `WORLD` (`colors.ts`). Si se cambia algo del globo hay que rehacer su foto (`public/lana/p/globo-*`) y `public/og.jpg`.
- «Elígelo a tu gusto» (`WoolStudio`, ancla `/#a-tu-gusto`): desde el 31-dic-2026 ya no lista el catálogo (lo pidió Sergio). Es foto o texto → cómo quedaría, con invitación a crear cuenta. Los 4 ejemplos son diseños del agente en `public/lana/disenos`. Destacado en el menú, que se abre todo plegado.
- **Diseños con IA en «Elígelo a tu gusto»** (31-dic-2026): el agente del servidor no genera imágenes, así que **escribe la pieza como partes tejidas en JSON** (`src/lib/design-prompt.ts`, sonnet) y nuestro motor de ganchillo la dibuja y la teje (`src/lib/wool/design.ts` valida y limita; `design-recipe.ts` la convierte). Sin coste por imagen; tarda 10-75 s.
  - Cola de uno en uno en `src/lib/designs.ts`, con los límites en `LIMITS`: 1 sin cuenta por navegador (3 al día por IP), 10 al día por cuenta, 80 al día en total. Los fallidos no cuentan.
  - Tabla `Design`; el primero, sin cuenta, va con la cookie `md_visitor` y pasa a la cuenta al entrar (`/acceso?volver=`). `/cuenta/disenos` los lista. La foto del cliente no se guarda; la captura del diseño sí. Cambiar una lana es instantáneo y no gasta IA.
  - Va al encargo con `/encargo?diseno=ID` (`Order.designId`) y se ve en 3D en el pedido del panel.
  - Para afinar las instrucciones: `scripts/probar-disenos.mjs`.

## Patrones de la dueña (31 dic 2026)
- Panel → Productos → **Patrones** (`/admin/patrones`): de una foto o una idea sale la imagen de la pieza y su patrón vuelta a vuelta, con PDF. También desde un pedido con diseño de clienta («Sacar el patrón», sin gastar IA).
- **La IA solo decide las formas** (`PATTERN_SYSTEM` en `src/lib/design-prompt.ts`, sonnet, por el agente; no hay generador de imágenes). Vueltas, puntos, medidas, materiales y montaje los **calcula** `src/lib/patterns/pattern.ts`; la aritmética de cada vuelta está en `stitches.ts` y los hilos y tensiones en `gauge.ts`. Cambiar altura, hilo, tensión o color no gasta IA.
- **La foto se hace en el navegador** de Elvira (`src/lib/patterns/photo.ts`): los mismos puntos del patrón, con luz de estudio y muchas exposiciones sumadas (máx. unos 40 s en equipos lentos). Se guarda en `/uploads` y se repite sola si cambia la pieza (`photo-key.ts`; subir `STUDIO` obliga a rehacerlas todas).
- Tabla `Pattern` (guarda la pieza y las opciones, no las vueltas). PDF: `/admin/patrones/[id]/imprimir`, con la ventana de imprimir.
- Tras tocar el cálculo: `npx tsx scripts/comprobar-patrones.mts [carpeta con diseños] [--ver]` comprueba que todas las vueltas cuadran. Para afinar las instrucciones: `scripts/probar-patrones.mjs`.

## Arreglos
- 2026-11-09: Configuración (`/admin/ajustes`) daba error 500: las pestañas se importaban desde el formulario cliente. Movidas a `src/lib/settings-tabs.ts`.
- 2026-11-09: el `<main>` del panel usa `overflow-x-clip` (con `hidden` no funcionaban las barras fijas al hacer scroll).

## Cambios del asistente
- 2026-11-09: prueba del desplegador (sin cambios visibles).
- 2026-11-09: prueba del desplegador con GitHub Actions (sin cambios visibles).

## Diseño del panel como Colegio (10 nov 2026)
- Móvil: cabecera con menú (cajón con todas las secciones por grupos), título de la pantalla y botón «Agente»; barra inferior con 4 secciones elegidas en **/admin/diseno** y «Nuevo producto» en el centro. Dentro de un chat del asistente no hay barras.
- (31 dic) La barra y la pantalla de entrada ya no se personalizan: el menú son 5 apartados fijos. Solo queda elegir los bloques de Inicio, en Ajustes.
- Diseño guardado en `SiteSettings.panelDesign` (JSON, `src/lib/panel-diseno.ts`; migración `20261111200000_panel_design`, solo añade una columna). API `PUT /api/admin/diseno`. Inicio ordena/oculta sus bloques con CSS `order` según ese diseño. Pantalla al abrir: una vez por visita.
- Asistente: barra de progreso estimado (lista y tarjeta del encargo), botón «Plegar» (vuelve a la última pantalla) y píldora flotante (`asistente/Pildora.tsx`) con los tickets en marcha y el chat plegado.
- Zoom con los dedos + botón «Tamaño normal» (`VueltaZoom` en `AdminSidebar.tsx`).
- Copia previa de la BD: `/opt/backups/mundolana-diseno-*`.
