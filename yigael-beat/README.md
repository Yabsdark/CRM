# Beat para Ardour — Yigael

Archivos MIDI listos para importar (90 BPM, 8 compases, Am → F → C → G).

## Archivos

| Archivo | Contenido |
|---------|-----------|
| `01-bateria.mid` | Kick, snare, hi-hat |
| `02-bajo.mid` | Línea de bajo |
| `03-acordes.mid` | Acordes Am, F, C, G |
| `yigael-beat-completo.mid` | Los 3 en un solo archivo (3 pistas) |

## Importar en Ardour (2 minutos)

1. Copia esta carpeta a tu PC (descarga desde el agente o clona el repo).
2. En Ardour, crea 3 **Pistas MIDI** con **ACE Fluid Synth** (o Reasonable Synth):
   - `Batería`
   - `Bajo`
   - `Acordes`
3. Carga un soundfont en Fluid Synth: `/usr/share/sounds/sf2/FluidR3_GM.sf2`
4. **Sesión → Importar** (o arrastra el `.mid` al timeline).
5. Asigna cada pista del MIDI a la pista correcta de Ardour.

### Arrastrar y soltar (más fácil)

1. Abre el explorador de archivos junto a Ardour.
2. Arrastra `01-bateria.mid` sobre la pista **Batería**.
3. Arrastra `02-bajo.mid` sobre **Bajo**.
4. Arrastra `03-acordes.mid` sobre **Acordes**.
5. **◀◀** al inicio → **Play**.

## Regenerar

```bash
python3 generate_beat.py
```
