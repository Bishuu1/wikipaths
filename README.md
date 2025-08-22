# Wikipaths

API para encontrar el camino más corto entre dos artículos de Wikipedia.

Para ejecutar esta app puedes usar DevContainer, Docker o ejecutarla directamente.
Para utilizar esta API necesitas configurar dos variables de entorno: **CLOUDFLARE_AUTH_TOKEN** y **CLOUDFLARE_ACCOUNT_ID**.

## DevContainer (Recomendado)

Dev Containers es una tecnología basada en contenedores que permite utilizar imágenes de docker directamente conectadas a VSCode, de esta manera todas las dependencias de desarrollo quedan encapsuladas en el contenedor -incluso las extensiones útilizadas- y no se carga contenido "basura" dentro de la máquina Host.
Para utilizar devcontainer basta con instalar la extensión "Dev Containers" en VSCode/Cursor y Docker.

![DevContainer](image.png)

Una vez instalado, abre la aplicación en un Dev Container desde la Paleta de Comandos del editor → "Reopen in Container". Una vez abierto dentro del devcontainer, solo es necesario ejecutar en la terminal:
```bash
bun install --frozen-lockfile
bun start
```

La aplicación quedara disponible en http://localhost:3000/

## Docker

Como alternativa, puedes construir y ejecutar la app con Docker:
``` bash
docker build -t wikipath .
```
y luego ejecutandola con:
``` bash
docker run -p 3000:3000 wikipath
```

## Utilizando Bun
Para usar esta API de forma nativa, instala [Bun](https://bun.com/docs/installation). Una vez instalado, ejecutar:

```bash
bun install --frozen-lockfile
```
Y para iniciar la aplicación:

```bash
bun run start
```

La API arranca en `http://localhost:3000`.

### Uso de la API
Una vez en ejecución, utilízala mediante la siguiente petición POST:

```bash
curl --location 'localhost:3000/api/wiki' \
--header 'Content-Type: application/json' \
--data '{
    "startPage": "",
    "targetPage": "",
	"lang": ""   
}'
```

Donde **startPage** es el nombre/titulo de la página de inicio, **targetPage** es el nombre/titulo de la página final y el parametro **lang** es el lenguaje en el que se buscara en wikipedia (lang es opcional y por defecto esta en inglés)

# Notas de desarrollo:

## Apuntes

![Apuntes](Apuntes.png)

## LLM

Para el uso del modelo de lenguaje, siguiendo la recomendación, se utilizó Cloudflare Workers AI. La elección del modelo en particular a utilizar se guío basado en https://lmarena.ai/leaderboard/text entre los modelos disponibles en Cloudflare Workers AI. Se probaron algunos (gpt-oss, gemma, deepseek) y se eligió el con mejor relación tiempo de respuesta/calidad. 


