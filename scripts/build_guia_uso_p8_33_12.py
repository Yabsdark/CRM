#!/usr/bin/env python3
"""Generate docs/Guia_uso_P8_33-12.docx."""

from __future__ import annotations

from pathlib import Path

import matplotlib.pyplot as plt
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "docs" / "guia_p8_assets"
OUT = ROOT / "docs" / "Guia_uso_P8_33-12.docx"

ACT_BY_STATUS = {
    "En progreso": 8,
    "En revisión": 6,
    "Hecho": 7,
    "Por hacer": 5,
    "Sin Estado": 2,
}
PROGRESS_BY_STATUS = {
    "En progreso": 40,
    "En revisión": 74,
    "Hecho": 100,
    "Por hacer": 0,
}
PROGRESS_BY_RUBRO = {
    "01 Planeación": 86.67,
    "09 Proveedores": 68.33,
    "07 Arrendamientos": 66.67,
    "04 Impuestos favor": 63.33,
    "03 Clientes": 50.0,
    "02 Efectivo": 50.0,
    "05 Inventarios": 46.67,
    "08 Impuestos diferidos": 38.33,
    "06 PPE": 26.67,
}
AVG_HOURS_BY_RUBRO = {
    "05 Inventarios": 9.67,
    "03 Clientes": 8.0,
    "06 PPE": 6.67,
    "08 Impuestos diferidos": 5.67,
    "01 Planeación": 5.33,
    "07 Arrendamientos": 4.67,
    "02 Efectivo": 3.67,
    "09 Proveedores": 3.33,
    "04 Impuestos favor": 2.67,
}
ACT_BY_TYPE = {"A 700-2000+": 9, "B 400-699": 8, "C 100-399": 9, "Sin Tipo": 2}
AVG_HOURS_BY_TYPE = {"A 700-2000+": 8.33, "B 400-699": 5.0, "C 100-399": 3.22}
HOURS_RUBRO_TYPE = {
    "05 Inventarios": {"A": 6, "B": 9, "C": 14},
    "03 Clientes": {"A": 4, "B": 8, "C": 12},
    "06 PPE": {"A": 4, "B": 6, "C": 10},
    "08 Impuestos diferidos": {"A": 3, "B": 5, "C": 9},
    "01 Planeación": {"A": 3, "B": 5, "C": 8},
    "07 Arrendamientos": {"A": 3, "B": 4, "C": 7},
    "02 Efectivo": {"A": 2, "B": 3, "C": 6},
    "09 Proveedores": {"A": 2, "B": 3, "C": 5},
    "04 Impuestos favor": {"A": 2, "B": 2, "C": 4},
}
CAUSES = {
    "Alcance extra": 2,
    "Espera de info (cliente)": 2,
    "Retrabajo por cliente": 2,
    "Complejidad no tipificada": 1,
    "Estimación corta": 2,
    "Ejecución interna": 1,
    "Otro": 1,
}

RUBROS = [
    ("01", "Planeación", "Aceptación, materialidad, estrategia, riesgos iniciales"),
    ("02", "Efectivo", "Circularización bancaria, arqueos, conciliaciones, corte"),
    ("03", "Clientes", "Confirmaciones, antigüedad, estimación de incobrables"),
    ("04", "Impuestos favor", "Cotejo de saldos a favor, eventos posteriores, presentación"),
    ("05", "Inventarios", "Observación física, corte, valuación, deterioro"),
    ("06", "PPE", "Inspección, roll-forward, depreciación, deterioro"),
    ("07", "Arrendamientos", "Contratos, pasivo por arrendamiento, NIF D-5"),
    ("08", "Impuestos diferidos", "Diferencias temporales, tasa ISR, recuperabilidad"),
    ("09", "Proveedores", "Circularización, pasivos no registrados, presentación"),
    ("10", "Beneficios empleados", "PTU, base gravable, peritos actuariales"),
    ("11", "Impuestos por pagar", "ISR causado, pagos provisionales, tasa efectiva"),
    ("12", "Contingencias", "Confirmaciones legales, minutas, riesgos fiscales"),
    ("13", "Capital contable", "Actas, dividendos, reserva legal, CUFIN/CUCA"),
    ("14", "Ingresos", "Detalle de ventas, corte, analíticos, NIF D-1"),
    ("15", "Gastos operación", "Detalle, clasificación, partes relacionadas, corte"),
    ("16", "RIF", "Resultado integral de financiamiento (según catálogo)"),
]


def style_axes(ax, title: str) -> None:
    ax.set_title(title, fontsize=11, pad=10)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.tick_params(labelsize=8)


def make_charts() -> dict[str, Path]:
    ASSETS.mkdir(parents=True, exist_ok=True)
    paths: dict[str, Path] = {}
    plt.rcParams.update({"figure.facecolor": "white", "axes.facecolor": "white", "font.size": 9})

    fig, ax = plt.subplots(figsize=(6.2, 4.2))
    labels = list(ACT_BY_STATUS.keys())
    sizes = list(ACT_BY_STATUS.values())
    colors = ["#7EB6FF", "#F5D76E", "#7DCEA0", "#C39BD3", "#B0B0B0"]
    wedges, _ = ax.pie(sizes, colors=colors, startangle=90, wedgeprops=dict(width=0.45, edgecolor="white"))[:2]
    ax.text(0, 0, f"{sum(sizes)}\nTotal", ha="center", va="center", fontsize=14, fontweight="bold")
    ax.legend(wedges, labels, loc="center left", bbox_to_anchor=(1.0, 0.5), frameon=False)
    ax.set_title("ACT por estado")
    p = ASSETS / "fig_act_por_estado.png"
    fig.tight_layout()
    fig.savefig(p, dpi=160, bbox_inches="tight")
    plt.close(fig)
    paths["act_estado"] = p

    fig, ax = plt.subplots(figsize=(6.2, 3.8))
    xs = list(PROGRESS_BY_STATUS.keys())
    ys = list(PROGRESS_BY_STATUS.values())
    bars = ax.bar(xs, ys, color="#7DCEA0")
    for b, v in zip(bars, ys):
        ax.text(b.get_x() + b.get_width() / 2, v + 2, str(v), ha="center", va="bottom", fontsize=8)
    ax.set_ylim(0, 120)
    ax.set_ylabel("%")
    style_axes(ax, "Avance % por estado")
    fig.tight_layout()
    p = ASSETS / "fig_avance_por_estado.png"
    fig.savefig(p, dpi=160, bbox_inches="tight")
    plt.close(fig)
    paths["avance_estado"] = p

    fig, ax = plt.subplots(figsize=(7.2, 4.0))
    labels = list(PROGRESS_BY_RUBRO.keys())
    vals = list(PROGRESS_BY_RUBRO.values())
    bars = ax.bar(range(len(labels)), vals, color="#76D7C4")
    ax.set_xticks(range(len(labels)))
    ax.set_xticklabels([x.split()[0] for x in labels], rotation=0)
    for b, v in zip(bars, vals):
        ax.text(b.get_x() + b.get_width() / 2, v + 1.5, f"{v:.0f}", ha="center", fontsize=7)
    ax.set_ylim(0, 100)
    ax.set_ylabel("%")
    style_axes(ax, "Avance % por rubro (01-09)")
    fig.tight_layout()
    p = ASSETS / "fig_avance_por_rubro.png"
    fig.savefig(p, dpi=160, bbox_inches="tight")
    plt.close(fig)
    paths["avance_rubro"] = p

    fig, ax = plt.subplots(figsize=(7.0, 4.2))
    labels = list(reversed(list(AVG_HOURS_BY_RUBRO.keys())))
    vals = list(reversed(list(AVG_HOURS_BY_RUBRO.values())))
    ax.barh(labels, vals, color="#5DADE2")
    for i, v in enumerate(vals):
        ax.text(v + 0.15, i, f"{v:.2f}", va="center", fontsize=8)
    style_axes(ax, "Horas promedio por rubro")
    fig.tight_layout()
    p = ASSETS / "fig_horas_prom_rubro.png"
    fig.savefig(p, dpi=160, bbox_inches="tight")
    plt.close(fig)
    paths["horas_rubro"] = p

    fig, ax = plt.subplots(figsize=(6.2, 4.2))
    labels = list(ACT_BY_TYPE.keys())
    sizes = list(ACT_BY_TYPE.values())
    colors = ["#5DADE2", "#F7DC6F", "#82E0AA", "#B0B0B0"]
    wedges, _ = ax.pie(sizes, colors=colors, startangle=90, wedgeprops=dict(width=0.45, edgecolor="white"))[:2]
    ax.text(0, 0, f"{sum(sizes)}\nTotal", ha="center", va="center", fontsize=14, fontweight="bold")
    ax.legend(wedges, labels, loc="center left", bbox_to_anchor=(1.0, 0.5), frameon=False)
    ax.set_title("ACT por tipo A / B / C")
    p = ASSETS / "fig_act_por_tipo.png"
    fig.tight_layout()
    fig.savefig(p, dpi=160, bbox_inches="tight")
    plt.close(fig)
    paths["act_tipo"] = p

    fig, ax = plt.subplots(figsize=(6.2, 3.6))
    labels = list(AVG_HOURS_BY_TYPE.keys())
    vals = list(AVG_HOURS_BY_TYPE.values())
    bars = ax.barh(labels, vals, color="#85C1E9")
    for b, v in zip(bars, vals):
        ax.text(v + 0.1, b.get_y() + b.get_height() / 2, f"{v:.2f}", va="center", fontsize=8)
    style_axes(ax, "Horas promedio por tipo A/B/C")
    fig.tight_layout()
    p = ASSETS / "fig_horas_prom_tipo.png"
    fig.savefig(p, dpi=160, bbox_inches="tight")
    plt.close(fig)
    paths["horas_tipo"] = p

    fig, ax = plt.subplots(figsize=(7.2, 4.6))
    rubros = list(HOURS_RUBRO_TYPE.keys())
    a_vals = [HOURS_RUBRO_TYPE[r]["A"] for r in rubros]
    b_vals = [HOURS_RUBRO_TYPE[r]["B"] for r in rubros]
    c_vals = [HOURS_RUBRO_TYPE[r]["C"] for r in rubros]
    y = range(len(rubros))
    ax.barh(y, a_vals, color="#6C3483", label="A 700-2000+")
    ax.barh(y, b_vals, left=a_vals, color="#9B59B6", label="B 400-699")
    left_ab = [a + b for a, b in zip(a_vals, b_vals)]
    ax.barh(y, c_vals, left=left_ab, color="#D2B4DE", label="C 100-399")
    ax.set_yticks(list(y))
    ax.set_yticklabels(rubros, fontsize=8)
    ax.legend(loc="lower right", fontsize=8, frameon=False)
    style_axes(ax, "Horas por rubro x tipo A/B/C")
    fig.tight_layout()
    p = ASSETS / "fig_horas_rubro_tipo.png"
    fig.savefig(p, dpi=160, bbox_inches="tight")
    plt.close(fig)
    paths["horas_rubro_tipo"] = p

    fig, ax = plt.subplots(figsize=(6.4, 4.2))
    labels = list(CAUSES.keys())
    sizes = list(CAUSES.values())
    colors = ["#5DADE2", "#F5B7B1", "#AED6F1", "#F9E79F", "#F5CBA7", "#82E0AA", "#C39BD3"]
    wedges, _ = ax.pie(sizes, colors=colors, startangle=90, wedgeprops=dict(width=0.45, edgecolor="white"))[:2]
    ax.text(0, 0, f"{sum(sizes)}\nTotal", ha="center", va="center", fontsize=14, fontweight="bold")
    ax.legend(wedges, labels, loc="center left", bbox_to_anchor=(1.0, 0.5), frameon=False, fontsize=8)
    ax.set_title("Causas de desviación")
    p = ASSETS / "fig_causas.png"
    fig.tight_layout()
    fig.savefig(p, dpi=160, bbox_inches="tight")
    plt.close(fig)
    paths["causas"] = p

    return paths


def set_run_font(run, size=11, bold=False, color=None) -> None:
    run.font.name = "Calibri"
    run._element.rPr.rFonts.set(qn("w:eastAsia"), "Calibri")
    run.font.size = Pt(size)
    run.bold = bold
    if color:
        run.font.color.rgb = color


def add_heading(doc: Document, text: str, level: int = 1) -> None:
    h = doc.add_heading(text, level=level)
    for run in h.runs:
        run.font.color.rgb = RGBColor(0x1A, 0x1A, 0x2E)


def add_para(doc: Document, text: str, bold: bool = False, size: int = 11) -> None:
    p = doc.add_paragraph()
    run = p.add_run(text)
    set_run_font(run, size=size, bold=bold)
    p.paragraph_format.space_after = Pt(8)


def add_bullets(doc: Document, items: list[str]) -> None:
    for item in items:
        p = doc.add_paragraph(style="List Bullet")
        run = p.add_run(item)
        set_run_font(run, size=11)


def add_numbered(doc: Document, items: list[str]) -> None:
    for item in items:
        p = doc.add_paragraph(style="List Number")
        run = p.add_run(item)
        set_run_font(run, size=11)


def add_figure(doc: Document, path: Path, caption: str, width: float = 5.9) -> None:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run()
    run.add_picture(str(path), width=Inches(width))
    cap = doc.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = cap.add_run(caption)
    set_run_font(r, size=9, bold=True, color=RGBColor(0x55, 0x55, 0x55))
    cap.paragraph_format.space_after = Pt(12)


def add_table(doc: Document, headers: list[str], rows: list[list[str]], col_widths: list[float] | None = None) -> None:
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = "Table Grid"
    for i, h in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = ""
        run = cell.paragraphs[0].add_run(h)
        set_run_font(run, size=10, bold=True)
    for r_i, row in enumerate(rows):
        for c_i, val in enumerate(row):
            cell = table.rows[r_i + 1].cells[c_i]
            cell.text = ""
            run = cell.paragraphs[0].add_run(val)
            set_run_font(run, size=9)
    if col_widths:
        for row in table.rows:
            for idx, w in enumerate(col_widths):
                row.cells[idx].width = Inches(w)
    doc.add_paragraph()


def build_doc(charts: dict[str, Path]) -> None:
    doc = Document()
    section = doc.sections[0]
    section.top_margin = Inches(0.85)
    section.bottom_margin = Inches(0.85)
    section.left_margin = Inches(0.9)
    section.right_margin = Inches(0.9)

    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = title.add_run("P8 33-12 · v2 A/B/C")
    set_run_font(r, size=22, bold=True, color=RGBColor(0x1A, 0x1A, 0x2E))

    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = sub.add_run("Guía de uso: papeles de trabajo, rubros, gráficas y captura")
    set_run_font(r, size=13, bold=True)

    meta = doc.add_paragraph()
    meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = meta.add_run(
        "Versión 1.0  ·  21 de agosto de 2026  ·  Idioma: Español\n"
        "Tipo: Procedimiento operativo / manual de usuario\n"
        "Fuente: página Notion «P8 33-12 · v2 A/B/C (2)»"
    )
    set_run_font(r, size=10, color=RGBColor(0x55, 0x55, 0x55))

    add_para(
        doc,
        "Esta guía explica cómo leer y usar la página de seguimiento y el catálogo de actividades "
        "de P8 33-12: qué es cada rubro, qué miden las gráficas, cómo interpretar tipos A/B/C, "
        "cómo registrar trabajo (papeles de trabajo / ACT) y qué revisar antes de cerrar un engagement.",
    )
    add_para(
        doc,
        "AVISO OPERATIVO: en varias capturas aparece el mensaje «La base de datos original se movió "
        "a la papelera y no se puede editar». Mientras la BD fuente esté en la papelera, las gráficas "
        "pueden verse, pero la captura nueva quedará bloqueada. Restaure o reconecte la base antes de "
        "cargar horas/estados. Esta guía NO modifica Notion; solo documenta el uso.",
        bold=True,
    )

    add_heading(doc, "1. Para qué sirve esta página", 1)
    add_para(doc, "P8 33-12 es un tablero + catálogo de auditoría/contabilidad. Combina:")
    add_bullets(
        doc,
        [
            "Seguimiento: métricas y gráficas de avance, horas, estados, tipos A/B/C y causas de desviación.",
            "Catálogo de Actividades (~203 procedimientos): lista de papeles de trabajo / ACT por rubro (01-18 y 90).",
            "Flujo de registro indicado en la propia página: Seguimiento → Captura.",
        ],
    )
    add_para(
        doc,
        "Público: quien ejecuta el expediente (staff) y quien supervisa (encargado/socio). "
        "No sustituye el juicio profesional ni las NIA/NIF; las referencia.",
    )

    add_heading(doc, "2. Mapa de la página (arriba → abajo)", 1)
    add_numbered(
        doc,
        [
            "Tabla resumen del proyecto: Proyecto, Avance %, Casilla, Causa de desviación, Cliente, Empresa.",
            "Bloques Seguimiento: donas, barras y KPIs de ACT, avance %, horas y desviaciónes.",
            "Sección Por rubro (01-09) y desgloses por tipo A/B/C / filtros de horas.",
            "Catálogo de Actividades: vistas filtradas por rubro (01-18 y 90) con columnas de procedimiento, "
            "descripción, aseveración y referencia NIA/NIF.",
        ],
    )
    add_para(
        doc,
        "Regla práctica: explore el catálogo por rubro; registre evidencia en Captura; valide el efecto "
        "en Seguimiento (gráficas y %).",
    )

    add_heading(doc, "3. Papeles de trabajo y columnas del catálogo", 1)
    add_para(
        doc,
        "Cada fila del Catálogo de Actividades es un procedimiento (papel de trabajo / ACT). "
        "Al abrirlo se trabaja la evidencia de ese paso. Columnas típicas:",
    )
    add_table(
        doc,
        ["Columna", "Qué significa", "Qué hacer usted"],
        [
            ["Procedimiento", "Nombre del ACT (abre la página del papel).", "Abrir, ejecutar y documentar hallazgos."],
            ["Descripción", "Instrucción breve de qué probar o revisar.", "Seguirla; ampliar en el papel si hace falta."],
            [
                "Aseveración cubierta",
                "Letras E, I, V, P, C, D, etc. (objetivos de auditoría).",
                "Confirmar que la prueba cubre esa aseveración.",
            ],
            ["Referencia NIA/NIF", "Norma que sustenta el procedimiento.", "Consultarla ante duda técnica."],
            ["Guia / no. de papel", "Código de working paper (cuando exista).", "Usarlo para indexar evidencia y archivos."],
        ],
        [1.6, 2.4, 2.2],
    )
    add_para(doc, "Glosario rápido de aseveraciónes (letras más frecuentes):", bold=True)
    add_table(
        doc,
        ["Código", "Significado usual"],
        [
            ["E", "Existencia / ocurrencia"],
            ["I / C", "Integridad / completitud"],
            ["V", "Valuación / medición"],
            ["P", "Presentación y revelación"],
            ["D", "Derechos y obligaciones"],
            ["N/A", "No aplica (p. ej. planeación pura)"],
        ],
        [1.2, 4.8],
    )
    add_bullets(
        doc,
        [
            "Use Nuevo solo si el socio autoriza un procedimiento adicional al catálogo estándar.",
            "No invente rubros fuera de la numeración 01-18 / 90: rompe filtros y gráficas.",
            "El texto de la página indica: «Para registrar trabajo: Seguimiento → Captura».",
        ],
    )

    add_heading(doc, "4. Rubros del catálogo", 1)
    add_para(
        doc,
        "Los rubros agrupan los papeles de trabajo por area de estados financieros / proceso. "
        "En Seguimiento, las gráficas de avance y horas suelen enfocarse primero en 01-09; "
        "el catálogo continua hasta 16+ (y referencias a 17-18 y 90 en el indice).",
    )
    add_table(
        doc,
        ["#", "Rubro", "Contenido típico"],
        [[a, b, c] for a, b, c in RUBROS],
        [0.6, 1.7, 4.0],
    )
    add_para(
        doc,
        "Cómo explorar: abra cada bloque «Catálogo de Actividades» bajo el rubro (Lista/Tabla). "
        "Las vistas ya vienen filtradas por número de rubro. Complete los ACT en orden lógico "
        "(planeación → rubros de balance → resultados), salvo instrucción del encargado.",
    )

    add_heading(doc, "5. Tipos A / B / C", 1)
    add_para(
        doc,
        "A/B/C clasifican el tamaño o intensidad del engagement (escala de horas / complejidad). "
        "En las capturas aparecen así:",
    )
    add_table(
        doc,
        ["Tipo", "Rango mostrado", "Cómo usarlo"],
        [
            ["A", "700-2000+", "Engagements grandes; suelen concentrar más horas por ACT."],
            ["B", "400-699", "Engagements medianos."],
            ["C", "100-399", "Engagements más chicos / alcance acotado."],
            ["Sin Tipo A/B/C", "—", "Falta clasificar; distorsiona donas y filtros de horas."],
        ],
        [1.2, 1.5, 3.5],
    )
    add_para(
        doc,
        "Asigne el tipo en Captura según la tipificación del despacho. Luego use las gráficas "
        "«por tipo» y los filtros «Horas por rubro · Tipo A/B» para comparar esfuerzo relativo.",
    )

    add_heading(doc, "6. Guía de gráficas y métricas", 1)
    add_para(
        doc,
        "Las figuras siguientes recrean la logica de las vistas de Seguimiento con valores "
        "ilustrativos tomados de las capturas (totales ~28 ACT, suma de horas ~149, etc.). "
        "En su workspace los números cambiaran al capturar; la lectura es la misma.",
    )

    add_heading(doc, "6.1 ACT por estado (dona)", 2)
    add_figure(doc, charts["act_estado"], "Figura 1. Distribución de ACT por estado (Total = conteo de actividades).")
    add_para(
        doc,
        "Qué mide: cuántos ACT hay en cada estado (En progreso, En revisión, Hecho, Por hacer, Sin Estado).",
    )
    add_para(
        doc,
        "Cómo interpretarla: un anillo con muchos «Por hacer» / «Sin Estado» indica backlog o mala captura. "
        "«En revisión» alto sugiere cuello de botella de supervisión.",
    )
    add_para(doc, "Qué debe estar lleno: propiedad Estado en cada ACT. Sin estado → segmento gris.")

    add_heading(doc, "6.2 Avance % por estado (barras)", 2)
    add_figure(doc, charts["avance_estado"], "Figura 2. Avance % promedio agrupado por estado.")
    add_para(
        doc,
        "Qué mide: el % de avance promedio de los ACT que comparten el mismo estado. "
        "En la captura de ejemplo: En progreso 40, En revisión 74, Hecho 100, Por hacer 0.",
    )
    add_para(
        doc,
        "Cómo interpretarla: si un ACT está «Hecho» pero el % no es 100, corrija el campo Avance %. "
        "Si está «Por hacer» con % > 0, alinee estado y avance.",
    )

    add_heading(doc, "6.3 Promedio de horas y suma de horas", 2)
    add_para(
        doc,
        "KPIs numéricos del bloque Horas. En las capturas: Promedio de Horas ≈ 5,52 y Suma de Horas = 149. "
        "El promedio responde «cuánto esfuerzo típico por ACT?»; la suma, «cuánto llevamos acumulado?».",
    )
    add_para(
        doc,
        "Qué debe estar lleno: campo Horas (o equivalente) en Captura. Ceros y vacios bajan el promedio "
        "y ocultan sobrecarga real.",
    )

    add_heading(doc, "6.4 Avance % por rubro (01–09)", 2)
    add_figure(
        doc,
        charts["avance_rubro"],
        "Figura 3. Avance % por rubro — ejemplo de captura (Planeación alto, PPE bajo).",
    )
    add_para(
        doc,
        "Qué mide: progreso medio de los ACT de cada rubro. Sirve para priorizar supervisión: "
        "rubros bajos (p. ej. PPE) requieren foco; rubros altos pueden estar listos para cierre.",
    )

    add_heading(doc, "6.5 ACT por rubro y estado (barras apiladas)", 2)
    add_para(
        doc,
        "Vista «ACT por rubro y estado»: por cada rubro muestra cuántos ACT estan En progreso / "
        "En revisión / Hecho / Por hacer / Sin Estado. Ideal para detectar rubros «atascados en revision» "
        "o con muchos sin estado.",
    )
    add_para(
        doc,
        "Qué debe estar lleno: Rubro + Estado en todos los ACT. «Sin Rubro» aparece como categoría aparte "
        "y ensucia el análisis.",
    )

    add_heading(doc, "6.6 Horas promedio por rubro", 2)
    add_figure(
        doc,
        charts["horas_rubro"],
        "Figura 4. Horas promedio por rubro (Inventarios suele concentrar más esfuerzo).",
    )
    add_para(
        doc,
        "Qué mide: intensidad de tiempo por área. Valores altos (Inventarios, Clientes) pueden ser normales "
        "por complejidad, o señal de ineficiencia / alcance extra — cruce con Causas de desviación.",
    )

    add_heading(doc, "6.7 ACT por rubro (dona) y ACT por tipo A/B/C", 2)
    add_figure(doc, charts["act_tipo"], "Figura 5. Conteo de ACT por tipo A / B / C (misma base de ~28 ACT).")
    add_para(
        doc,
        "La dona por rubro reparte el mismo total entre 01-09 (y Sin Rubro). La dona por tipo muestra "
        "cuántos ACT estan tipificados A, B o C. Ambos totales deben cuadrar con el conteo global de ACT.",
    )

    add_heading(doc, "6.8 Horas promedio por tipo A/B/C", 2)
    add_figure(
        doc,
        charts["horas_tipo"],
        "Figura 6. Intensidad de horas según tamaño A/B/C (A > B > C en el ejemplo).",
    )
    add_para(
        doc,
        "Lectura esperada: A consume más horas promedio que B y C. Si C supera a A, revise tipificación "
        "o captura de horas.",
    )

    add_heading(doc, "6.9 Horas por rubro × tipo (apiladas) y filtros Tipo A/B", 2)
    add_figure(
        doc,
        charts["horas_rubro_tipo"],
        "Figura 7. Horas por rubro desglosadas por tipo A/B/C (apiladas).",
    )
    add_para(
        doc,
        "Qué mide: dentro de cada rubro, cuántas horas vienen de engagements A, B o C. "
        "Las vistas filtradas «Horas por rubro · Tipo A» / «Tipo B» aíslan una sola serie "
        "(útiles para comparar plantillas o presupuestos por tamaño).",
    )

    add_heading(doc, "6.10 Causas de desviación", 2)
    add_figure(doc, charts["causas"], "Figura 8. Dona de causas de desviación (Total = desviaciónes registradas).")
    add_para(
        doc,
        "Categorías vistas en captura: Alcance extra, Espera de info (cliente), Retrabajo por cliente, "
        "Complejidad no tipificada, Estimación corta, Ejecución interna, Otro.",
    )
    add_para(
        doc,
        "Cómo usarla: al marcar casilla de desviación en el resumen o en el ACT, elija la causa. "
        "Sirve para juntas de post-mortem y para ajustar presupuestos A/B/C del siguiente ciclo.",
    )

    add_heading(doc, "7. Cómo llenarlo (procedimiento operativo)", 1)
    add_numbered(
        doc,
        [
            "Abra la página P8 33-12 · v2 A/B/C (2) y confirme que la base de datos fuente no esté en la papelera.",
            "En Catálogo de Actividades, elija el rubro (p. ej. 02 Efectivo) y abra el procedimiento/ACT.",
            "Ejecute la prueba según Descripción y NIA/NIF; adjunte evidencia en el papel.",
            "En Captura (vía Seguimiento → Captura) registre: Estado, Avance %, Horas, Rubro, Tipo A/B/C "
            "y, si aplica, Causa de desviación.",
            "Regrese a Seguimiento y verifique que donas/barras/KPIs reflejen el cambio.",
            "Repita por rubro hasta completar el alcance; use Avance % por rubro como checklist visual de cierre.",
        ],
    )
    add_para(doc, "Checklist de cierre del engagement:", bold=True)
    add_bullets(
        doc,
        [
            "0 ACT en Sin Estado / Sin Rubro / Sin Tipo (salvo justificación).",
            "Rubros del alcance con Avance % coherente con Hecho.",
            "Suma de horas revisada vs presupuesto A/B/C.",
            "Desviaciónes con causa asignada y comentario.",
            "Papeles indexados (no. de working paper) y evidencia archivada.",
        ],
    )

    add_heading(doc, "8. Glosario y FAQ", 1)
    add_heading(doc, "8.1 Glosario", 2)
    add_table(
        doc,
        ["Término", "Definición en esta página"],
        [
            ["ACT", "Actividad / procedimiento del catálogo; unidad que alimenta las gráficas."],
            ["Rubro", "Área numerada (01-18 / 90) que agrupa ACT del expediente."],
            ["Papel de trabajo", "Documentación del procedimiento (página del ACT + evidencia)."],
            ["Aseveración", "Objetivo de auditoría cubierto por la prueba (E, I, V, P...)."],
            ["Tipo A/B/C", "Clasificación de tamaño/intensidad del engagement."],
            ["Desviación", "Apartamiento vs plan (alcance, tiempos, estimación); lleva causa."],
            ["Seguimiento", "Bloque de métricas/gráficas de la página."],
            ["Captura", "Registro operativo de estados, horas y campos del ACT."],
        ],
        [1.5, 4.8],
    )

    add_heading(doc, "8.2 FAQ", 2)
    add_para(doc, "¿Por qué no puedo editar / capturar?", bold=True)
    add_para(
        doc,
        "Si aparece el aviso de base en la papelera, restaure la BD o use «Ver base de datos» para "
        "reconectar la fuente. Sin eso, las vistas quedan en solo lectura.",
    )
    add_para(doc, "¿Por qué hay ACT sin rubro o sin estado?", bold=True)
    add_para(
        doc,
        "Faltó clasificar al crear/importar. Complételos: afectan donas, apiladas y filtros.",
    )
    add_para(doc, "El Avance % no sube aunque trabajé…", bold=True)
    add_para(
        doc,
        "Actualice el campo Avance % (no basta con cambiar Estado). Luego refresque la vista de Seguimiento.",
    )
    add_para(doc, "¿Debo crear procedimientos nuevos?", bold=True)
    add_para(
        doc,
        "Solo con autorización. El catálogo estándar (~203) ya cubre el alcance P8; agregar sin control "
        "rompe comparabilidad entre engagements A/B/C.",
    )

    add_heading(doc, "9. Resumen en una frase", 1)
    add_para(
        doc,
        "Elija rubro → abra el ACT → capture estado/horas/tipo/desviación → valide en Seguimiento. "
        "Las gráficas no se «llenan solas»: reflejan la calidad de su captura.",
        bold=True,
    )

    footer = doc.add_paragraph()
    r = footer.add_run(
        "Documento generado para uso interno a partir de la estructura visible en "
        "P8 33-12 · v2 A/B/C (2). No altera la página de Notion."
    )
    set_run_font(r, size=9, color=RGBColor(0x77, 0x77, 0x77))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUT)
    print(f"Wrote {OUT}")


def main() -> None:
    charts = make_charts()
    build_doc(charts)


if __name__ == "__main__":
    main()
