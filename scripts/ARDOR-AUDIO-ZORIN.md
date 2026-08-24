# Ardour sin sonido por auriculares (Zorin OS)

Guía corta para el caso: **Ardour abre, pero no suena por auriculares**.

Este entorno Cloud no puede configurar tu PC. Corre el script **en tu Zorin**.

## 1. Ejecutar el helper

```bash
cd /ruta/a/este/repo
chmod +x scripts/ardour-audio-zorin.sh
./scripts/ardour-audio-zorin.sh
```

El script:

- Comprueba PipeWire
- Instala `pipewire`, `pipewire-pulse`, `wireplumber`, `pipewire-jack` (y `qpwgraph` si está en repos)
- Reinicia los servicios de audio de usuario
- Activa un sink de **Headphones / analog** (evita HDMI)
- Desmutea y sube volumen (~80 %)
- Lista dispositivos ALSA (`aplay -l`) y sugiere uno para Ardour
- Imprime la checklist de conexiones JACK

## 2. Ajustes exactos en Ardour

**Window → Audio/MIDI Setup** (o el diálogo al abrir el proyecto):

| Campo | Valor |
|--------|--------|
| Audio system | **JACK** |
| Driver (si aparece) | **ALSA** |
| Device | Tarjeta **analog / Headphones** — **no HDMI** (usa el `hw:X,Y` que imprimió el script) |
| Sample rate | **48000** |
| Buffer size | **512** (si hay xruns → **1024**) |

Opcional (fuerza libs JACK de PipeWire):

```bash
pw-jack ardour
```

## 3. Conectar Master → auriculares (casi siempre es esto)

Ardour puede arrancar el motor **sin cablear** la salida al sistema.

1. **Window → Audio Connections** (o abre `qpwgraph`)
2. Conecta:

   - `ardour:Master/audio_out 1` → `system:playback_1` (a veces `PipeWire:playback_1`)
   - `ardour:Master/audio_out 2` → `system:playback_2`

3. Master fader por encima de −∞, pista sin mute, auriculares enchufados.

## 4. Verificación

Con los auriculares conectados:

```bash
wpctl status
wpctl inspect @DEFAULT_AUDIO_SINK@ | head
aplay -l
speaker-test -c 2 -t wav
```

- Si `speaker-test` **sí** suena y Ardour **no** → faltan las conexiones del paso 3.
- Si `speaker-test` **no** suena → el sink del sistema está mal (HDMI, mute, o dispositivo incorrecto).

## 5. Troubleshooting

| Síntoma | Qué hacer |
|---------|-----------|
| Solo sale por HDMI / monitor | Enchufa auriculares, Settings → Sound → Output = Headphones, o `wpctl set-default <ID>` y re-ejecuta el script |
| Abre pero silencio | Audio Connections: Master → `system:playback_*` |
| Cortes / xruns | Buffer **1024**, cierra apps que usen audio, evita BT si puedes |
| Bluetooth mudo | Conecta BT primero, `wpctl status`, `set-default` al sink BlueZ, re-ejecuta el script |
| Tras instalar JACK “clásico” se rompió el escritorio | No arranques `jackd` a mano; usa PipeWire + `pipewire-jack` |

**No uses** JACK2 como servidor exclusivo (`jackd -d alsa …`) mientras PipeWire gestiona el escritorio: se pelean por la tarjeta.

## 6. Stack recomendado para Ardour en Zorin

```text
Ardour (JACK API)
    → pipewire-jack
        → PipeWire / WirePlumber
            → ALSA (jack de auriculares / analog)
```

PulseAudio solo no es ideal para Ardour; PipeWire ya emula Pulse para el resto del sistema.
