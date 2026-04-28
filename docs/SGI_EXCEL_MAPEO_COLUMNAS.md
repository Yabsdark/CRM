# Mapeo columnas Excel (SGI) → CRM

Referencia al importar o alinear datos desde hojas tipo *Notion / SGI · Comparativa de actividades* con el modelo del CRM.

| Encabezado en Excel | Significado en el CRM / uso |
|--------------------|-----------------------------|
| **Empresa** | Empresa → suele mapear a `idEmpresa` (debe existir en empresas o crearse antes). |
| **Proyectos SGI** | Proyecto → `idProyecto` (el nombre debe coincidir con un proyecto ya creado). |
| **Actividad General** | Actividad de nivel “general” (padre). |
| **Actividad Específica** | Subactividad (hija de la general) → `idActividadPadre`. |
| **Hrs SGI General** | Horas: en el modelo, lo habitual es `duracionEstimadaHoras` (horas plan). Aclarar si aplica solo a la actividad general o también a subactividad vía otra columna. |
| **Fecha inicial Planead** | Fecha inicial → `inicioPlaneado` (formato `YYYY-MM-DD`). |
| **Fecha de Revisión (dependiente)** | Fecha de revisión → rango: `revisionDesde` y/o `revisionHasta` (a veces una sola fecha en `revisionHasta` si no hay ventana). Si en Excel es fórmula, al importar conviene guardar el **valor resuelto** (fecha concreta), no la fórmula. |
| **Responsable** | Responsable → `idResponsable` (recomendable resolver por email o nombre + tabla de usuarios). |
| **Revisa** | Supervisor → según el flujo: `idSupervisorAsignador` o encaje en equipo. |
| **Comentarios** | Comentarios → `descripcion` y/o módulo de colaboración (definir una convención). |

## Notas

- Tener empresas, proyectos y usuarios creados **antes** o durante el import según el script o proceso que uses.
- Si la base de datos se rehace, validar de nuevo claves foráneas y responsables.
