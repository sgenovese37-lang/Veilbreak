# Stato del progetto VEILBREAK (3 dicembre 2026)

Riepilogo per riprendere il lavoro in una nuova sessione.

## Dove si trova il lavoro
- Branch di lavoro: `ccr-517789a1-ot9myj`. Le PR #1 e #2 sono già unite in `main`; il lavoro successivo è solo sul branch (manca una PR #3).
- Gioco: cartella `veilbreak-app/` (HTML/JS, si avvia con `python3 -m http.server 8000` dalla radice e si apre `/veilbreak-app/`).
- App Android: `app-android/` (Capacitor). GitHub Actions (`.github/workflows/apk.yml`) esegue i test, compila l'APK e lo pubblica nella release `apk-ultima`.
- Firma APK: chiave fissa `app-android/android/app/veilbreak-prova.keystore` (password `android`), versionCode = numero della compilazione su GitHub, così ogni APK si installa sopra il precedente.
- Ultimo APK inviato all'utente: vedi `ultima-versione-inviata.txt` nella cartella di lavoro (0.1.29 prima della fase 4).

## Accordi con l'utente
- A ogni aggiornamento: aspettare la compilazione su GitHub, scaricare l'APK, verificare firma fissa (SHA256 80:D3:EA:3B:C7:EE:4F:0D…) e versionCode più alto dell'ultimo inviato, poi mandarlo in chat. Deve sempre installarsi sopra la versione precedente.
- Lingua delle risposte: italiano, semplice e chiaro.
- **A ogni nuova versione mandare all'utente una nota breve per il suo sito** (titolo «VEILBREAK 0.1.N: le novità» + 4-8 punti in grassetto, stile corto), oltre alla voce in `novita.json`.
- Volti tutti diversi dal terzo set in poi (richiesta dell'utente): nei prompt per le illustrazioni ogni personaggio ha una descrizione del volto unica (età, etnia, forma del viso, naso, occhi, capelli, cicatrici, segni) e una riga «non deve somigliare a…» per i personaggi dello stesso tipo già esistenti (per esempio suora ≠ infermiera, giudice ≠ frate). Tenere un elenco dei volti già usati.
- Stile grafico: quello delle carte (cornici di rame, EB Garamond). Niente elementi copiati da Hearthstone: solo la struttura del genere.

## Fatto finora (in breve)
- 60 carte illustrate (13 illustrazioni corrette in `assets/illustrazioni-corrette/`), 4 eroi con ritratti, mazzi predefiniti bilanciati (`decks.mjs`), computer a 3 livelli (`ai.mjs`).
- Storia in 8 capitoli, missioni, Schegge, buste, Negozio, collezione, editor dei mazzi, tutorial con premi.
- Tavolo a tutto schermo con 4 ambientazioni (sfondo, effetti, sottofondo), animazioni, suoni per ogni carta, annuncio del turno, anteprima a dito premuto che resta aperta, costo grande sulle carte, attacco con più creature, Registro con mosse nuove.
- Illustrazioni create con ChatGPT in `assets/originali-chatgpt/`: 8 ritratti (4 eroi attuali + 4 da sbloccare), dorso delle carte, Frammento di Essenza (con e senza testo).
- 22 test (`node --test tests/*.test.mjs`) e 8 prove Playwright su telefono in `tests/e2e/`.

## Decisioni prese (dettagli in `DECISIONI.md`)
- Massimo 7 creature in campo.
- Chi gioca per secondo: una carta in più + 1 Frammento di Essenza (0 Essenza, +1 Essenza per il turno).
- Mazzi da 30 carte: 3 copie per le non leggendarie, 1 per le Leggendarie (finché non arrivano nuove carte).
- Eroi: 4 subito + 4 sbloccabili nella Storia (dati in `lockedHeroes` dentro `heroes.mjs`).
- Musica generata dal gioco, a tema. Lingue: italiano, inglese, tedesco, spagnolo (illustrazioni in italiano, testi tradotti).
- Play Store: a gioco finito, per ultimo. L'utente lavora da solo e ha poco tempo (3-5 ore a settimana): prima perfezionare il gioco, poi pubblicarlo offline e gratis (costo: 25 $ una tantum per l'account sviluppatore). Per guadagnare: versione «Sostenitore» una tantum o pubblicità facoltative, senza server. Gioco online solo se il gioco ha successo (Firebase per iniziare, 0-10 €/mese con pochi giocatori).

## Fase 1 (fatta il 25 novembre)
1. Limite di 7 creature in campo (le carte che evocano o prendono il controllo non hanno effetto oltre il limite).
2. Chi gioca per secondo: una carta in più e il Frammento di Essenza (carta id 100, illustrazione ChatGPT).
3. Mazzi da 30 carte con 3 copie (1 per le Leggendarie), nuovi mazzi predefiniti e nuovo potere di Elena Voss (vedi `BILANCIAMENTO.md`).
4. I 4 eroi della Storia si sbloccano vincendo i capitoli 2 (Dex Halogen), 4 (Orfeo Grimm), 6 (Nonna Ines) e 7 (Suor Ottavia).
5. Musica generata dal gioco (`music.mjs`), rifatta il 25 novembre in stile horror cinematografico (archi, cori, campane, riverbero): un tema per il menu e uno per ogni ambientazione, con pulsante «Musica». Per ascoltarla fuori dal gioco: `node tools/registra_musica.cjs <cartella>`.
6. Lingue: italiano, inglese, tedesco, spagnolo (`i18n.mjs`, file in `lingue/`). La lingua parte da quella del telefono e si cambia dal menu in alto. Le frasi italiane fanno da chiave; per aggiungere frasi vedi `tools/crea_lingue.mjs` e il test `tests/i18n.test.mjs`.

## Secondo set (25 novembre)
- 30 carte nuove (61-90) in `cards.mjs`, dati e descrizioni in `set2-carte.json` e `SET-2.md`, PDF dei prompt per ChatGPT mandato all'utente.
- Parole chiave nuove nel motore: Velato, Lascito, Furia, Patto (si paga con la vita).
- Illustrazioni del secondo set in `assets/illustrazioni-61-90/`, dagli originali in alta risoluzione (WebP 900×1350). La grafica provvisoria resta per eventuali carte future senza immagine.
- Mazzi predefiniti rifatti con le carte nuove (vedi `BILANCIAMENTO.md`).

## Aggiunte del 25 novembre (sera)
- Tavolo: artefatti e segreti visibili come carte; eroe, potere ed Essenza più grandi; simbolo nel cerchio del potere.
- Fine partita con riepilogo, Rivincita e Cambia eroe; Storia con Prossimo capitolo.
- Storia interattiva: dialoghi con ritratti in `scene.mjs`; battuta d'entrata per ogni carta in `voci.mjs` (per ora solo in italiano).
- Introduzione animata (`intro.mjs`), Negozio con offerte e 7 dorsi (`assets/dorsi/`), consigliere dei mazzi (`advisor.mjs`).
- Nuovi suoni di attacco, ambientazioni più ricche, menu più grandi, risparmio energetico (anche automatico sotto il 20% di batteria).

## Playtest 2 (25 novembre)
- Provocazione corretta, IA che non vede più i segreti nemici, vita 25, poteri e mazzi riequilibrati (vedi `BILANCIAMENTO.md`).
- In partita: contatori di mazzo e mano sempre visibili, avvisi al centro per mazzo finito, danni da mazzo vuoto e carta persa per mano piena; battute delle carte più grandi.

## Aggiunte del 25 novembre (notte)
- Cerchi per costo, Attacco e Difesa: le scritte stampate sono tolte dalle immagini (`tools/pulisci_carte.py`, serve OpenCV) e le immagini pulite sono in `assets/carte-pulite/`; i cerchi mostrano i valori attuali.
- Carte trascinabili dalla mano al tavolo (o sul bersaglio).
- Sezione «I tuoi mazzi» in cima a Mazzi: un mazzo per fazione, con Vedi, Modifica/Crea e Gioca.
- Test: il computer attacca solo la Provocazione finché è in campo (Normale e Difficile).

## Fase 3 (25 novembre)
- Chi gioca per primo non pesca nel primo turno (vittorie del primo giocatore dal 64% al 53% nelle simulazioni).
- Dialoghi della Storia e battute delle carte tradotti in inglese, tedesco e spagnolo.
- Obiettivi permanenti (`achievements.mjs`) nella sezione Missioni; creazione di carte con le Schegge dalla scheda della carta.
- Discesa nel Velo (`descent.mjs`) e Rissa della settimana (regole in `game.mjs`, `brawls`), dalla schermata iniziale.
- Storia Atto II «La Marea sotto la Città»: capitoli 9-16 con dialoghi; 3 nuovi eroi (Kira Statica, Padre Lazzaro, Notaia Vittoria Sale) con ritratti provvisori; PDF con i prompt dei ritratti.
- Entrata scenica delle Leggendarie e impatti degli attacchi diversi per fazione.
- Copertina di avvio in `index.html`: niente lampo del modulo grezzo all'apertura.

## Fase 4 (25 novembre)
- Backup dei progressi (`backup.mjs`): Impostazioni → Salva backup / Ripristina backup. Nell'app Android il file si condivide con i plugin Capacitor Filesystem e Share; nel browser si scarica.
- Opzioni (`options.mjs`): animazioni veloci, vibrazione (plugin Haptics nell'app), testo grande (in partita solo i testi da leggere).
- Profilo e statistiche (Impostazioni → Profilo e statistiche): vittorie per fazione, eroe e modalità, carte più giocate, serie, record. I dati sono in `profile.lifetime` (`achievements.mjs`).
- Chi inizia si tira a sorte; computer Difficile più forte; nuovi poteri di Ada ed Elena (vedi `BILANCIAMENTO.md`).
- Tutorial aggiornato (13 lezioni) e presentazione alla prima apertura di Discesa nel Velo e Rissa.

## Fase 5 (fatta il 26 novembre, in attesa dell'ok dell'utente sui tipi prima dell'APK)
- Collezione: contatore N/250 con barra, contatore della fazione, filtri «Tipo» e «Solo carte incomplete».
- Negozio: acquisto dei dorsi verificato; buste disegnate dal gioco (`packVisual`), diverse per set, fazione e Reliquiario.
- Tavolo: creature più grandi (si stringono con 5+ creature), plancia del campo, punti vita grandi (rossi pulsanti sotto 9), decorazioni per ambientazione (`zoneDecor`: filigrane, fregio, lanterne/neon/candele/gocce), altezza totale ~750 px su telefono.
- Animazioni: entrata con caduta e anello di luce, bagliore sulle creature pronte, attacco con carica/rinculo/tremore, morte che si sbriciola. Suoni di attacco nuovi per fazione (`sfx.mjs`).
- Mano piena: il giocatore sceglie la carta da scartare (`chooseDiscard`, `mustDiscard`, `discardFromHand`); il computer perde ancora la carta pescata.
- Sentiero settimanale (`passState`, `claimPassReward` in `missions.mjs`): 15 passi, uno per missione riscattata; premi ai passi 5, 10 e 15 (finale).
- Motore: Rubavita (`hasLifesteal`), Scambio (`tradeCard`, pulsante nell'anteprima), poteri che si evolvono (`power.evolve = { after, power }`, `currentPower`, puntini sul potere), `power.maxAttack` e `power.transform` per il Dottore della Peste.
- Tipi di creatura in `tribes.mjs` (proposta da far approvare); fascia del tipo disegnata dal gioco sopra quella stampata, posizioni trovate da `tools/trova_fasce.py` → `fasce.mjs`.

## Fase 5 (piano originale)
0. **Per primo (promesso all'utente)**: contatore in cima alla Collezione: «Collezione: N/250 copie» con barra, contatore della fazione filtrata («Corte di Hollow: 40/62») e filtro «Solo carte incomplete». Il calcolo esiste già (`collectionProgress` in `profile.mjs`). Stesso APK dei tipi di creatura. Aggiungere anche qui le decisioni sulla pubblicazione (vedi sotto, se mancano).
0b. **Richieste dell'utente del 26 novembre (solo in roadmap, da fare nella fase 5)**:
   - Negozio: verificare che l'acquisto dei dorsi delle carte funzioni davvero.
   - Buste con una decorazione diversa per ogni set/espansione (set 1, Archivi del Velo, terzo set, fazioni, Reliquiario).
   - Animazioni delle carte in gioco ancora migliori; suoni di attacco delle creature nuovi.
   - Tavolo: le due metà sono troppo grandi rispetto alle carte in campo → rimpicciolire la schermata in partita o solo le carte, per un aspetto più proporzionato.
   - Punti vita dei due eroi più grandi.
   - Limite di carte in mano: verificare il limite di 10 e valutare di far scegliere al giocatore quale scartare quando si supera.
   - Ambientazioni in partita più belle: abbellire tutto il tavolo (cornici, bordi, decorazioni, luci, particelle), non solo lo sfondo.
   - Missioni a percorso: un pass settimanale gratuito (senza soldi veri), con un premio più grande ogni 5 missioni e un premio finale.
1. **Tipi di creatura**: Umano, Non Morto, Spettro, Bestia, Costrutto, Demone, Aberrazione (Annegato per la futura fazione). Riga «CREATURA NON MORTA · Rara» scritta dal gioco (tolta dalle illustrazioni come per i cerchi, e tradotta), tipo nell'anteprima, filtro per tipo nella Collezione. Prima: elenco dei tipi per le 52 creature da far approvare all'utente.
2. **Regole per rarità**: Comune 1-3 mana statistiche oneste; Non comune 2-4 piccolo effetto; Rara 3-5; Epica 4-6 effetti forti; Leggendaria 6-9 mana con effetti «wow» che ribaltano la partita, spesso con una condizione o un rischio. Poche Leggendarie per fazione.
3. **Rubavita**: i danni inflitti dalla carta curano il proprio eroe (danno scritto, fino al massimo). Poche carte, soprattutto Senza Santi e qualcuna Sottocittà, statistiche un po' più basse; controllare che la durata delle partite e l'equilibrio non cambino. Simbolo: cuore rosso.
4. **Poteri che si evolvono** per i nuovi eroi (niente potere doppio, scartato dall'utente): più forti dei poteri attuali, migliorano dopo alcuni usi.
5. Poi: terzo set (91-120) con tipi, sinergie di tipo e Rubavita; Atto III; nuovi eroi; PDF dei prompt per le illustrazioni.
- Spunti meccanici dati dall'utente (26 novembre, da carte di Hearthstone: solo le meccaniche, mai nomi/testi/grafica) per il terzo set e per il Carnevale: Missione (obiettivo da completare → ricompensa Leggendaria), risorsa che si accumula (per il Carnevale «Acqua alta»: sale quando muoiono creature, carte che la consumano e diventano più forti), Scambio (paghi 1 e rimetti la carta nel mazzo pescandone un'altra), costo variabile (es. pari alle carte nel mazzo), potenziare le creature ancora nel mazzo, riempire la mano avversaria di carte inutili, resuscitare le creature di un tipo, copiare creature di tipi diversi dalla mano, rendere gratis gli incantesimi per un turno.
- **Venezia Sommersa** (26 novembre): dati di 30 carte (91-120) + 3 speciali (121 Dogaressa, 122 Marionetta, 123 Maschera) in `set3-venezia.json`; PDF dei prompt mandato all'utente. **Illustrazioni arrivate il 26 novembre**: tutte e 37 (33 carte + ritratto dell'eroe, sfondo «Teatro Allagato», dorso «Carnevale», busta «Venezia Sommersa») in `VEILBREAK-illustrazioni-91-123-venezia.zip` nella radice del repository (JPEG 1024×1536, sfondo 1024×1792, ritratto 1024×1024). Gemma, targhette e nastro sono vuoti come richiesto: il gioco ci disegna costo, ATT/DIF e tipo. Da usare anche per la decorazione della busta del set e per il dorso nel Negozio. Nei prompt gemma del costo, targhette ATT/DIF e nastro del tipo sono VUOTI (li disegna il gioco). Da inserire dopo la fase 5 (servono tipi, Rubavita, Scambio; nuove: Maschera, Acqua alta, Missione).
- Idea approvata per il futuro: quinta fazione «Il Carnevale degli Annegati» (Venezia sommersa, maschere, inganno, parola chiave Maschera, eroe Dottore della Peste).

## Fase 6, prima parte (30 novembre: richieste dell'utente dopo le partite)
- Contatore rosso sul pulsante Missioni (missioni, premi del Sentiero e obiettivi da riscattare).
- Le cure non hanno più un tetto: da 25 si sale a 30, 40… (vita dorata quando supera i 25). L'Ultimo Santo riporta almeno a 25.
- Schermata di fine partita senza scatti (animazione con la stessa posizione di arrivo, una volta sola).
- Partite più combattute: tutti i livelli usano l'IA che ragiona con un'«abilità» (Facile 0.2, Normale 0.55, Difficile 1) che sbaglia come una persona; **avversario adattivo** (`avversario.mjs`): la forza sale se vinci e scende se perdi dentro la fascia del livello (scritta sotto la difficoltà). **Soccorso del Velo**: chi è indietro di 6+ punti di tavolo pesca una carta in più (al massimo ogni 3 turni; non in Rissa). Simulazioni: partite tirate dal 24% al 31%. Limite di tempo all'IA (niente blocchi sui telefoni lenti).
- Editor dei mazzi: 4 passi con lo stato, «Fazioni n/2» con limite ben visibile, barra delle carte, motivo per cui non si può salvare, spiegazione in «I tuoi mazzi».
- Colori delle fazioni (Corte viola, Neon magenta, Santi oro, Sottocittà verde; Venezia sarà turchese) su carte, mazzi, Collezione, eroi al tavolo. L'utente ha detto «vedi foto» ma la foto non è arrivata: colori da confermare.
- Web app più leggera: service worker che usa subito la copia salvata (prima aspettava la rete senza limite: con la rete lenta sembrava bloccata), riverbero della musica calcolato una volta, risparmio energetico automatico sui telefoni lenti.
- Popup «Aggiornamento disponibile · AGGIORNA ORA» (`aggiornamenti.mjs`): web app tramite service worker (**a ogni versione cambiare VERSION in sw.js**); APK confrontando `versione.json` (scritto da `prepara-www.mjs`) con il titolo della release `apk-ultima` («VEILBREAK 0.1.N»).
- Mazzo da 40 carte: valutato, consigliato restare a 30 (vedi risposta all'utente del 30 novembre).

## Fase 6, seconda parte (30 novembre)
- Nuovi colori delle fazioni presi dall'immagine di riferimento dell'utente (carte colorate con cornice d'argento): Senza Santi rosso, Patto Neon blu, Sottocittà verde, Corte di Hollow viola; Venezia sarà argento.
- Buste del Negozio ridisegnate: cornice del colore con bordo d'argento, stemma pentagonale con icona, ritratto dell'eroe in medaglione, nastro di pergamena con il nome, gemma a rombo. «I tuoi mazzi» con schede colorate.
- Musica più cupa e ritmata: nuovo tema del menu (Re frigio, ostinato di archi gravi, tamburi da guerra, tema al violoncello che ritorna e sale al coro, ciclo di 16 battute); i temi del tavolo hanno ostinato e tamburi (strumenti nuovi in `synth.mjs`: ostinato, warDrum, clank).
- Nuovo logo dell'app: stemma pentagonale argento e oro con la V spezzata dalla crepa viola del Velo (icona adattiva Android con sfondo a bagliore, icone web 192/512). Disegno sorgente: `tools/logo-app.html` (SVG).

## Novità delle versioni (30 novembre)
- `novita.json` (la più recente per prima: id, data, titolo, voci). **A ogni versione aggiungere una voce in cima** (e cambiare VERSION in sw.js).
- Prima dell'aggiornamento: il popup AGGIORNA ORA elenca «Cosa cambia» (APK: dalle note della release, scritte dalla compilazione con le righe «### id · titolo» e «- voce»; web: novita.json letto dalla rete). Si mostrano solo le versioni dopo quella installata.
- Dopo l'aggiornamento: «Novità di questa versione» una volta sola; Impostazioni → «Novità» per rileggere le ultime 5.

## Web app su GitHub Pages (30 novembre)
- Il workflow `.github/workflows/pagine.yml` pubblica la web app nel ramo `gh-pages` a ogni push (stessi file dell'APK, senza test/strumenti/documenti). Indirizzo: https://sgenovese37-lang.github.io/Veilbreak/ (l'utente deve attivare una volta Settings → Pages → Deploy from a branch → gh-pages / root).
- Un amico dell'utente gioca da iPhone (Safari): classe `ios` sull'html (niente sfocature né braci), icona 180 e meta per «Aggiungi alla schermata Home».

## Fase 6 · Venezia Sommersa e gioco in orizzontale (2 dicembre, fatta)
- Quinta fazione **Carnevale degli Annegati**: carte 91-120 in `cards.mjs` (set 3), pedine 121-123 in `tokens` (non collezionabili). Illustrazioni dallo ZIP convertite in `assets/carte-pulite` (cerchi in `posizioni.json`, nastro del tipo disegnato dal gioco anche per incantesimi/artefatti).
- Regole nuove in `game.mjs`: Maschera (`masked`, 1/1 finché attacca o subisce danni; Colombina colpisce rivelandosi), Acqua alta (`p.tide` 0-10, +1 per ogni creatura morta), Missione (`p.quests`, 6 Maschere → Dogaressa), Marionette, Sposa del Canale (resta per sempre), Gran Ballo dei Morti, Specchio di Murano, Leviatano (costa meno per ogni morte), Burattinaio, Ladro di Volti, Gondola Funebre, Campanile. Il Frammento di Essenza ora ha id 900 (100 è la Colombina). Test: `tests/venezia.test.mjs`.
- Eroe **Il Dottore della Peste** (tema `venice`): trasforma in Marionetta (2 Essenza, fino a 2 Attacco; dopo 3 usi fino a 4).
- Tavolo **Teatro Allagato** (sfondo, acqua e candele, valzer in `music.mjs`, suoni delle carte), busta «Venezia Sommersa» e dorso «Carnevale» nel Negozio, glossario, battute, traduzioni.
- Mazzo predefinito del Carnevale **approvato dall'utente** il 2 dicembre. Bilanciamento a 5 fazioni: 46-53% (vedi BILANCIAMENTO.md).
- **Gioco in orizzontale**: Android `screenOrientation="fullUser"` (segue la rotazione e il blocco rotazione), manifest web `any`. CSS in fondo a `style.css` (media query orizzontale, altezza ≤ 600px): colonna delle sezioni a sinistra, tavolo con eroi a sinistra ed Essenza a destra, mano a ventaglio, mano iniziale con pulsante fisso, dettaglio carta a due colonne. Test `tests/e2e/orizzontale-mobile.cjs`.
- Per salvare senza compilare l'APK a metà lavoro: commit con `[skip ci]`.

## Fase 7a · schermate rifatte sul modello dei grandi giochi di carte (3 dicembre)
L'utente ha mandato foto di Hearthstone come riferimento di ORGANIZZAZIONE (non di grafica: niente elementi copiati).
- Tavolo in orizzontale: plancia unica (le due metà senza cornici separate), eroi al centro con il potere a destra, creature grandi, mano a ventaglio, Essenza fuori dal tavolo a destra, «Fine turno» a metà del lato destro. Misure in `--u` (1% dell'altezza). La mano resta visibile nel turno avversario (prima spariva). Fine partita: «Torna al menu principale».
- Mazzi (`renderDeckList/renderDeckPick/renderDeckBuild` in app.mjs): scatole dei mazzi + «Nuovo mazzo»; scelta della fazione con modelli (predefinito, Consigliere, vuoto); costruttore con schede delle fazioni del mazzo (massimo 2), filtri costo 0-7+ e ricerca, carte con «n/max nel mazzo», lista a destra con barre per costo, N/30, curva, Crea per me, Svuota, Fine (salva anche se incompleto). In verticale la lista è una barra in basso che si apre.
- Missioni (`renderQuests`): schede Missioni / Percorso / Imprese. **Percorso ricompense** in `missions.mjs` (sostituisce il Sentiero da 15 passi): stagione mensile, 30 livelli da 150 XP, XP: vittoria 50, sconfitta 25, missione giornaliera 100, settimanale 250; premi a ogni livello, buste ogni 5, finale al 30 con titolo «Viandante del Velo».
- Negozio (`drawShop`): schede In evidenza / Buste / Fazioni / Dorsi, barra in alto con Schegge, scorta e «Apri una busta».
- Soccorso del Velo: avviso piccolo (in orizzontale a sinistra), spiegato all'utente; si può togliere se lo chiede.

## Quarto set: decisioni dell'utente (4 dicembre) — DA FARE nei prossimi giorni
- **40 carte** (8 per fazione, comprese le 4 originali e il Carnevale; 3 comuni, 2 non comuni, 1 rara, 1 epica, 1 leggendaria per fazione).
- **Tutte e 6 le parole chiave nuove**: Guscio, Ritorno, Veleno, Gelo, Scopri, Eco.
- **Sì ai nuovi tipi di carta Rituale e Luogo.**
- Carte richieste dall'utente: potenziamenti (+1/+1, +2/+2, +2/+1, +1/+2, +3/+3 a una o a tutte), «Uccidi una creatura», «Distruggi tutti gli artefatti nemici», rimozioni, anti-segreti.
- Tipi di creatura con identità (Umani aure, Non Morti Ritorno/Lascito, Spettri Velato/pesca, Bestie branco, Costrutti Guscio/artefatti, Demoni potere a costo dell'eroe, Aberrazioni trasformazioni, Annegati Acqua alta), icona del tipo sul tavolo e filtri.
- **Mazzi che finiscono** (richiesta del 7 dicembre): l'utente arriva spesso a mazzo vuoto. Misura con 600 partite simulate computer contro computer: 12% dei giocatori a mazzo vuoto, 11% con fatica, in media 10,8 carte rimaste, ~10 turni a testa. Nel quarto set servono carte che **aggiungono carte al mazzo** (es. «Mescola 2 copie di… nel tuo mazzo», «Lascito: mescola questa creatura nel tuo mazzo», un Rituale che rimette 3 carte dal cimitero nel mazzo, un Luogo che a ogni turno mette una carta nel mazzo) e meno pescate gratuite. In attesa della decisione dell'utente su una regola subito (vedi risposta del 7 dicembre).
- Ordine: elenco completo delle carte (nomi, costi, regole) da far approvare → PDF dei prompt delle illustrazioni (volti tutti diversi) → realizzazione (carte, parole chiave, IA, bilanciamento, icone e filtri dei tipi, tutorial, traduzioni, APK, nota del sito).

## Controllo delle carte (4 dicembre, 0.1.60)
- `tests/effetti.test.mjs`: una prova per ogni carta con un testo (un test fallisce se una carta nuova non ha la sua prova: aggiungerla per il quarto set).
- Effetti automatici annotati con `fx(g, side, card, text, extra)` in `game.mjs` (lista `g.fx`); in `app.mjs` `showEffects()` li mostra (avviso con miniatura, carta che si illumina, Segreti e carte rivelate in grande).

## Fiera: rango, prezzi e testi (4 dicembre, 0.1.61)
- `fiera-rango.mjs`: 8 ranghi (Vagabondo 0 → Signore del Velo 3600 Fama), Fama per posto [+80,+55,+35,+15,-5,-10,-20,-25], vittorie ×0.5 Facile / ×1.5 Difficile, pavimento del rango raggiunto, premio in Schegge una volta per rango. Salvato in `profile.fiera.fame` e `topRank`. Test: `tests/fiera-rango.test.mjs`.
- Cartellini con moneta sotto le creature (Banco: costo; campo: vendita, `sellValue` in fiera.mjs), tabella dei premi all'ingresso e premi accanto a ogni posto a fine partita, anteprima con testi più grandi.

## Avversario che pensa ed eroi posseduti (5 dicembre, 0.1.62)
- `playComputer`: pausa iniziale (900 ms + 220 per mossa + 120 per carta in mano, max 2,6 s, ×1,2 in Difficile, ±15%) e breve pausa prima di ogni carta giocata dopo la prima, con il fumetto `.thinking` a sinistra del ritratto nemico.
- `heroChoices(..., showLocked)`: in Partita solo eroi posseduti; gli eroi bloccati compaiono solo nella Storia.

## Simboli veri di Schegge e buste (5 dicembre, 0.1.63)
- `shardArt`/`packArt` in `icons.mjs` (in app.mjs `shardArt` è importato come `shardIcon`, il nome era già usato): portafoglio, chip delle ricompense, Percorso, Negozio. Testi di Missioni e Percorso più grandi.

## Collezione in orizzontale (5 dicembre, 0.1.64)
- `.coll-page` in orizzontale: colonne larghe `--cw = min((100dvh - 7.6rem)/2 × 2/3, 10.5rem)`, 4×2 sempre visibili; ridisegno alla rotazione (`matchMedia` orientation). E2e: attesa del turno avversario portata a 30 s per la pausa di riflessione.

## Plancia solida (5 dicembre, 0.1.65)
- Tavolo opaco: `--slab-bg` (pietra con rumore SVG, venature, colore `--felt`/`--felt-hi` per ambientazione, linea centrale, angoli in filigrana) e `--slab-frame` (cornice di rame). Orizzontale: `.veil-line::after`; verticale: nuovo `.slab` in `.arena` (le metà `.zone::before` sono spente). Sigillo del Velo al centro. L'ambientazione intorno è più chiara. E2e: clic sulla mano a sinistra della carta (attacco-multiplo), «Vendi» cercato come pulsante (fiera).

## Effetti in fila e XP a fine partita (7 dicembre, 0.1.66)
- `queueEffect`/`fxIdle` in app.mjs: un effetto alla volta (1,9 s, 1,3 s in risparmio energetico, × velocità), `body.fx-busy` blocca tavolo e mano; il computer aspetta la fila dopo ogni mossa e prima di iniziare il turno. In verticale solo l'effetto in corso, al 47% dell'altezza.
- XP: verificato che si salva (+50 vittoria, +25 sconfitta). L'utente vedeva 0/150 perché aveva esattamente 600 XP; ora la fine partita e la Fiera mostrano «+N XP Percorso» e l'eventuale nuovo livello.
- YouTube non raggiungibile dal contenitore (e i video non si possono guardare): idee per la Fiera proposte all'utente da conoscenza generale.

## Menu in stile carta e novità della Fiera (7 dicembre, 0.1.67)
- **Menu in stile carta** (approvato dall'utente): l'anteprima di `tools/anteprima-stile-carta.css` è ora in `style.css` senza classe. Cornici di rame con angoli in filigrana su pannelli e impostazioni, titoli come la targa del nome delle carte (vanno a capo se lunghi), sottotitoli con rombo, riquadri come piccole carte, numeri del Percorso come gemma blu, schede e pulsanti come targhe, barra in basso con bordo di rame. Controllati tutti i menu in verticale e orizzontale.
- **Presentazione delle modalità** in orizzontale sul telefono: il riquadro ora scorre e il pulsante «Ho capito» resta raggiungibile (prima usciva dallo schermo).
- **Fiera, motore (`fiera.mjs`)**: `createGame({ extras: true, mode, anomaly })`. Senza `extras` la Fiera è quella di prima (i vecchi test restano validi).
  - *Anomalia della notte* (`anomalies`, `g.anomaly`): 10 regole, una a caso per partita (saldi, doppio riflesso, marea di luna, Banco affollato, borse piene, bancarelle girevoli, notte crudele, notte lunga, mercato degli incanti, eco del Velo).
  - *Ninnoli* (`trinkets`, `p.trinkets`, `p.trinketOffer`, `pickTrinket`): 1 su 3 al turno 5 (minori) e al turno 9 (maggiori); quelli «di tribù» usano il tipo più numeroso del giocatore.
  - *Missione della Fiera* (`quests`, `questRewards`, `p.quest`, `pickQuest`): 3 proposte al turno 4, ognuna con un premio diverso; avanzano con compra/tipo/rinnova/vendi/incantesimi/vittorie/oboli spesi/livello.
  - *Compagno dell'eroe* (`companions`, `callCompanion`): una creatura esistente diversa per ognuno dei 12 eroi, dal turno 2, una volta sola, +1/+1 per Livello di Fiera; non si fonde in Ascesa e venduta non torna nel Banco.
  - *Fiera in coppia* (`mode: "coppia"`): coppie 0-1, 2-3, 4-5, 6-7; vita in comune 55 (`rules.pairLife`, allineata con `syncTeams`); ogni turno una coppia contro un'altra, uno contro uno; posti 1-4, Schegge `rules.pairPlaces`, Fama e missioni come il posto 1°/3°/5°/7° da soli.
  - Scelte lasciate aperte si chiudono da sole a fine turno; partite salvate prima delle novità si caricano con i valori di partenza.
- **IA (`fiera-ia.mjs`)**: sceglie ninnoli e missioni con un punteggio, chiama il Compagno dal livello 3 (turno 6) o quando è in difficoltà.
- **Schermata (`fiera-ui.mjs`)**: nell'ingresso scelta «Da soli / In coppia» con premi a 4 posti; all'inizio finestra con l'Anomalia (e l'alleato); sotto la classifica una fila di gettoni (Anomalia, Missione con barra, Ninnoli, Compagno, Alleato) che si toccano per la spiegazione; in orizzontale sul telefono i gettoni sono solo icone accanto al messaggio. Dopo il combattimento la riga col risultato dell'alleato e la vita della coppia.
- Simulazione (300 partite per modalità): da soli 13,9 turni medi, in coppia 10,8; vita sempre uguale tra compagni; tutti i posti assegnati. Per le prove automatiche la chiave `veilbreak-fiera-anomalia-prova` in localStorage sceglie l'Anomalia («nessuna» la toglie).
- Test: `tests/fiera-novita.test.mjs` (10 prove), `tests/e2e/fiera-novita.cjs` (coppia completa fino alla classifica, anche con `LANDSCAPE=1`).
- Ancora da valutare con l'utente: regola immediata per il mazzo vuoto (es. 5 carte dal cimitero la prima volta) oppure carte che aggiungono carte nel quarto set.

## Solo orizzontale: DA FARE nei prossimi giorni (proposta accettata dall'utente il 4 dicembre)
- Bloccare la rotazione in orizzontale nell'app Android (`sensorLandscape` in AndroidManifest, così si gira di 180°) e `"orientation": "landscape"` nel manifest web.
- Nel browser (iPhone/Safari non si blocca): schermata «Gira il telefono» quando è in verticale.
- Giro di controllo di tutte le schermate in orizzontale (menu, Storia, Collezione, Mazzi, Negozio, Missioni, Fiera, tutorial, buste) e sistemazione dei punti meno curati; aggiornare le prove e2e che usano il verticale.
- Facoltativo: togliere poco alla volta il CSS solo verticale.

## Barra in basso: tasto «Modalità» e accorpamenti — PROSSIMO AGGIORNAMENTO (richiesta dell'utente del 4 dicembre)
Oggi la barra ha 7 tasti (Partita, Storia, Missioni, Mazzi, Collezione, Negozio, Tutorial) e Fiera, Discesa e Rissa sono nascoste in «Altre modalità» dentro Partita.
Proposta (da mostrare all'utente con un'anteprima prima di farla):
- **Gioca**: la partita classica contro il computer o con un amico (l'attuale Partita).
- **Modalità** (tasto nuovo): schermata a riquadri grandi con Storia, La Fiera del Velo (con il rango), Discesa nel Velo, Rissa della settimana e Tutorial, ognuno con il suo stato (capitolo raggiunto, partita in corso, record, regola della settimana, lezioni fatte). Storia e Tutorial escono dalla barra.
- **Collezione** con dentro i Mazzi (due schede: Carte e Mazzi, come nella collezione a libro con i mazzi a destra): un tasto in meno.
- **Missioni** e **Negozio** restano.
- Risultato: 5 tasti (Gioca, Modalità, Collezione, Missioni, Negozio), più grandi e facili da toccare anche in orizzontale. Pallino rosso sul tasto Modalità quando c'è qualcosa di nuovo (Rissa nuova, Fiera in corso).
- Da fare insieme al passaggio al solo orizzontale; aggiornare le prove e2e che cliccano i tasti della barra.
- **In orizzontale la barra va in basso** (richiesta dell'utente del 4 dicembre, con screenshot): oggi in orizzontale è una colonna a sinistra; va spostata in una striscia orizzontale sul fondo dello schermo, bassa (icona + nome, circa 3–3,5rem), così il contenuto usa tutta la larghezza. Tenere conto della barra dei gesti di Android (safe-area in basso).

## Schermo intero come il Samsung S25 Ultra — PROSSIMO AGGIORNAMENTO (richiesta dell'utente del 4 dicembre)
Nello screenshot dell'utente restano bande nere (in basso e ai lati): l'app deve occupare tutto lo schermo.
- App Android: modalità immersiva (nascondere barra di stato e barra di navigazione, che ricompaiono con uno scorrimento dal bordo), disegno «edge-to-edge» e uso dell'area della fotocamera (`layoutInDisplayCutoutMode` = shortEdges / always).
- CSS: `viewport-fit=cover`, `100dvh`/`100dvw` al posto di misure fisse, margini con `env(safe-area-inset-*)` solo dove serve (fotocamera e angoli arrotondati) e nessuna banda nera.
- Formato di riferimento: S25 Ultra, 3120×1440 (circa 19,5:9; in CSS circa 915×412 in orizzontale). Controllare con screenshot a quelle misure anche tavolo di gioco, Fiera, Collezione e buste, e che nulla resti tagliato sotto la fotocamera.
- Nel browser: tasto «Schermo intero» (Fullscreen API) nelle impostazioni o al primo tocco.
- Da fare insieme al solo orizzontale e alla barra in basso.

## Ottimizzazione RAM e batteria (26 dicembre, 0.1.70)
Misure con Chromium (telefono in orizzontale 915x412, CPU del processo principale a riposo per 8 secondi):
home 12,8% → 7,7%; Collezione 19,1% → 7,3%; Negozio 10,9% → 8,4%; partita ferma 5,6% → 4,6%; memoria JS 3-4,5 MB (già bassa).
- Braci (`embers.mjs`): sfumature preparate una volta sola (prima una nuova a ogni brace a ogni immagine), 24 immagini al secondo, tela a risoluzione 1x, al massimo 36 braci.
- CSS «OTTIMIZZAZIONE BATTERIA» in fondo a style.css: niente `backdrop-filter` sui pannelli (sfondi più pieni), immagini di sfondo senza filtro (velo scuro fisso nella vignetta), logo e pulsante principale animati solo in opacità, crepa del Velo solo opacità.
- Memoria tra le partite: nessun accumulo (nell'istantanea della memoria resta al massimo la schermata dell'ultima partita).
- Già presenti: risparmio energetico automatico sotto il 20% di batteria e sui telefoni lenti, audio sospeso con l'app in secondo piano, braci ferme in partita.
- Possibili passi futuri: bagliore di «Fine turno» (box-shadow animato) come livello a parte; miniature più piccole per le icone degli eroi (256px mostrate a 37px).

## ROADMAP (30 dicembre, richiesta dell'utente: «Metti in Roadmap tutto»)
Da lavorare insieme all'utente (al PC). Per le novità grafiche mostrare prima un'anteprima. Ordine consigliato: A1 + B1 + B3, poi A2, poi il resto; il quarto set (A4) è il grande aggiornamento successivo.

**A · Giocabilità**
1. ~~Mazzi che finiscono troppo presto~~ (fatto in 0.1.71, vedi sotto): «Riflusso del Velo», una volta per partita gli scarti tornano nel mazzo quando finisce; solo dopo i danni da esaurimento. Rimisurare la durata con `tools/bilanciamento.mjs`.
2. «Enigmi del Velo», nuova modalità: ogni giorno un tavolo già preparato con un obiettivo («Vinci in questo turno», «Sopravvivi con 3 carte»).
3. Avversari con carattere: stile di gioco per eroe/fazione (Corte prudente, Patto Neon aggressivo, Senza Santi che rischia vita, ecc.).
4. Quarto set: circa 40 carte, nuove parole chiave, carte Luogo/Rituale (restano sul tavolo e danno un effetto ogni turno), carte che aggiungono carte al mazzo.
5. Bilanciamento ancora aperto: Ferro di cavallo (Fiera) ancora debole; alcune sfide tra fazioni a 70/30 (Carnevale contro Corte, Senza Santi contro Patto Neon).

**B · Grafica e sensazioni**
1. ~~Musica che segue la partita~~ (fatto in 0.1.71, sintetizzata nel gioco): strati calma / tensione (vita bassa) / colpo finale (anteprima già vista nella pagina «Anteprime giocabilità»); più avanti brani veri con ACE-Step (serve GPU o servizio esterno, controllare la licenza).
2. Apertura delle buste più spettacolare: la busta si strappa, le carte girano una alla volta con il bagliore della rarità, entrata speciale per le leggendarie.
3. ~~Colpo finale visibile~~ (fatto in 0.1.72): rallentatore, colpo in grande e schermo che trema quando una mossa vince la partita.
4. Leggendarie «vive» nella Collezione: leggero movimento e riflesso di luce che scorre sulla carta.
5. Oboli della Fiera animati (moneta che salta quando si guadagnano).

**C · Solidità e qualità (strumenti)**
1. ESLint nei test prima di ogni APK.
2. Lighthouse + axe-core: controllo automatico di velocità e accessibilità (scritte piccole, contrasto, pulsanti stretti) e correzioni.
3. sharp: miniature piccole per icone e ritratti (es. eroi 256px mostrati a 37px).
4. App Android: `@capacitor/preferences` (salvataggi più sicuri), `@capacitor/app` (tasto Indietro: «Vuoi uscire dalla partita?», salvataggio quando l'app va in secondo piano), `@capacitor/local-notifications` solo se l'utente lo vuole (promemoria missioni, disattivabile).
5. Skill frontend-design per i ritocchi grafici; Graphify già installato nell'ambiente (script di preparazione).
6. Batteria, passi futuri: bagliore di «Fine turno» come livello a parte.

**D · Più avanti**: Atto III della Storia e nuovi eroi; gioco online solo se il gioco ha successo; Play Store per ultimo.

## Prossimi passi (ordine concordato)
1. Fase 5 in un unico APK: contatore della Collezione, richieste del 26 novembre (negozio, buste decorate, animazioni e suoni, tavolo proporzionato, vita più grande, mano piena, ambientazioni, pass settimanale), tipi di creatura (elenco da far approvare), regole per rarità, Rubavita, Scambio, poteri che si evolvono.
2. ~~Fase 6 · gioco in orizzontale e Venezia Sommersa~~ (fatte il 2 dicembre, vedi sopra). Testo originale: **gioco in orizzontale**: il gioco deve seguire la rotazione automatica del telefono, come i grandi giochi di carte; tutto (partita e menu) impaginato anche in orizzontale. In partita: eroi al centro in alto e in basso, i due campi al centro, mano in basso a ventaglio, Essenza e mazzo ai lati, pulsante «Fine turno» a destra. Togliere il blocco verticale (`android:screenOrientation="portrait"` in `AndroidManifest.xml`) e usare l'orientamento del sensore. Anteprima mostrata all'utente il 26 novembre (prova con un foglio di stile aggiunto, non nel gioco).
   **Venezia Sommersa / Carnevale degli Annegati** (illustrazioni già pronte): quinta fazione con le 30 carte 91-120 e le speciali 121-123, parole chiave Maschera, Acqua alta e Missione, eroe Dottore della Peste con potere che si evolve, tavolo «Teatro Allagato» con musica (valzer distorto), dorso e busta nel Negozio, mazzo predefinito, traduzioni, bilanciamento su tutte le 10 coppie di fazioni, IA che sa usare Maschera e Acqua alta.
3. Terzo set per le 4 fazioni originali, Atto III della Storia, nuovi eroi.
4. Più avanti: gioco online (solo se il gioco ha successo), poi Play Store per ultimo.
- Correzioni dalle partite dell'utente in qualsiasi momento.

## Colpo finale (31 dicembre, 0.1.72)
- `finishingBlow(side, uid, target, damage)` in `app.mjs`: quando un attacco all'eroe vince la partita. Partita tua: contro l'eroe l'attacco si risolve prima (`attack`), se `phase === "finished"` parte il colpo finale, altrimenti il solito `lunge`. Computer: in `showAction(action, after)` si guarda lo stato dopo la mossa (`frame.state`).
- Sequenza (circa 4 s, × `speed()`): vignetta sul bersaglio e tavolo ingrandito 1,06; copia della creatura che si carica e parte con scia; lampo, 2 onde, crepe SVG, danno gigante, `body.finale-shake`, vibrazione 220 ms; titolo VITTORIA / SCONFITTA / «{nome} VINCE» (due giocatori) con raggi. Colori per fazione (`.finale-<tema>`, `--glow`/`--core`), avversario in blu freddo (`.foe`). Risparmio energetico o movimento ridotto: solo lampo e titolo.
- Suoni nuovi in `sfx.mjs`: `finaleCharge`, `finaleHit`. CSS in fondo a `style.css` («COLPO FINALE»). Prova: `tests/e2e/colpo-finale-mobile.cjs`. Anteprima approvata: artifact «Anteprima colpo finale VEILBREAK».

## Riflusso del Velo e musica che segue la partita (31 dicembre, 0.1.71)
- **Riflusso del Velo** (`game.mjs`, `reflow`, `reflowMax = 10`): la prima volta che il mazzo è vuoto al momento di pescare (inizio turno o pescata da effetto), fino a 10 carte già usate tornano mescolate nel mazzo: creature morte (`graveyard`, che resta intatto per le carte che lo usano), incantesimi e Segreti giocati (nuovo elenco `p.used`, riempito in `play`) e carte scartate (`discard`, svuotato). Leggendarie al massimo 1 copia, niente Scheggia d'Essenza. Solo la seconda volta arriva l'esaurimento. Avviso al centro (`matchAlerts`), etichetta del mazzo «Mazzo vuoto: arriva il Riflusso», lezione del tutorial aggiornata. Test: `tests/riflusso.test.mjs`.
- Misura (scratchpad `durata.mjs`, 600 partite Difficile contro Difficile): partite con danni da esaurimento 12,7% → 4,0%, turni medi 20,4 → 20,7, vince chi inizia 53,3% → 53,2%.
- **Musica che segue la partita** (`music.mjs`, `setMusicMood`): sopra il tema dell'ambientazione uno strato con volume proprio, «tension» quando un eroe ha ≤ 40% della vita (battito, bordone grave, archi con la seconda minore), «finale» quando la somma degli attacchi del campo avversario ≥ vita rimasta (tamburi da guerra, coro, salite). Calcolo in `matchMood()` in `app.mjs` a ogni disegno del tavolo; dissolvenza di 1,2 s. `tools/registra_musica.cjs` registra anche «hollow:tension», «neon:finale».

## Bilanciamento con le simulazioni (26 dicembre, 0.1.68)

- Strumenti: `tools/bilanciamento.mjs N` (duelli Difficile contro Difficile) e simulazioni della Fiera con le novità attive (3.000 partite, stessi semi prima/dopo).
- Duelli: chi gioca per secondo parte con 2 punti vita in più (`secondLifeBonus` in game.mjs; non vale quando la modalità sceglie le vite). Chi inizia vinceva il 56,7-58,6%, ora 53,3%.
- Carnevale: Sposa del Canale 4/5 (era 5/6), Cortigiana delle Maree costa 7 ed è 4/5 (era 6, 4/6). Fazioni ora tra 48% e 52,4% (prima 46,4-56,8%).
- Fiera: Nonna Ines 3 rinnovi gratuiti; Marionetta del Carnevale 2/1; Dex +3 oboli; Vittoria Sale subisce 1 danno; Kira +2/+1; Orfeo −1 obolo al livello (era −2); Sottocittà +2/+1 (era +2/+2); Benedizione ogni due turni; Ferro di cavallo cura 12 e +1 obolo.
- Posto medio degli eroi nella Fiera: prima da 3,95 a 4,96, ora da 4,29 a 4,77. Benedizione: vittorie dal 33% al 23%.

## Barra in basso in orizzontale e schermo intero (26 dicembre, 0.1.69)

- In orizzontale (altezza fino a 600px) `nav.dock` resta in basso come in verticale; via la colonna a sinistra e il padding di 5rem.
- Bordi sicuri: `--sa-top/right/bottom/left` in cima a style.css = max(env(safe-area-inset-*), --cut-*). Tutti gli `env(safe-area-inset-*)` del CSS usano queste variabili; viewport con `viewport-fit=cover`.
- Android: MainActivity nasconde barra di stato e navigazione (ricompaiono scorrendo dal bordo), disegna anche nella zona della fotocamera e passa gli spazi della fotocamera alla pagina come `--cut-*` in px CSS.
