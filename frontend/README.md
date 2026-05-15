# Frontend — CRM

**Tecnologías:** React 19, Vite 8, TypeScript, Tailwind CSS 4, TanStack Query, Motion, React Router 7, Recharts, react-day-picker, date-fns, Socket.IO client, ESLint 9.

Listado completo del monorepo (back + front + herramientas): [README del repositorio](../README.md#tecnologías).

## Desarrollo local (API)

Vite reenvía `/api` a `http://localhost:3000` (ver `vite.config.ts`). Si en la consola de Vite ves **`ECONNREFUSED`** o **`Bad Gateway`** al cargar datos, el **backend Nest no está corriendo** o no escucha en el puerto 3000.

1. En otra terminal: `cd backend` → `npm run start:dev`
2. Debe imprimirse algo como `API http://localhost:3000/api/v1`
3. Si usas otro puerto (`PORT=3001`), cambia el `target` del proxy en `vite.config.ts` para que coincida.

Si el backend **sí** está en marcha pero Nest no termina de levantar por un error de Postgres sobre **`periodo_mes`** en `people_eval_assignments`, desde `backend` ejecuta `npm run db:fix-periodo-mes` (o el script SQL en [Troubleshooting del backend](../backend/README.md#troubleshooting-base-de-datos)).

---

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```


entonces no se como terminara esto pero terminara chicles yo solo se que bajo presion como que le tiran mas a esto no 
 

no manches en europa juegan re pasivos nada emocionante el partido 

entonces plan de vida pa ahorrar nose qe pero al final de el dia bueno es que ya lo sabia pero no me quieor medicar despues de entender que me pongo asi pues tendira snetido  siii acabara el aprtido  creo que en el lol deberian aprender eso  bueno mientras no hagan dragones todo bien el otro aprtido de basket esta controlado este nose todo puede pasar de repenete hacen un daño tremendo los enemigos 

tiene un filo infinito ademas de otros items literal re dificl que remonten esto los investigue y vi claramenten que siempre van 2:0 aunque con barca si era posible pero simplemente pues gg no hay manera de remontar 




esta manipulado para las apuestas osea como puede ser posible
listo con eso es fuaaa le hicieron siiiii a cerrar siii


nais

esto esta a nada de perderse osesa que onda hermano

naaaaaaais  parece que nada mas es hacer eso nada mas que nada  noooooooooooooooooooooooooooooooooooooo

porfavor porfavor porfavor osea es una liga porfavor soy invalido y autista  noooooooooooooooooooooooo
tanto esfuerzo de verdad que tanto esfuerzo pa que vengan unos putos negros a robarme el parlay osea de verdad que les cuesta ya a acabar esto profavor 

hijos de su madre porqueeee estan fallando tanton


osea solo la tienen que dar papito solo porfaovr ya fallo y el tal va a meter gol 

simplemente no sere un tibio y hare lo que sea que tenga uqe pasar va a meter el taltech seguramente par esta quebrado pero quebrado quebrado 

es que ya nada mas se van en concentrar en defender loco 

es que loco pq son tan malos de verdad enserio 

simplementen lo unico que tienen que hacer es atacar al medio no mames

enserio pq tan elnto esot osea queeee

se callo la api o medio tiempo pidieron o fue empate nosee aaaaa

es 1 jugador vs los demas mochilas 


omgggg esto lo decide todo el empate o anotar porfavor tu nunca fallas por eso te pusieron a ti porfavoror la estoy sudando como pueden saber eso siiiiiiiiiiiiiiiiiiii

no mam3s la sude solo defender porfavor vamos parnu solo jueguen
jueguen por su mama por su papa por su vecina pero porfavor juegen no importa el tiempo corre el tiepo corre siii faltaaaaaaaaaaaaaaaaa siiiiiiiiii aseguradas no mam3s la sude no vuelvo a apostar un partido asi no mames que bueno que la cerre 

siii entonces no vienen pq y no se quejan pq me dejan tranquilo no manches ya ni me preguntan me puedo hacer bien wesote literal en el momento y nadie va a cuestionarme pq apuesto bueno la verdad quisiera recuperar lo perdido pero simplemente lo perdi ya lo acepte no va a recuperarse y si sigo insistiendo solo sera perder mas y aprendi que los e-sports literal los momiso


uff casi me cachan pued que perdi 

ya me quiero ir a comer no manches de verdad 


