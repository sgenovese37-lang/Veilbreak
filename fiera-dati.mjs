// La Fiera del Velo (modalità a Banco, dicembre 2026): carte, livelli e parole chiave.
// Le 28 creature nuove e le 2 pedine (id 201-230) esistono solo nella Fiera: non si collezionano e non vanno nei mazzi.
// Le 72 creature dei set esistenti entrano nella Fiera con un Livello e un effetto adattato al combattimento automatico
// (l'illustrazione resta quella della carta; l'anteprima mostra la regola della Fiera).
import { cards, tokens } from "./cards.mjs";
import { illustrationFor } from "./illustrations.mjs";
import { tribeOf } from "./tribes.mjs";

export const fairName = "La Fiera del Velo";
export const tierRarity = [null, "Common", "Common", "Uncommon", "Rare", "Epic", "Legendary"];

// Le creature nuove: [id, nome, file, livello, tipo, attacco, difesa, parole chiave, testo, citazione]
const fresh = [
  [201, "Banditore della Fiera", "banditore-della-fiera", 1, "Umano", 1, 2, "", "Ogni volta che compri un Umano: questa creatura ottiene +1/+1.", "Avanti, signori! Le anime oggi sono a metà prezzo."],
  [202, "Capitana della Ronda", "capitana-della-ronda", 3, "Umano", 3, 4, "taunt", "Provocazione. Inizio combattimento: gli altri tuoi Umani ottengono +1 Attacco.", "Alla Fiera si compra tutto. Tranne il mio silenzio."],
  [203, "Il Mastro di Fiera", "il-mastro-di-fiera", 6, "Umano", 6, 8, "", "Alla fine del tuo turno: tutti gli altri tuoi Umani ottengono +2/+2.", "Ogni banco è mio. Ogni anima, prima o poi, passa di qui."],
  [204, "Eco del Banco", "eco-del-banco", 1, "Spettro", 2, 1, "", "Ogni volta che rinnovi il Banco: questa creatura ottiene +1 Attacco.", "Ripete l'ultima offerta. Per sempre."],
  [205, "Dama delle Lanterne", "dama-delle-lanterne", 3, "Spettro", 2, 5, "veiled", "Velato. Quando rinnovi il Banco: dà +1/+1 a un altro tuo Spettro a caso.", "Accende una lanterna per ogni anima che non è tornata."],
  [206, "Il Coro dei Dimenticati", "il-coro-dei-dimenticati", 5, "Spettro", 5, 6, "", "Il primo rinnovo di ogni turno è gratuito. I tuoi Spettri ottengono il doppio dai bonus del rinnovo.", "Nessuno li ha comprati. Nessuno li ha dimenticati del tutto."],
  [207, "Ratto del Retrobottega", "ratto-del-retrobottega", 1, "Bestia", 1, 1, "", "Lascito: evoca due Ratti 1/1.", "Dove ne vedi uno, il Banco ne nasconde cento."],
  [208, "Madre Corvina", "madre-corvina", 4, "Bestia", 3, 5, "", "Ogni volta che un'altra tua Bestia muore: evoca un Corvo 2/1 con Rapidità.", "Ogni piuma che cade diventa un'ala."],
  [209, "La Belva in Gabbia", "la-belva-in-gabbia", 6, "Bestia", 7, 7, "", "Inizio combattimento: evoca una copia 3/3 di ogni altra tua Bestia (fino a riempire il campo).", "Il cartello diceva «non dare da mangiare». Nessuno sapeva leggere."],
  [210, "Automa Venditore", "automa-venditore", 2, "Costrutto", 1, 3, "shield", "Guscio.", "Inserire un obolo. Ricevere un destino."],
  [211, "Riparatore a Molla", "riparatore-a-molla", 4, "Costrutto", 2, 4, "", "Urlo di battaglia: dà Guscio a un tuo Costrutto. Alla fine del tuo turno: i tuoi Costrutti ottengono +1 Difesa.", "Una vite, un giro di chiave, e torni come nuovo."],
  [212, "Il Gran Carillon", "il-gran-carillon", 6, "Costrutto", 4, 10, "shield", "Guscio. Ogni volta che un tuo Costrutto perde il Guscio: tutti i tuoi Costrutti ottengono +2 Attacco.", "Quando la musica si ferma, comincia la guerra."],
  [213, "Scheletro Mendicante", "scheletro-mendicante", 1, "Non Morto", 2, 1, "reborn", "Ritorno.", "Un obolo per un povero morto. Anzi, due."],
  [214, "Becchino della Fiera", "becchino-della-fiera", 3, "Non Morto", 3, 3, "", "Ogni volta che un altro tuo Non Morto muore: un tuo Non Morto a caso ottiene +2 Attacco.", "Scava di giorno. Vende di notte."],
  [215, "La Vedova delle Ossa", "la-vedova-delle-ossa", 5, "Non Morto", 5, 5, "reborn", "Ritorno. Lascito: dà Ritorno a un altro tuo Non Morto.", "Ha sepolto tre mariti. Li ha anche riportati indietro."],
  [216, "Imp dei Pegni", "imp-dei-pegni", 2, "Demone", 3, 2, "", "Alla fine del tuo turno: infligge 1 danno al tuo eroe e ottiene +1/+1.", "Ti presta tutto. Si riprende di più."],
  [217, "Divoratore di Anime", "divoratore-di-anime", 4, "Demone", 4, 4, "", "Urlo di battaglia: divora un'altra tua creatura e ne guadagna Attacco e Difesa.", "Non ha fame. Ha appetito."],
  [218, "Il Principe dei Debiti", "il-principe-dei-debiti", 6, "Demone", 6, 6, "", "Ogni volta che vendi una creatura: tutti i tuoi Demoni ottengono +2/+1.", "Firma qui. E qui. E anche qui, con l'anima."],
  [219, "Larva Cangiante", "larva-cangiante", 1, "Aberrazione", 1, 2, "", "Alla fine del tuo turno: si trasforma in una creatura a caso di livello 2.", "Oggi è questo. Domani chissà."],
  [220, "Il Gemello Storto", "il-gemello-storto", 3, "Aberrazione", 2, 2, "", "Urlo di battaglia: diventa una copia di un'altra tua creatura, con +1 Difesa.", "Ti somiglia. Quasi."],
  [221, "L'Innominabile della Tenda", "linnominabile-della-tenda", 5, "Aberrazione", 6, 6, "", "Inizio combattimento: scambia Attacco e Difesa di tutte le creature nemiche.", "Il biglietto costa poco. Uscire, molto di più."],
  [222, "Pescatore di Oboli", "pescatore-di-oboli", 2, "Annegato", 2, 3, "", "Quando una tua creatura muore in combattimento: +1 Acqua alta. Con Acqua alta 5 o più: guadagni 1 obolo a inizio turno.", "Nel pozzo dei desideri non ci sono desideri. Ci sono monete."],
  [223, "La Sirena del Pozzo", "la-sirena-del-pozzo", 4, "Annegato", 3, 5, "", "Inizio combattimento: per ogni 2 Acqua alta, i tuoi Annegati ottengono +1/+1.", "Canta solo per chi si sporge troppo."],
  [224, "Il Re della Marea", "il-re-della-marea", 6, "Annegato", 8, 8, "", "Inizio combattimento: consuma tutta l'Acqua alta e infligge altrettanti danni divisi a caso tra le creature nemiche.", "La fiera finirà sott'acqua. Come tutto il resto."],
  [225, "Ladruncolo del Velo", "ladruncolo-del-velo", 1, null, 1, 1, "", "Quando lo vendi: guadagni 2 oboli invece di 1.", "Non ho rubato niente. Ho solo preso in prestito per sempre."],
  [226, "Mercante di Maschere", "mercante-di-maschere", 2, null, 2, 2, "", "Urlo di battaglia: la prossima creatura che compri in questo turno costa 1 obolo in meno.", "Scegline una. Ma ricorda: quella giusta sceglie te."],
  [227, "Indovina della Tenda", "indovina-della-tenda", 4, null, 3, 4, "", "Urlo di battaglia: scegli una creatura del tuo Livello di Fiera tra tre e aggiungila alla tua mano.", "Vedo un futuro. Costa un obolo in più saperlo."],
  [228, "Il Guardiano del Velo", "il-guardiano-del-velo", 6, null, 5, 9, "taunt shield reborn", "Provocazione. Guscio. Ritorno.", "Chiude la fiera all'alba. Nessuno l'ha mai visto andarsene."],
  [229, "Ratto", "ratto", 1, "Bestia", 1, 1, "", "", "Uno vale l'altro.", true],
  [230, "Corvo", "corvo", 1, "Bestia", 2, 1, "rapid", "Rapidità.", "Arriva prima della notizia.", true],
];

// Le creature dei set esistenti nella Fiera: id → [livello, parole chiave, regola nella Fiera]
export const adapted = {
  1: [6, "", "Inizio combattimento: le creature nemiche perdono 1 Attacco."],
  2: [5, "", "All'inizio del tuo turno: guadagni 1 obolo."],
  3: [2, "", "Urlo di battaglia: cura 3 punti vita al tuo eroe."],
  4: [2, "taunt", "Provocazione."],
  5: [2, "", "Urlo di battaglia: aggiungi alla tua mano una creatura a caso di livello 1."],
  8: [1, "rapid", "Rapidità."],
  10: [1, "", "Quando lo vendi: un tuo Demone a caso ottiene +1/+1."],
  11: [3, "", "Alla fine del tuo turno: un altro tuo Umano a caso ottiene +1/+1."],
  13: [1, "taunt", "Provocazione."],
  18: [3, "", "Ogni volta che attacca: ottiene +1 Attacco."],
  20: [3, "sniper", "Attacca ignorando la Provocazione. Inizio combattimento: infligge 1 danno a una creatura nemica a caso."],
  24: [2, "rapid", "Rapidità."],
  26: [2, "", "Ogni volta che rinnovi il Banco: ottiene +1 Difesa."],
  28: [4, "", "Alla fine del tuo turno: infligge 1 danno al tuo eroe e un altro tuo Demone a caso ottiene +2/+1."],
  29: [1, "shield", "Guscio."],
  31: [6, "", "Inizio combattimento: le tue altre creature ottengono +1/+1."],
  32: [3, "taunt", "Provocazione. Alla fine del tuo turno: cura 1 punto vita al tuo eroe."],
  34: [1, "taunt", "Provocazione."],
  37: [2, "taunt", "Provocazione."],
  41: [1, "", "Urlo di battaglia: cura 2 punti vita al tuo eroe."],
  42: [1, "", "Lascito: un tuo Spettro a caso ottiene +1/+1."],
  45: [6, "taunt", "Provocazione. Lascito: i tuoi Non Morti ottengono +2/+2."],
  46: [5, "", "Inizio combattimento: ottiene +1/+1 per ogni creatura nemica."],
  47: [3, "rapid", "Rapidità."],
  48: [1, "rapid veiled", "Rapidità. Velato."],
  49: [4, "taunt", "Provocazione."],
  51: [1, "taunt", "Provocazione."],
  52: [2, "", "Urlo di battaglia: guadagni 1 obolo."],
  54: [3, "", "Lascito: evoca una Marionetta 1/1 con Guscio."],
  56: [2, "", "Quando uccide una creatura: ottiene +1/+1."],
  57: [1, "veiled", "Velato."],
  58: [2, "", "Urlo di battaglia: infligge 2 danni al tuo eroe e un altro tuo Demone a caso ottiene +2/+2."],
  59: [5, "", "Inizio combattimento: le tue Bestie ottengono +1 Attacco e Rapidità."],
  60: [1, "reborn", "Ritorno."],
  61: [2, "", "Lascito: un tuo Spettro a caso ottiene +2/+2."],
  62: [2, "taunt", "Provocazione. Lascito: evoca un Passerotto 1/1."],
  64: [3, "", "Urlo di battaglia: ottiene +1/+1 per ogni altro tuo Umano."],
  68: [6, "taunt", "Provocazione. Inizio combattimento: toglie Guscio, Ritorno e Velato alle creature nemiche."],
  69: [2, "fury", "Furia."],
  71: [3, "", "Urlo di battaglia: il prossimo rinnovo di questo turno è gratuito."],
  72: [3, "veiled", "Velato. Ogni volta che rinnovi il Banco: ottiene +1 Attacco."],
  75: [6, "fury", "Furia. Alla fine del tuo turno: un altro tuo Demone a caso ottiene +2 Attacco."],
  76: [1, "", "Ogni volta che subisce danni: ottiene +1 Attacco."],
  77: [2, "", "Lascito: cura 2 punti vita al tuo eroe."],
  80: [4, "taunt", "Provocazione. Ogni volta che subisce danni: un altro tuo Non Morto a caso ottiene +1 Attacco."],
  82: [5, "taunt", "Provocazione. Lascito: evoca un'Infermiera Stanca 1/3 con Provocazione."],
  83: [6, "", "Lascito: riporta in campo le 2 creature alleate più forti morte in questo combattimento, con 1 di Difesa."],
  85: [2, "veiled", "Velato."],
  86: [3, "rapid", "Rapidità. Quando uccide una creatura: ottiene +1/+1."],
  88: [4, "", "Alla fine del tuo turno: evoca un Frammento di Veil 1/1 con Ritorno."],
  89: [5, "rapid", "Rapidità. Inizio combattimento: le tue creature con Rapidità ottengono +2 Attacco."],
  90: [6, "veiled", "Velato."],
  91: [1, "", "Urlo di battaglia: +1 Acqua alta."],
  92: [1, "rapid", "Rapidità."],
  93: [2, "veiled", "Velato."],
  94: [2, "taunt", "Provocazione."],
  96: [1, "", "Lascito: evoca una Marionetta 1/1."],
  97: [3, "", "Urlo di battaglia: gli altri tuoi Umani ottengono +1 Attacco."],
  99: [2, "lifesteal", "Rubavita: ogni volta che infligge danni, cura 1 punto vita al tuo eroe."],
  100: [3, "veiled", "Velato. Inizio combattimento: infligge 2 danni a una creatura nemica a caso."],
  101: [3, "", "Urlo di battaglia: consuma 2 Acqua alta: ottiene +2/+2 e Provocazione."],
  104: [3, "", "Lascito: +2 Acqua alta."],
  105: [4, "veiled fury", "Velato. Furia."],
  107: [4, "", "Urlo di battaglia: evoca 2 Marionette 1/1."],
  108: [3, "", "Urlo di battaglia: aggiungi alla tua mano una copia di una creatura a caso del Banco."],
  109: [3, "", "Lascito: +1 Acqua alta e un tuo Annegato a caso ottiene +2/+2."],
  110: [5, "", "Inizio combattimento: silenzia la creatura nemica più forte."],
  111: [4, "veiled", "Velato. Ogni volta che attacca: +1 Acqua alta."],
  112: [5, "taunt", "Provocazione. Ogni volta che un altro tuo Costrutto muore: ottiene +1/+1."],
  116: [5, "", "Inizio combattimento: prende il controllo di una creatura nemica con 3 o meno Attacco."],
  118: [6, "", "Inizio combattimento: consuma 3 Acqua alta e prende il controllo della creatura nemica più forte."],
  120: [6, "taunt lifesteal", "Provocazione. Rubavita: ogni volta che infligge danni, cura 1 punto vita al tuo eroe."],
};
// Pedine evocate dagli effetti (non sono nel Banco)
const summonOnly = { 8: [1, "rapid", "Rapidità."], 34: [1, "taunt", "Provocazione."], 60: [1, "reborn", "Ritorno."], 122: [1, "", ""] };

const fairCircles = { att: [20.5, 91.3], dif: [79.5, 91.3], cost: [85.8, 9.3] };
export const fairWindow = [4.6, 13.8, 95.4, 62.9];   // finestra dell'illustrazione [sinistra, alto, destra, basso] in %
export const fairBand = [65.4, 2.5];                 // fascia vuota del tipo (centro y %, altezza %)

const byId = new Map();
for (const [id, name, file, tier, tribe, attack, health, kw, text, flavor, token] of fresh) {
  byId.set(id, {
    id, name, tier, tribe, attack, health, text, flavor, kw, token: Boolean(token), fresh: true, type: "Creatura", cost: tier,
    faction: fairName, rarity: tierRarity[tier],
    art: { src: `assets/fiera/carte/${id}-${file}.webp`, thumb: `assets/fiera/miniature/${id}-${file}.webp`, circles: fairCircles, window: fairWindow, differences: [], correction: null, original: null },
  });
}
const base = new Map([...cards, ...tokens].map(c => [c.id, c]));
for (const [id, [tier, kw, text]] of Object.entries({ ...summonOnly, ...adapted })) {
  const c = base.get(Number(id));
  byId.set(c.id, {
    id: c.id, name: c.name, tier, tribe: tribeOf(c), attack: c.attack, health: c.health, text, kw, token: !adapted[id], type: "Creatura", cost: tier,
    faction: c.faction, rarity: c.rarity, original: c.text, art: illustrationFor(c.id),
  });
}

export const fairCard = id => byId.get(id) ?? null;
export const fairCards = () => [...byId.values()];
// Creature che possono comparire nel Banco (non le pedine)
export const poolIds = () => [...byId.values()].filter(c => !c.token).map(c => c.id);
export const keywordList = ["taunt", "shield", "reborn", "fury", "veiled", "rapid", "lifesteal", "sniper"];
export const keywordsOf = id => {
  const out = {};
  for (const k of (byId.get(id)?.kw ?? "").split(" ").filter(Boolean)) out[k] = true;
  return out;
};

// Spiegazioni delle parole chiave nella Fiera (per l'anteprima e la guida)
export const fairKeywords = [
  ["Livello di Fiera", "Da 1 a 6: il numero nella gemma della carta. Al Banco compaiono solo creature fino al tuo livello."],
  ["Oboli", "La moneta della Fiera: 3 al primo turno, uno in più a ogni turno, fino a 10. Comprare costa 3, rivendere rende 1, rinnovare il Banco costa 1."],
  ["Ascesa", "Tre copie della stessa creatura si fondono in una versione Ascesa con statistiche doppie ed effetto doppio. Quando la giochi scegli una creatura del livello superiore."],
  ["Inizio combattimento", "L'effetto si attiva appena comincia lo scontro, prima del primo attacco."],
  ["Guscio", "Il primo danno che la creatura subisce viene annullato; poi il Guscio si rompe."],
  ["Ritorno", "La prima volta che muore, la creatura torna in campo con 1 di Difesa."],
  ["Rapidità", "All'inizio del combattimento attacca subito una volta, prima delle altre."],
  ["Velato", "Non può essere scelta come bersaglio finché non attacca (se ci sono altre creature)."],
  ["Furia", "Attacca due volte di fila."],
  ["Provocazione", "Le creature nemiche devono attaccare prima lei."],
];
