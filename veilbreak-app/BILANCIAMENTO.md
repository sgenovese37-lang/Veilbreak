# Bilanciamento delle fazioni

Simulazione con `node tools/bilanciamento.mjs 200`: computer Difficile contro computer Difficile, 200 partite per ogni coppia ordinata di fazioni, alternando chi gioca per primo.

## Risultati

| Fazione | Inizio (mazzi e poteri originali) | Nuovo potere della Corte | Ora: anche i mazzi predefiniti rivisti |
| --- | --- | --- | --- |
| Corte di Hollow | 30,1% | 44,2% | 47,3% |
| Patto Neon | 64,8% | 60,9% | 45,2% |
| Senza Santi | 49,1% | 41,9% | 53,3% |
| Sottocittà | 56,1% | 53,0% | 54,2% |

I due scontri sbilanciati (vittorie della Corte, media dei due ordini di gioco):

| Scontro | Prima | Ora |
| --- | --- | --- |
| Corte di Hollow contro Patto Neon | 19% | 49% |
| Corte di Hollow contro Senza Santi | 83% | 50% |

Tutti gli scontri sono ora tra il 39% e il 61%; prima andavano dal 7% al 92%. I mazzi sono stati verificati anche su due gruppi di partite diversi da quelli usati per comporli, con risultati simili (scarto massimo dal 50% di 10–13 punti).

## Cosa è cambiato

### 1. Potere della Corte di Hollow (prima modifica)
Prima: +1 Difesa a una creatura alleata fino all’inizio del tuo prossimo turno. Ora: +1/+1 permanente a una creatura alleata. Costa sempre 1 Essenza. Per tornare indietro basta ripristinare la riga indicata in `heroes.mjs`.

### 2. Mazzi predefiniti (`decks.mjs`)
Prima ogni mazzo predefinito conteneva semplicemente le 15 carte della fazione, una per tipo. I poteri degli eroi non bastavano: Corte contro Patto Neon restava sotto il 27% qualunque potere avesse il Patto. Ora i mazzi restano da 15 carte ma tolgono le carte meno utili e usano qualche seconda copia:

| Fazione | Tolte | Seconda copia |
| --- | --- | --- |
| Corte di Hollow | Il Locatore, Telecamera di Sicurezza, Ordine del Sindaco, Ultima Legge | Specchio Incrinato, Luce Tremolante, Contratto Minore, Archivio Segreto |
| Patto Neon | L’Ultimo Treno per Nessundove, Protocollo Blackout, Glitch di Evocazione, Neon Succube, Schermo Rotto | Patto di Sangue Neon, Demone dei Dati, Telefono Vincolante, ATM di Sangue, Commutatore d’Ombra |
| Senza Santi | Pulsante di Panico | Prete Spezzato |
| Sottocittà | Sanguisuga dei Dati, Frammento di Veil | Profeta di Strada, Maledizione Statica |

- Le carte tolte restano nel catalogo e in collezione, e si possono mettere nel proprio mazzo dall’editor.
- Le seconde copie dei mazzi predefiniti sono possedute fin dall’inizio, così il mazzo predefinito è sempre giocabile.
- Le regole delle carte non sono cambiate.

I mazzi sono stati trovati con `node tools/cerca_mazzi.mjs`, che cambia una carta alla volta e tiene la modifica solo se tutti gli scontri si avvicinano al 50%. Lo stesso strumento serve per una nuova fazione.

## Problemi aperti

- **Vantaggio di chi gioca per primo (circa 60%).** Si può compensare dando al secondo giocatore una carta in più nella mano iniziale o 1 Essenza extra al primo turno. È un cambio di regola, quindi non l’ho applicato.
- **Patto Neon un po’ sotto la media (45%)**, soprattutto contro Senza Santi (39–42%). È dentro la fascia accettabile, ma è il prossimo candidato a un ritocco.
- **Equilibrio misurato sul computer.** Giocatori reali potrebbero trovare combinazioni diverse: conviene ripetere l’analisi dopo i primi playtest.

## Fase 1 (25 novembre 2026): mazzi da 30 carte

Nuove regole: mazzi da 30 carte (3 copie, 1 per le Leggendarie), massimo 7 creature in campo, chi gioca per secondo pesca una carta in più e riceve il Frammento di Essenza.

- Con 30 carte le partite non arrivano più all’esaurimento del mazzo: i Senza Santi, che vincevano curandosi fino alla fine, scendevano sotto il 20% e la Sottocittà dominava.
- **Nuovo potere di Elena Voss** (Liturgia del Sangue): «Una creatura alleata ottiene +2 Difesa in modo permanente» al posto di «Cura 2 punti vita al tuo eroe».
- **Nuovi mazzi predefiniti** (`decks.mjs`) trovati con `tools/cerca_mazzi.mjs` (ora cambia da 1 a 3 carte per tentativo) e verificati su due gruppi di partite nuove, mai usati nella ricerca.

Risultati con 150 partite per coppia (Difficile contro Difficile):

| Fazione | Vittorie |
| --- | --- |
| Corte di Hollow | 54,0% |
| Patto Neon | 46,9% |
| Senza Santi | 46,7% |
| Sottocittà | 52,4% |

Scontri tra il 41% e il 63% nelle verifiche su partite nuove. Chi gioca per primo vince ancora circa il 60% contro il computer: il Frammento di Essenza aiuta poco il computer, che lo usa solo quando gli apre una giocata. Va rivisto con le partite vere.

## Secondo set (25 novembre 2026): 30 carte nuove

Le 30 carte di «Gli Archivi del Velo» (61-90) entrano in tutte le fazioni, con quattro parole chiave nuove: Velato, Lascito, Furia e Patto.

- Le prime simulazioni mostravano i Senza Santi troppo forti (oltre l’80% contro la Sottocittà). Le prove togliendo una carta alla volta hanno indicato tre responsabili, ritoccati prima di creare le illustrazioni:
  - **Reliquiario Ambulante**: il Lascito evoca un’Infermiera Stanca invece di due.
  - **Confessionale Infestato**: costa 3 e cura 3 punti vita alla creatura più ferita, invece di curarla completamente.
  - **Santa Lucrezia delle Candele**: costa 9; lei e Resurrezione Profana riportano solo creature non Leggendarie.
- **Nuovi mazzi predefiniti** con 9-16 carte del secondo set ciascuno, trovati con `tools/cerca_mazzi.mjs` e verificati su partite nuove.

| Fazione | Vittorie (150 partite per coppia) |
| --- | --- |
| Corte di Hollow | 52,5% |
| Patto Neon | 44,0% |
| Senza Santi | 53,9% |
| Sottocittà | 49,6% |

Lo scontro più sbilanciato è Patto Neon contro Sottocittà (30-41% per il Patto). Il computer Difficile ora valuta anche Velato, Furia e Lascito e vince circa il 61% contro il Normale.

## Playtest 2 (25 novembre): Provocazione, durata delle partite, limite della mano

Problemi segnalati: la Provocazione non obbligava ad attaccarla per prima (si potevano colpire le altre creature) e una partita è durata 24 turni.

- **Provocazione corretta**: finché c'è una creatura nemica con Provocazione (non Velata), si possono attaccare solo le creature con Provocazione. Il Cecchino sul Tetto può comunque colpire l'eroe. Le creature con Provocazione attaccano chiunque.
- **Difetto del computer**: l'IA Difficile vedeva i segreti nemici. Con un Firewall Infernale avversario non attaccava mai l'eroe e la partita andava avanti fino all'esaurimento del mazzo. Ora i segreti nemici sono nascosti anche al computer.
- **Computer più aggressivo**: la vita nemica pesa di più nella valutazione (1,8 e 2,5 sotto i 12 PV).
- **Vita iniziale 25** (era 30); i capitoli della Storia sono riproporzionati.
- **Poteri degli eroi**:
  - Ada Vesper: +1 Attacco permanente (era +1/+1);
  - Elena Voss: +1 Difesa permanente (era +2);
  - Iona Volt: 2 danni a una creatura nemica (era 1).
- **Mazzi predefiniti**:
  - Patto Neon: meno Protocollo Blackout e Commutatore, più Luce Rossa, Corriere e Spirito nel Cavo;
  - Sottocittà: meno segreti;
  - Senza Santi: due Provocazioni in meno.

Risultati (Difficile contro Difficile, 50 partite per coppia su tre serie di semi nuove):

| | Prima | Dopo |
|---|---|---|
| Turni per giocatore (mediana) | 13 | 10 |
| Turni per giocatore (90% delle partite entro) | 23 | 17 |
| Partite finite all'esaurimento del mazzo | 35% | 11–12% |
| Vittorie per fazione | — | 40–55% |
| Vittorie di chi gioca per primo | — | circa 58% |

## Fase 4 (25 novembre): chi inizia e computer Difficile più forte
- **Chi inizia**: prima contro il computer iniziava sempre il giocatore (da qui il ~60% di vittorie). Ora si tira a sorte (`options.first` in `createGame`); chi gioca per secondo ha sempre la carta in più e il Frammento di Essenza. Tra computer, chi inizia vince il 52-56%.
- **Computer Difficile** (`ai.mjs`): guarda una mossa più avanti per le 6 mosse migliori, cerca prima un colpo finale (al massimo 1500 posizioni), conserva gli incantesimi di rimozione e tiene conto dei danni che l'avversario può fargli al turno dopo. Contro la versione precedente vince il 68-70% (tempo medio per turno ~11 ms sul server).
- Con il computer più forte l'equilibrio cambiava (Senza Santi 30%, Patto Neon 62%). Nuovi poteri:
  - Prefetta Ada Vesper: +2 Attacco permanente (era +1).
  - Elena Voss: +1 Attacco e +1 Difesa permanenti (era +1 Difesa).
- Risultato su 3 serie da 480 partite (Difficile contro Difficile): Corte 53-58%, Patto Neon 50-53%, Senza Santi 42-46%, Sottocittà 48-52%. Durata mediana 9-10 turni per giocatore.

## Fase 6 · cinque fazioni con il Carnevale degli Annegati (2 dicembre 2026)
Partite Difficile contro Difficile, 200 per coppia, chi inizia alternato (script di lavoro in parallelo su 5 processi).
Mazzo del Carnevale approvato dall'utente (decks.mjs). Poteri finali:
- Corte: +1 Attacco permanente e +1 Difesa fino al prossimo turno (con +2 Attacco arrivava al 56%, con solo +1 Attacco al 45%).
- Senza Santi: +1/+1 permanente e cura 1 (con cura 2 lo scontro Neon-Santi peggiorava).
- Sottocittà: di nuovo +1 Attacco per un turno (con +2 arrivava al 55-56%).
- Dottore della Peste: trasforma in Marionetta 1/1 una creatura nemica con 2 o meno Attacco (2 Essenza); dopo 3 usi fino a 4 Attacco.

| Fazione | Vittorie |
|---|---|
| Corte di Hollow | 46.6% |
| Patto Neon | 50.6% |
| Sottocittà | 50.3% |
| Senza Santi | 47.5% |
| Carnevale degli Annegati | 52.9% |

Scontri da tenere d'occhio: Patto Neon contro Senza Santi 30% (c'era già prima del Carnevale: i muri di Provocazione
e le cure dei Santi fermano il Neon; un tetto alle cure non cambia nulla); Carnevale forte contro Corte (66%) e Santi (73%),
debole contro Neon (39%) e Sottocittà (35%). Da rivedere con il terzo set delle quattro fazioni originali.

## La Fiera del Velo (0.1.57, 3 dicembre 2026)
Simulazione: `node tools/simula_fiera.mjs 400 Normale` (otto computer, ~4 s). Partite di 13 turni in media (da 10 a 20).
- Rubavita nella Fiera cura 1 punto vita per colpo (con la cura piena le partite non finivano: 36 su 200 arrivavano al turno 40).
- Danni all'eroe: livello del vincitore + livelli delle creature rimaste, massimo 5 nei turni 1-3, 10 fino al 7, 15 fino al 14, poi senza limite e +2 per turno oltre il 14.
- Poteri ritoccati: Decreto +1/+1 (era +1/+2, 80% nei primi 4), Sigillo d'Ufficio −2 al costo del livello, Sovraccarico 2 oboli dopo una vittoria, Scatto +2/+2, Scarica 3 danni, Richiamo due rinnovi gratis, Fili 1 obolo.
- Demoni ritoccati: Neon Succube e Regina Statica potenziano un solo Demone (con tutti i Demoni il tipo finiva primo nel 31% delle partite).
- Posto medio dei dodici poteri: tra 3,9 e 5,0 (8 è l'ultimo).

## Fiera del Velo: incantesimi del Banco (0.1.58, 4 dicembre 2026)
- Uno spazio incantesimo a destra del Banco, rifornito a ogni rinnovo (si congela con il Banco); 12 incantesimi dal livello 1 al 6, scorta illimitata.
- Costi: Moneta 1 (+2 oboli), Lucido 1 (+2/+1), Giro di Banco 1 (2 rinnovi gratis), Biglietto 3 (scopri del tuo livello), Calice 2 (+2/+2 a caso, +1/+1 a ogni Calice usato), Sguardo 4 (scopri livello 2-3, 3 utilizzi, uno per turno), Applauso 3 (+1/+1 a tutti), Ceralacca 2 (Guscio), Lume 2 (Ritorno), Patto 2 (+4/+4 e 3 danni all'eroe), Gran Finale 4 (+3/+3 al tipo più numeroso), Specchio 5 (copia in mano).
- Gli incantesimi occupano posto in mano (massimo 10 tra creature e incantesimi).
- Simulazione 200 partite (Normale) dopo l'aggiunta: turni medi 13,4; poteri tra 6% e 16% di vittorie, posto medio tra 4,0 e 5,3.
