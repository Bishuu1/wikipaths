# Wikipaths

API para encontrar el camino más corto desde un articulo de Wikipedia a otro.

Para ejecutar esta App se puede ejecutar con DevContainer, con docker o directamente con la aplicación.
Para utilizar esta API se requiere tener 2 variables de entorno configuradas: CLOUDFLARE_AUTH_TOKEN y CLOUDFLARE_ACCOUNT_ID

## DevContainer (Recomendado)

Dev Containers es una tecnología basada en contenedores que permite útilizar imágenes de docker directamente conectadas a VSCode, de esta manera todas las dependencias de desarrollo quedan encapsuladas en el contenedor -incluso las extensiones útilizadas- y no se carga contenido "basura" dentro de la máquina Host.
Para utilizar devcontainer basta con instalar la extensión "Dev Containers" en VSCode/Cursor y Docker.

![DevContainer](image.png)

Una vez instalado, hay que abrir la aplicación con la extensión devcontainer mediante la Paleta de Comandos del editor->escribir "Reopen in Container". Una vez abierto dentro del devcontainer, solo es necesario ejecutar en la terminal `bun install --frozen-lockfile` y luego `bun start` para ejecutar la aplicación en http://localhost:3000/


## Docker

Como segunda opción es posible crear esta aplicación utilizando Docker construyendo la imagen con:
``` bash
docker build -t wikipath .
```
y luego ejecutandola con 
``` bash
docker run -p 3000:3000 wikipath
```

## Utilizando Bun
Para utilizar nativamente esta API es necesario instalar [Bun](https://bun.com/docs/installation). Una vez instalado se debe ejecutar:

```bash
bun install --frozen-lockfile
```
Y ejecutar esta aplicación con:

```bash
bun run start
```

La API arranca en `http://localhost:3000`.

### Uso de la API
Una vez en ejecución, utilizar mediante el siguiente petición POST:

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

Para la utilización del modelo de lenguaje, siguiendo la recomendación, se utilizo Cloudflare Workers AI. La elección del modelo en particular a útilizar se guío basado en https://lmarena.ai/leaderboard/text entre los disponibles. Se probaron algunos (gpt-oss, gemma, deepseek) y elegí el con mejor relación tiempo de respuesta/funcionamiento. 


