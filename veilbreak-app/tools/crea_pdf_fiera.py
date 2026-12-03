"""PDF «VEILBREAK · La Fiera del Velo»: creature da illustrare con ChatGPT, dai dati di fiera-carte.json."""
import json, sys, unicodedata, re
from pathlib import Path
from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Image, KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

here = Path(__file__).parent
repo = Path(sys.argv[1]); out = Path(sys.argv[2])
data = json.loads((repo / "veilbreak-app/fiera-carte.json").read_text())
pdfmetrics.registerFont(TTFont("Garamond", str(here / "eb-garamond-latin-500-normal.ttf")))
pdfmetrics.registerFont(TTFont("Garamond-Bold", str(here / "eb-garamond-latin-600-normal.ttf")))
pdfmetrics.registerFont(TTFont("Garamond-Italic", str(here / "eb-garamond-latin-500-italic.ttf")))
pdfmetrics.registerFontFamily("Garamond", normal="Garamond", bold="Garamond-Bold", italic="Garamond-Italic", boldItalic="Garamond-Bold")
COPPER = colors.HexColor("#9a5426"); INK = colors.HexColor("#1f1814"); MUTED = colors.HexColor("#5f5045"); BOX = colors.HexColor("#fbf5ee")
base = ParagraphStyle("base", fontName="Garamond", fontSize=12.5, leading=17, textColor=INK)
info = ParagraphStyle("info", parent=base, fontSize=11, leading=14.5)
small = ParagraphStyle("small", parent=base, fontSize=10.5, leading=13.5)
prompt = ParagraphStyle("prompt", parent=base, fontSize=11, leading=15)
h1 = ParagraphStyle("h1", parent=base, fontName="Garamond-Bold", fontSize=21, leading=26, textColor=COPPER, spaceAfter=4)
h2 = ParagraphStyle("h2", parent=base, fontName="Garamond-Bold", fontSize=14, leading=18, spaceBefore=7, spaceAfter=4)
lead = ParagraphStyle("lead", parent=base, fontName="Garamond-Italic", fontSize=13, leading=17.5, textColor=MUTED, spaceAfter=6)
title = ParagraphStyle("title", parent=base, fontName="Garamond-Bold", fontSize=38, leading=44, alignment=TA_CENTER, textColor=COPPER)
subtitle = ParagraphStyle("subtitle", parent=base, fontName="Garamond-Italic", fontSize=17, leading=22, alignment=TA_CENTER)
center = ParagraphStyle("center", parent=base, alignment=TA_CENTER, textColor=MUTED)
bullet = ParagraphStyle("bullet", parent=base, leftIndent=14, bulletIndent=2, spaceAfter=3)
p = lambda t, s=base: Paragraph(t, s)
def bullets(items): return [Paragraph(t, bullet, bulletText="•") for t in items]
def png(src, name):
    dst = here / name
    with PILImage.open(src) as im: im.convert("RGB").save(dst)
    return dst
div = here / "divisore.png"; orn = here / "filigrana.png"
def divider(): return Image(str(div), width=160 * mm, height=5 * mm)


ill = json.loads(re.search(r"\{.*\}", (repo / "veilbreak-app/illustrations.mjs").read_text(), re.S).group(0))
for k in ("13", "9"):
    png(repo / "veilbreak-app" / ill[k]["src"], f"rif-{k}.png")
back = png(repo / "veilbreak-app/assets/dorsi/velo-grande.webp", "rif-dorso.png")
F = data["fiera"]
TIER_R = {1: "Common", 2: "Common", 3: "Uncommon", 4: "Rare", 5: "Epic", 6: "Legendary"}
for c in data["carte"]: c["rarity"] = TIER_R[c["tier"]]
RAR = {"Common": ("comune", "comune", "Comune"), "Uncommon": ("non comune", "non comune", "Non comune"), "Rare": ("rara", "raro", "Rara"),
       "Epic": ("epica", "epico", "Epica"), "Legendary": ("leggendaria", "leggendario", "Leggendaria")}
FRAME = {"Common": "cornice in rame semplice, senza bagliori colorati", "Uncommon": "cornice in rame con sottili riflessi verdi",
         "Rare": "cornice in rame con riflessi azzurri", "Epic": "cornice in rame con riflessi viola intensi",
         "Legendary": "cornice in rame e oro con bagliori dorati e piccole gemme, la più ricca della Fiera"}
def slug(c):
    s = unicodedata.normalize("NFKD", c["name"].lower()).encode("ascii", "ignore").decode()
    s = re.sub(r"[’'`]", "", s); s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return f"{c['id']}-{s}.png"
def kind(c):
    return "Creatura" + (f" {c['tribe']}" if c.get("tribe") else " (senza tipo)")

STYLE = ("Crea una carta da gioco di VEILBREAK nello stesso identico stile delle carte allegate: fantasy horror urbano, illustrazione "
         "dipinta molto dettagliata e cupa. Carta verticale 2:3. Usa la <b>cornice ornata in rame e bronzo a filigrana della prima carta allegata</b>: "
         "piccola scritta «VEILBREAK» in alto al centro, targa del titolo scura con lettere color crema in carattere serif, "
         "<b>gemma del costo in alto a destra lasciata vuota, senza numero</b>, medaglione in rame in alto a sinistra con il simbolo della fazione, "
         "<b>nastro sotto l’illustrazione lasciato vuoto, senza scritte</b>, riquadro di testo scuro con le regole in serif crema, frase di "
         "ambientazione in corsivo tra virgolette basse « », decorazione a filigrana in basso con il simbolo della fazione al centro. "
         "Numero del costo, Attacco, Difesa e tipo li scrive il gioco: non disegnarli.")

def prompt_box(text):
    t = Table([[p(text, prompt)]], colWidths=[176 * mm])
    t.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), BOX), ("BOX", (0, 0), (-1, -1), 1.2, COPPER),
                           ("LEFTPADDING", (0, 0), (-1, -1), 10), ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                           ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 9)]))
    return t
def facts(rows, widths=(36, 140)):
    t = Table([[p(f"<b>{k}</b>", info), p(v, info)] for k, v in rows], colWidths=[widths[0] * mm, widths[1] * mm])
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -1), 0.3, colors.HexColor("#dcc8b4")),
                           ("TOPPADDING", (0, 0), (-1, -1), 2), ("BOTTOMPADDING", (0, 0), (-1, -1), 3)]))
    return t
def grid(header, rows, widths):
    data_ = [[p(f"<b>{h}</b>", small) for h in header]] + [[p(str(x), small) for x in r] for r in rows]
    t = Table(data_, colWidths=[w * mm for w in widths], repeatRows=1)
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -1), 0.3, colors.HexColor("#dcc8b4")),
                           ("BACKGROUND", (0, 0), (-1, 0), BOX), ("TOPPADDING", (0, 0), (-1, -1), 2), ("BOTTOMPADDING", (0, 0), (-1, -1), 3)]))
    return t

main = [c for c in data["carte"] if not c.get("token")]
tokens = [c for c in data["carte"] if c.get("token")]
count = {r: sum(1 for c in main if c["rarity"] == r) for r in RAR}

story = [Spacer(1, 34 * mm), p("VEILBREAK", title), Spacer(1, 4), Image(str(orn), width=90 * mm, height=40 * mm), Spacer(1, 8),
         p("La Fiera del Velo", subtitle), p("La nuova modalità: compra creature, schierale, lasciale combattere", center), Spacer(1, 6),
         p(f"{len(main)} creature da illustrare con ChatGPT, {len(tokens)} pedine e {len(data['extra'])} immagini per la modalità", center),
         p("3 creature per ognuno degli 8 tipi, più 4 creature senza tipo", center),
         p("3 dicembre 2026", center), PageBreak()]
story += [p("La Fiera del Velo", h1), divider(), Spacer(1, 5), p(F["storia"], lead)]
story += bullets([
    "<b>Come si gioca</b>: otto giocatori (tu e 7 avversari del computer), 30 punti vita ciascuno. A ogni turno compri creature al Banco "
    "con gli oboli, le schieri (al massimo 7) e la tua squadra combatte <b>da sola</b> contro quella di un avversario. Chi perde lo scontro perde punti vita. Vince l’ultimo che resta.",
    "<b>Nessun mazzo da costruire</b>: tutti partono alla pari, la collezione non conta.",
    "<b>Queste creature</b> esistono solo nella Fiera (insieme alle 72 creature già presenti, adattate). Ogni tipo ha un modo di giocare suo: "
    "gli Umani si rafforzano a vicenda, gli Spettri crescono quando rinnovi il Banco, le Bestie evocano, i Costrutti hanno il Guscio, "
    "i Non Morti tornano in campo, i Demoni divorano, le Aberrazioni si trasformano, gli Annegati usano l’Acqua alta.",
    f"<b>Simbolo della Fiera</b> (nel medaglione in alto a sinistra di ogni carta): {F['emblema']}.",
    f"<b>Colori</b>: {F['luce']}.",
])
story += [p("Il Livello di Fiera e la cornice", h2)]
story += bullets([
    "Nella gemma in alto a destra il gioco scrive il <b>Livello di Fiera</b> (da 1 a 6), non il costo: per questo la gemma resta vuota.",
    "Il colore della cornice segue il livello, come la rarità: livelli 1-2 rame semplice, 3 riflessi verdi, 4 azzurri, 5 viola, 6 oro.",
    "<b>Volti tutti diversi</b>: ogni personaggio ha la descrizione precisa del volto.",
    "Regole e nomi sono una proposta: dimmi cosa cambiare <b>prima</b> di creare le immagini, così non devi rifarle.",
])
story += [PageBreak(), p("Le parole chiave della Fiera", h1), divider(), Spacer(1, 5),
          p("Due parole chiave nuove (Guscio e Ritorno) e le regole base della modalità. Le altre (Provocazione, Rapidità, Velato, Lascito, Urlo di battaglia, Scambio, Acqua alta) restano quelle che conosci.", lead),
          facts([(k["nome"], k["testo"]) for k in data["parole_chiave"]], (36, 140)), PageBreak()]

story += [p("Come usare questo documento", h1), divider(), Spacer(1, 5)]
story += bullets([
    "Ogni pagina descrive <b>una sola immagine</b>. Apri una conversazione nuova in ChatGPT per ogni carta, così lo stile non si mescola.",
    "<b>Allega come riferimento</b> la carta <i>13 · Segretaria Notturna</i>. Dalla seconda carta in poi allega anche <b>la prima carta della Fiera che hai creato</b> "
    "(201 · Banditore della Fiera), così cornice e simbolo della lanterna-bilancia restano uguali su tutte.",
    "Copia il testo del riquadro e incollalo così com’è.",
    "<b>Novità</b>: la gemma del costo, le targhette di Attacco e Difesa e il nastro del tipo devono restare <b>vuoti</b>. "
    "Li scrive il gioco, tradotti nelle 4 lingue. Se ChatGPT li riempie, chiedi: «lascia vuoti la gemma, il nastro e le targhette».",
    "Se qualcosa non va, chiedi una correzione precisa: «il volto deve essere più vecchio», «la cornice in rame, non in oro», «togli le scritte inglesi».",
    "Scarica in <b>PNG</b> alla massima qualità e rinomina il file come indicato in «Nome del file».",
    "Mandami le immagini qui in chat, anche poche alla volta.",
])
refs = Table([[Image(str(here / "rif-13.png"), width=40 * mm, height=60 * mm)], [p("13 · Segretaria Notturna (riferimento per tutte le creature)", center)]],
             colWidths=[170 * mm])
refs.setStyle(TableStyle([("ALIGN", (0, 0), (-1, -1), "CENTER")]))
story += [Spacer(1, 6), refs, PageBreak()]

story += [p("Le creature della Fiera", h1), divider(), Spacer(1, 4)]
rows = []
for c in main + tokens:
    st = f" {c['attack']}/{c['health']}" if c["type"] == "Creatura" else ""
    rows.append([c["id"], f"<b>{c['name']}</b>{'<br/><font color=\'#5f5045\'>pedina</font>' if c.get('token') else ''}",
                 c["tier"], kind(c) + st, c["text"] or "—"])
story += [grid(["N.", "Creatura", "Livello", "Tipo", "Regole"], rows, [12, 45, 15, 31, 73]), PageBreak()]

story += [p("Cosa creare", h1), divider(), Spacer(1, 4), p("Spunta ogni riga quando l’immagine è pronta e controllata.", lead)]
lst = [[c["id"], c["name"], f"<font name='Garamond-Bold'>{slug(c)}</font>", "☐"] for c in main + tokens]
lst += [["–", x["name"], f"<font name='Garamond-Bold'>{x['file']}</font>", "☐"] for x in data["extra"]]
story += [grid(["N.", "Immagine", "Nome del file", "Fatta"], lst, [12, 72, 79, 13]), PageBreak()]

UNIQUE = (" Il volto deve essere unico e riconoscibile: non deve somigliare ai personaggi delle altre carte di VEILBREAK, "
          "né alle carte allegate come riferimento.")
for c in main + tokens:
    creature = c["type"] == "Creatura"
    ref1 = "13" if creature else "9"
    stats = ("in basso a sinistra una <b>targhetta verde vuota</b> e in basso a destra una <b>targhetta rossa vuota</b> (senza numeri)"
             if creature else "<b>nessuna targhetta di Attacco o Difesa</b> in basso, solo la decorazione con il simbolo della fazione")
    rules = f"regole «<b>{c['text']}</b>»" if c["text"] else "<b>riquadro delle regole vuoto</b>"
    face = f"<br/><br/>Volto: {c['face']}.{UNIQUE}" if c.get("face") else ""
    text = (STYLE.replace("gemma del costo in alto a destra lasciata vuota", "gemma in alto a destra lasciata vuota") + f" Il simbolo nel medaglione e nella decorazione in basso è {F['emblema']}. {FRAME[c['rarity']].capitalize()}."
            f"<br/><br/>Testo della carta, scritto <b>esattamente</b> così, in italiano: titolo «<b>{c['name']}</b>»; {rules}; "
            f"frase in corsivo «<b>{c['flavor']}</b>»; {stats}."
            f"<br/><br/>Illustrazione: {c['art']}. Atmosfera: {F['luce']}.{face}")
    info_rows = [("Tipo", f"{kind(c)} · Livello di Fiera {c['tier']} · {c['attack']}/{c['health']}"),
                 ("Regole", c["text"] or "—"), ("Frase", f"<i>«{c['flavor']}»</i>")]
    if c.get("token"): info_rows.insert(0, ("Pedina", "Non si compra: la evoca un’altra creatura."))
    info_rows += [("Allega", f"{ref1} · {ill[ref1]['card']}" + (" e la prima carta della Fiera già creata (201)" if c["id"] != 201 else "")),
                  ("Nome del file", f"<font name='Garamond-Bold'>{slug(c)}</font>")]
    block = [p(f"{c['id']} · {c['name']}", h1), divider(), Spacer(1, 3), facts(info_rows),
             Spacer(1, 6), p("Descrizione da copiare in ChatGPT", h2), prompt_box(text),
             Spacer(1, 5), p("Controlla prima di mandarmela", h2)]
    checks = ["Titolo, regole e frase senza errori, tutto in italiano.",
              "Gemma del costo e nastro <b>vuoti</b>" + (", targhette verde e rossa <b>vuote</b>." if creature else ", nessuna targhetta in basso."),
              "Cornice in rame come la Segretaria Notturna, con la lanterna-bilancia nel medaglione e in basso."]
    if c.get("face"): checks.append("Il volto non somiglia a quello di altre carte.")
    block += bullets(checks)
    story += [KeepTogether(block), PageBreak()]

# extra: eroe, sfondo, dorso, busta
STYLE_PORTRAIT = ("Stile identico alle illustrazioni delle carte di VEILBREAK (allego una carta come riferimento): fantasy horror urbano, "
                  "pittura digitale molto dettagliata, luce drammatica, toni cupi. Ritratto quadrato 1:1, mezzo busto, figura al centro "
                  "e ben riconoscibile anche in piccolo, sfondo scuro e sfocato. Niente testo, niente cornice, niente bordi: il gioco "
                  "lo inserisce in un medaglione rotondo, quindi tieni testa e spalle dentro un cerchio centrale.")
WHERE = {"background": "Sfondo del tavolo durante i combattimenti della Fiera.", "shop": "Fondo della schermata del Banco, dove compri le creature.",
         "cover": "Copertina della modalità nel menu Modalità.", "icon": "Simbolo della Fiera: menu, classifica e medaglione delle carte."}
for x in data["extra"]:
    block = [p(x["name"], h1), divider(), Spacer(1, 3),
             facts([("Dove va", WHERE[x["kind"]]), ("Formato", x["fmt"]), ("Nome del file", f"<font name='Garamond-Bold'>{x['file']}</font>")]),
             Spacer(1, 6), p("Descrizione da copiare in ChatGPT", h2), prompt_box(x["prompt"])]
    story += [KeepTogether(block), PageBreak()]

story += [p("Quando hai le immagini", h1), divider(), Spacer(1, 5)]
story += bullets(["Mandamele qui in chat in un unico PDF, <b>un’immagine per pagina</b>, nello stesso ordine di questo documento, con il numero o il nome della carta sopra o sotto. Va bene anche uno ZIP con i file nominati come nella lista.",
                  "Usa la qualità massima: niente screenshot.",
                  "Intanto costruisco la Fiera con illustrazioni provvisorie; quando arrivano le tue, le inserisco e ti mando l’APK con tutto.",
                  "Se vuoi cambiare una regola o un nome, dimmelo prima di creare l’immagine di quella carta."])
story += [Spacer(1, 14), Image(str(orn), width=60 * mm, height=27 * mm)]

def footer(cv, d):
    cv.saveState(); cv.setFont("Garamond-Italic", 10); cv.setFillColor(MUTED)
    cv.drawString(17 * mm, 10 * mm, "VEILBREAK · La Fiera del Velo · creature da illustrare")
    cv.drawRightString(193 * mm, 10 * mm, f"pagina {d.page}")
    cv.setStrokeColor(COPPER); cv.setLineWidth(.6); cv.line(17 * mm, 13.5 * mm, 193 * mm, 13.5 * mm); cv.restoreState()
doc = SimpleDocTemplate(str(out), pagesize=A4, leftMargin=17 * mm, rightMargin=17 * mm, topMargin=15 * mm, bottomMargin=19 * mm,
                        title="VEILBREAK · La Fiera del Velo", author="VEILBREAK")
doc.build(story, onFirstPage=lambda c, d: None, onLaterPages=footer)
print("PDF creato:", out)
