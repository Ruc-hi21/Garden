# The Unlikely Garden

A 3D garden of white lilies and purple lisianthus that ignores the laws of nature. Stems corkscrew, loop, turn square corners or skip a section altogether, and petals drift off, circle their flower and settle back.

- **Light mode:** a soft sun, slow clouds, adult birds circling overhead, and chicks chirping in their nests.
- **Dark mode:** a night modelled on the real one, with a turning sky of stars, the Milky Way, fireflies that flash in pulses, and the moon in today's actual phase. The birds sleep in their nests.
- **In between:** the sun and moon trade places while the adult birds fly home to roost, or take off for the day.

## Run it

```
npm install
npm run dev
```

Open http://localhost:5173. For a production build, run `npm run build`, then `npm start`, and open http://localhost:3001.

`npm test` checks the API.

## How it fits together

| Folder | What's there |
| --- | --- |
| `src/scene` | The 3D world (React Three Fiber). `flowerGeometry.js` grows each flower from its seed. |
| `src` | The page around it: planting controls, light and dark mode. `api.js` saves through the server, `browserGarden.js` in the browser. |
| `server` | Express API: `GET` and `PUT /api/garden`, `POST /api/flowers`, `DELETE /api/flowers/:id` |
| `shared` | Rules both sides use, such as garden size and the flower limit |

The garden is saved in `data/garden.json`. To begin again with the starter garden, choose **Clear the garden**, then **Reset the garden**.

## Put it on Vercel

Vercel hosts the page but not the Node server, so `vercel.json` builds a version that saves the garden in each visitor's browser instead. Visitors each get their own garden, and it lasts until they clear their browser data. `npm run build:static` makes the same version for any other static host.

## Share the server

The API only accepts connections from this computer. It has no sign-in, so add one before setting `HOST` to make it reachable by others.
