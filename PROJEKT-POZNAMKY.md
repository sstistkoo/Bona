# Bona – pracovní poznámky k projektu

Interní přehled pro tvorbu aplikace (pro Clauda i autora). Není to obsah aplikace.

## Zadání
- Webová aplikace pro obsluhu CNC karuselu **CHES4** (Sinumerik 840D, HMI Advanced).
- Autor přepisuje své ručně psané poznámky. Fotky posílá po stránkách, nejasnosti se řeší krátkými otázkami.
- Odpovídat česky, stručně (mobil).

## Struktura aplikace
- `index.html`, `app.js`, `style.css`, `sw.js` (service worker, network-first s limitem 4 s – pak uložená kopie), `js/*.js`
- **Stroj** (`js/stroj-data.js` + `js/stroj.js`): kategorie Sonda, Nástroje, Reset, Korekce, Poruchy, Manipulátor, MDA, Smykadlo. Poznámky jsou `{t, p}`, `p` = víceřádkový text.
- **Nová zakázka** (`js/zakazka.js`): checklist, výchozí kroky v kódu (`VYCHOZI`), v localStorage jen odškrtnutí a smazané položky (pole „Přidat do skupiny“ autor nechtěl – doplňky jdou do poznámky).
  - Stroje (`PAR`, `ZAKLAD` = CHES4) s hodnotami: rozteč PARAMDER, konus/posuvy DIRAHOT1 / W_OTVHO1, rádius, Ra, podpěrky VAR_DEF, upnutí ±10, Zero_Offset, Chuck_Stat, OP_Step. Tlačítko nahoře ukazuje vybraný stroj, rozbalí stroje + ＋.
  - Hodnoty se ukazují u bodů seznamu (`HODNOTY_U_BODU`) a v textech postupu přes `{klic}` (`{stroj}` = název).
  - Krok zpět/vpřed: snímky stavu (seznam + stroje) v `bona.zak.zpet/vpred`, max 40. Poznámka do toho nepatří (má pojistku).
  - Výpočet upnutí čelistí u bodu VAR_DEF: skutečná poloha ± rozsah stroje.
  - Záznamy upnutí (`stroje[].upnZ` = {d: Ø, p: skutečná poloha, t}) – v každém rozsahu čelistí (pole `cel`, CHES4 Nagel: 864-938; 1084-1158; 1304-1378) přímka nejmenších čtverců → odhad polohy pro nový Ø. Vztah zatím neověřený: Upínač otevřeno 60, zavřeno bez dílce 365 (krajní polohy táhla), Ø 926 → upnuto 173 (H2/H3 165/185), rozepnuto 99 (H8/H9 90/110). Meze = ±10 kolem středu zaokrouhleného na 5. Rozdíl 99→173 = 74 = šířka rozsahu čelisti na Ø – ověřit dalšími záznamy.
  - Otevřená otázka: konus na štítku 0,034 / 0,038 – který platí?
  - **Přejmenování výchozího bodu** → zapsat starý název do `PREJMENOVANO` v `js/zakazka.js` (jinak se u uživatele objeví dvakrát – uložený seznam obsahuje i výchozí body). Nová pole stroje CHES4 doplní `doplnStroje` (i při kroku Zpět).
  - Jedno tlačítko „Nová zakázka – obnovit vše“ (odškrtne, vrátí smazané body, vymaže poznámku a polohu).
- Odkazy přes hash: `#sonda`, `#reset`, `#korekce`, `#zakazka` …

## Postup změn
1. Upravit data/kód, `node --check`.
2. Zvýšit verzi: `node scripts/verze.mjs` (změní `VERZE` v `app.js` i cache `bona-X.Y.Z` v `sw.js`).
   Testy: `node --test` (spouští se i automaticky před commitem přes `.githooks/pre-commit`).
3. Commit + push do `main` (GitHub Pages).

## Stav kategorií
| Kategorie | Stav |
|---|---|
| Sonda | 2 poznámky |
| Nástroje | 6 poznámek |
| Reset | 1 poznámka |
| Korekce | 5 poznámek (+ spodní rádius díry W_SPRAD1) |
| Poruchy | 4 poznámky (manipulátor nejede → NZ, požadavek na údržbu IWI/IFS, filtry, sonda K1) |
| Manipulátor | 10 poznámek (+ seřizovací režim; doplněno z manuálu LK4) (volant, linka, pozice, bezpečnost, M2 ruční/automat, převoz) |
| MDA | 5 poznámek (OSTORE2, základy MDA, RELEASE/GET/GETD, otáčky M3=3 S3=3000, výměna nástroje L6("název")) |
| Smykadlo | 2 poznámky (zajetí nástroje do výměníku – P zásobník, T+; uvolnění/upnutí nástroje: JOG → C3 na úhel 0 → Menu Select → > → Ručně → Nosič nástroje → T+/T−) |
| Nová zakázka | 4 skupiny hotové |

## Funkce přidané navíc
- Přihlašovací brána `js/heslo.js` (SHA-256 otisky v kódu, heslo se pamatuje v telefonu). Dvě hesla: jedno = bez fotek (třída `bez-fotek`, `window.BONA_BEZ_FOTEK` – fotky se nevykreslí ani nestáhnou), druhé = s fotkami. Odhlásit v Poznámkách. Není to skutečná ochrana – repozitář i web jsou veřejné a fotky v `img/` jsou dostupné přímo přes adresu (autor o tom ví a zvolil to tak).
- **Prohlížeč fotek** (`js/foto.js`, 2. 12. 2026): klepnutí na fotku (Stroj, Nová zakázka) → celá obrazovka, přiblížení prsty / dvojklepnutím / kolečkem, listování tažením do stran nebo ‹ ›, zavření ✕, tažením dolů, Esc nebo Zpět (history.pushState).
- Fotky u poznámek: `img/` + pole `f` u poznámky (zmenšit na 1000 px, JPEG ~72). Service worker je předem nestahuje (kvůli režimu bez fotek) – uloží se pro offline, až když se zobrazí.
- Záloha dat (sekce Poznámky): export/import všech klíčů `bona.*` do JSON, kromě `bona.pristup`. Před obnovou se uloží kopie (`bonaPredObnovou`) → tlačítko „Vrátit stav před obnovou“. Po 14 dnech bez zálohy lišta s připomenutím („Později“ = +3 dny).
- Pojistky proti ztrátě dat: `window.hlidejText` (app.js) u poznámek – při smazání víc než poloviny textu tlačítko „Vrátit smazaný text“; Směna má „Obnovit smazané body“.
- Kotva `#…` z adresy se po otevření sekce smaže – po dalším načtení se otevře kalkulačka.
- Service worker stahuje s `cache: 'no-cache'` a po aktualizaci se stránka jednou sama obnoví (dřív se míchaly staré a nové soubory).
- Mobil: spodní lišta (`BNAV` v `app.js`), menu s hledáním a „Naposledy“; na šířku karty vedle sebe.
- `js/vypocty.js` je generovaný ze SKICA (`scripts/prevzit-ze-skici.mjs`) – needitovat ani nerozdělovat ručně.
- **Kalkulačka** (`js/nastroje.js`): 20. 11. 2026 přidáno `%` (= /100, 200×10% = 20; spodní řada `. 0 % =`) a 📋 kopírování výsledku – podle porovnání se SKICA (ta naopak převzala z Bony funkce ve výrazu, průběžný výsledek, ^, domyšlené ×).
- **Lišta + − × ÷ ( ) =** (`js/znamenka.js`, 20. 11. 2026, převzato ze SKICA `mathKeyBar.js`): nad číselnou klávesnicí u polí `inputmode="decimal"` a `type="number"` (to je na dobu psaní textové); výraz se při potvrzení pole (change/Enter) přepočítá na číslo – kalkulačky v `app.js` čtou `parseFloat`, takže „50/2“ by jinak bylo 50. Výjimka `data-no-math`. Okénko u náčrtu kužele se klepnutím na lištu nezavře.
- **Kužel – záložka Přechod R** (`js/kuzel-r.js`, 20. 11. 2026): stejné jako ve SKICA – rádius tečně na čelo na vrchu i spodku (průsečík nebo začátek R na čele, úhel a směr čela, konec čela Ø/délka), klikací profil, body R v Ø a hloubce/Z, ★ krajní Ø pro posuvku. Výpočty a profil = `Vypocty.taperFillet` (ze SKICA `taperFilletMath.js` + `taperFilletSketch.js`). S `js/kuzel.js` se propojuje přes `window.BonaKuzel` (pole kužele, větší strana, převzetí průsečíku, okénko u náčrtu). Směr G2/G3 se záměrně neukazuje.
- Veřejnost: heslo operátora k volantu bylo z poznámky Manipulátor odebráno (v historii gitu zůstává) – hesla do poznámek nepsat.
- Trvalé úložiště: `navigator.storage.persist()` při startu (app.js), aby prohlížeč data sám nesmazal.

## Ovládání stroje – ověřené (podle autora)
- **Nahrát** (HD→NC, Load) a **Navolit** je jeden krok.
- **Odložit** (NC→HD) jen vyloží program do paměti řídicího systému, neposílá do PC.
- **X ve sloupci „Zaveden“** = program je navolen/nahrán ve stroji. Starý se nejdřív zruší, pak se navolí nový.
- **CIMCO**: DOWN/UP jsou složky (DOWN = z PC do stroje, UP = ze stroje do PC), ne tlačítka.
- Odeslání do stroje jde i pravým tlačítkem myši.
- **Reset** vynuluje posunutí nulového bodu → před ním si zapsat OFFSET X, Z a po resetu je zadat znovu.
- Barvy obrobku při resetu: šedá = neobrobeno, zelená = obrobeno, červená = zmetek.
- Skok na operaci v programu: **CUT_MEM** (rozdělovač skoků); číslo operace se bere odtud.
- Středník před `GOTOF` udělá z řádku poznámku → měrný řez se přeskočí (po resetu jít rovnou na sondu a hotovo).
- **Korekce rozměru**: Select → Parametry → klávesa CHANNEL (kanál 2 = suport) → seznam zásobníku (kurzorem na správný nůž) → Detaily nástroje → Data břitu → druhá geometrie (u díry −0,01 = menší průměr). Opotřebení: Opot-L 1–3 v seznamu.
- Názvy: konus = `_KO`, posuv = `_F1/_F2`, úběr 0,03 jde do `_D1`; „íčko“ = podpěrky.

## Otevřené otázky (zatím nezodpovězeno)
- Manipulátor (volant): co dělá TRD M7 / M8 (POZASTAVENÍ / START); MĚŘ 1.op / 2.op a PROTOČ v Ovládání VDM; 3OP a 4OP u HES; jak se potvrzuje po zavření dveří (NZ). Autor se v manipulátoru teprve zorientovává – doplňovat postupně.
- Nástroje: ověřit klávesu „>“ (přepnutí softkláves; klávesa ^ = o úroveň zpět potvrzeno). Délky 1/2 a radius FR25 potvrzeno.
- Manipulátor: sklady S2–S4 potvrzeny; v ruční obrazovce jsou tlačítka X a Y (v sešitu X a Z).
- MDA OSTORE2: C_OFF (2) potvrzeno (vypnutí režimu C-osy pro osu/vřeteno 2); G56 z dokumentace.
- „Nahrát program“ na konci „Přepsání programu“: samostatný krok, nebo duplicita?
- Reset: je „Auto → Start“ a „2× Start“ jeden krok?
- Sonda: význam „K1“, co dělat při rozdílu > 0,01, prázdná čísla v menu.
- Má se středník u `GOTOF` po použití zase smazat? Význam „1205 (vypnout měrný řez)“.
- Přesný zápis proměnných (Name_OF_Workpiece, OP_Step, Zero_Offset, Chuck_Stat…).
- Seřizování: kde je podpěrka 97,7, význam „upínání −10/+10 od skutečné“.
- Korekce: které pole je „druhá geometrie“, platí −0,01 vždy, nebo je to příklad? Opotřebení vrtáku přímo v seznamu zásobníku?

- Smykadlo: funkce T+ / T− (uvolnit / upnout) autor záměrně nechal bez určení – nedefinovat.

## Pravidla pro zápis poznámek
- Přepisovat věrně, nic si nedomýšlet; nejasné buď zeptat, nebo označit.
- Kroky číslovat, obrazovky a tlačítka pojmenovat tak, jak jsou na stroji.
- Název poznámky stručný a konkrétní.
