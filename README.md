# wikipaths

API mínima con Bun.

## Ejecutar

Requisitos: Bun instalado.

Desarrollo con recarga en caliente:

```bash
bun run dev
```

Producción/ejecución simple:

```bash
bun run start
```

La API arranca en `http://localhost:3000`.

Rutas:

- `GET /` -> `{ ok: true, message: "Hello from Bun API" }`
- `GET /health` -> `{ status: "ok", uptime: <seconds> }`
- `POST /api/wiki` -> body `{ title: string, lang?: string }` devuelve `{ title, pageid, redirectedFrom, contentmodel, contentformat, content }`

Ejemplo:

```bash
curl -sS -X POST http://localhost:3000/api/wiki \
	-H 'content-type: application/json' \
	-d '{"title": "tree (data structure)#Terminology|tree root", "lang": "en"}' | jq '.title, (.content|strings|.[0:120])'
```