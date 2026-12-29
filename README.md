# Testmoj — Generator testova iz gradiva

**Živo:** [testmoj-app.vercel.app](https://testmoj-app.vercel.app)

Web aplikacija u kojoj nastavnik učita **PDF sa gradivom** (ili zalijepi tekst), izabere **vrstu dokumenta**, **tipove pitanja i broj pitanja**, izabere **besplatni AI provajder**, zalijepi **svoj besplatan API ključ** i dobije gotov školski dokument:

- **Test za provjeru znanja** — u čistom **LaTeX-u** (`.tex` za preuzimanje) i **PDF-u** koji se automatski kompajlira (A4, zaglavlje sa školom i predmetom, tabela za ime/datum/bodove, uputa, pitanja i rješenja),
  - **tačno 1 stranu** (samo prednja strana) ili **tačno 2 strane** (prednja i zadnja strana) — aplikacija sama zbija raspored u nekoliko nivoa dok test ne stane u zadati broj strana i upozori ako mu ni najveće zbijanje ne pomogne,
  - **grupe (A, B ili A, B, C)**: svaka grupa dobije svoja drugačija pitanja istog broja i bodovanja; testovi za sve grupe idu jedan ispod drugog (svaki na novoj strani), a zatim rješenja i bodovanje za svaku grupu posebno,
  - **opciona rješenja i bodovanje** na posebnoj strani na kraju dokumenta (za nastavnika): tačni odgovori, objašnjenja, postupak za računske zadatke i tabela bodovanja po zadacima,
- **Banka pitanja** — priprema za test za učenike: pitanja su na početku, a tačni odgovori i objašnjenja na kraju dokumenta; bez bodovanja, tabele bodova, vremena rada, polja za ime i ograničenja na 1–2 strane (fajl `priprema_...`),
- **HTML pregled** odmah na stranici,
- dugme **Overleaf** za otvaranje LaTeX-a u Overleafu.

Aplikacija je rađena po uzoru na [priprema.vercel.app](https://priprema.vercel.app) (isti tok za API ključeve i provajdere), prilagođena za generisanje testova, grupa testova i priprema za test.

## Tipovi pitanja

| Tip | Opis | Podrazumijevano |
| --- | --- | --- |
| **Zaokruži tačan odgovor** | Pitanje sa četiri ponuđene opcije (a–d), jedna je tačna | 4 pitanja × 1 bod |
| **Dopuni rečenice** | Rečenica sa prazninama (`___`) koje učenik popunjava | 3 pitanja × 2 boda |
| **Tačno ili netočno** | Tvrdnja koju učenik ocjenjuje kao tačnu ili netočnu | 0 pitanja × 1 bod |
| **Poveži pojmove** | Povezivanje pojmova iz lijeve i desne kolone | 1 pitanje × 4 boda |
| **Odgovori na pitanja** | Otvoreno pitanje na koje se odgovara punom rečenicom | 2 pitanja × 4 boda |
| **Računski zadaci** | Zadatak sa postupkom i konačnim odgovorom | 0 pitanja × 5 bodova |
| **Zadatak sa shemom** | Zadatak uz električnu shemu ili crtež (npr. operaciono pojačalo) — shema je obavezna | 0 pitanja × 5 bodova |

Za svaki tip moguće je označiti/odznačiti tip, promijeniti broj pitanja i broj bodova po pitanju. Ukupan broj pitanja i bodova se računa uživo.

## Sheme i crteži (TikZ u PDF-u, SVG u pregledu)

Označi opciju **„Sheme i crteži uz pitanja“** i AI će uz pitanja koja se odnose na strujna kola, operaciona pojačala, grafikone ili geometrijske slike priložiti shemu. Tip **„Zadatak sa shemom“** uvijek traži shemu (uz pitanje, odgovor, postupak i objašnjenje), a može se kombinovati i sa ostalim tipovima pitanja (npr. zaokruži uz shemu pojačala). Sheme rade i u testu (uključujući grupe) i u banci pitanja.

- AI ne crta sirovi LaTeX/SVG, nego vraća **strukturirani JSON opis sheme** (`opis`, `elementi`, `zice`, `tacke`, `tekst`), koji aplikacija sigurno i deterministički prevodi u **TikZ** (za PDF, bez dodatnih paketa osim `tikz` koji se učitava samo kad shema postoji) i u **inline SVG** (za HTML pregled).
- Podržani elementi: dvokraki `R` (otpornik), `C` (kondenzator), `L` (zavojnica), `V` (izvor napona), `I` (izvor struje), `D` (dioda), `S` (prekidač), `opamp` (operaciono pojačalo sa invertujućim ulazom gore, neinvertujućim dolje i izlazom na vrhu trougla), `ground` (masa), `terminal` (priključak) i `dot` (tačka spoja), plus polilinije (`zice`), tačke (`tacke`) i slobodne tekstualne oznake sa inline formulama (`tekst`).
- Koordinate su u proizvoljnim jedinicama (x udesno, y prema gore); shema se automatski skalira da stane u širinu i visinu predviđenu za pitanje (visina se smanjuje i po nivoima zbijanja rasporeda), a njena visina se uračunava u procjenu rasporeda i podjelu na dvije strane.
- Svi natpisi i formule u shemi prolaze isti sigurnosni filter kao i ostatak teksta (bez sirovog LaTeXa, HTML-a ili SVG-a iz AI odgovora).

## Vrsta dokumenta: test, grupe i banka pitanja

- **Test za provjeru znanja** — običan test za sve učenike ili **2 grupe (A, B)** / **3 grupe (A, B, C)**. Kod grupa aplikacija pravi poseban AI upit za svaku grupu, traži drugačija pitanja istog broja i bodovanja, a prethodna pitanja šalje kao spisak da se ne ponavljaju. U dokumentu su testovi poredani jedan ispod drugog (svaki počinje na novoj strani i ima oznaku `GRUPA A/B/C` u zaglavlju i podnožju), a zatim slijede `RJEŠENJA I BODOVANJE` za svaku grupu. Broj strana se provjerava za svaku grupu posebno i upozorava ako neka grupa prelazi zadati broj strana.
- **Banka pitanja** — priprema za test za učenike. Kada je izabrana, sakrivaju se opcije strana, grupa, vremena rada, rješenja i bodova po pitanju. Dokument sadrži pitanja i na kraju `RJEŠENJA I OBJAŠNJENJA` (tačni odgovori, postupak i objašnjenje za svako pitanje) bez bodovanja i bez tabele bodova, bez polja za ime/datum i bez ograničenja na 1–2 strane.

## Podržani besplatni provajderi

| Provajder | Besplatan ključ | Env varijabla (opciono) | Preporučeni modeli |
| --- | --- | --- | --- |
| **Google Gemini** | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) | `GEMINI_API_KEY` | `gemini-4-hydrogen`, `gemini-3.8-flash`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-2.5-flash-lite` |
| **Groq** | [console.groq.com/keys](https://console.groq.com/keys) | `GROQ_API_KEY` | `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`, `allam-2-7b` |
| **OpenRouter** | [openrouter.ai/keys](https://openrouter.ai/keys) | `OPENROUTER_API_KEY` | besplatni modeli sa sufiksom `:free`, npr. `google/gemma-4-31b-it:free`, `google/gemma-4-26b-a4b-it:free`, `z-ai/glm-5.3:free`, `nvidia/nemotron-3.5-super-vl:free` |
| **Mistral** | [console.mistral.ai/api-keys](https://console.mistral.ai/api-keys) | `MISTRAL_API_KEY` | `mistral-medium-latest`, `mistral-small-latest`, `mistral-large-latest`, `ministral-8b-latest` |
| **Cerebras** | [cloud.cerebras.ai](https://cloud.cerebras.ai) → API Keys | `CEREBRAS_API_KEY` | `gpt-oss-120b`, `qwen-3.8-27b`, `inkling-2-small` |

> **Važno:** besplatni modeli se često mijenjaju. Naziv modela je moguće ručno urediti, a dugme **„↻ Osvježi listu“** učitava trenutno dostupne modele direktno od provajdera pomoću tvog ključa. Klik na polje **Model** otvara padajuću listu (strelice gore/dolje, kucanje za filtriranje, Enter za potvrdu, Esc za zatvaranje), a odabrani model se pamti po provajderu.

## Kako se koristi

1. Otvori [testmoj-app.vercel.app](https://testmoj-app.vercel.app).
2. Izaberi provajdera (Gemini, Groq, OpenRouter, Mistral ili Cerebras).
3. Nabavi besplatan API ključ preko linka iznad polja i zalijepi ga u polje **API ključ**.
4. Klikni **Provjeri ključ** da potvrdiš da ključ i model rade (opciono, ali preporučeno).
5. Izaberi **vrstu dokumenta**: **Test za provjeru znanja** (po želji sa 2 ili 3 grupe) ili **Banka pitanja**.
6. Popuni podatke o testu (ili pripremi): škola, nastavnik, predmet, razred, tema, vrijeme rada (ne za pripremu) i napomene.
7. Učitaj **PDF** (prevuci ga u zonu za upload ili klikni) ili **zalijepi tekst** gradiva u polje ispod. PDF se čita lokalno u pregledniku (pdf.js), a tekst se šalje AI modelu do **20.000 znakova**.
8. Označi **tipove pitanja**, upiši **broj pitanja** i (za test) **bodove po pitanju** za svaki tip, po želji uključi **„Sheme i crteži uz pitanja“** (ili dodaj tip **Zadatak sa shemom**), izaberi **1 stranu** ili **2 strane**, po želji grupe i uključi/isključi **rješenja i bodovanje**. Kod banke pitanja rješenja i objašnjenja su uvijek na kraju.
9. Klikni **✦ Generiši i Kompajliraj Test** (ili **Pripremu**) — sačeka se nekoliko desetina sekundi; kod grupa se generiše redom za svaku grupu.
10. Preuzmi **PDF** i/ili **`.tex`**, otvori u Overleafu ili pregledaj dokument na stranici.

Ako AI ne vrati sva tražena pitanja, aplikacija automatski ponavlja upit još jednom sa spiskom onoga što nedostaje, a ako ni drugi pokušaj nije potpun, uzima najbolji od dva odgovora i prikazuje napomenu. Ako model vrati višak pitanja ili pogrešan broj, višak se odbacuje tako da test uvijek ima tačno traženi broj pitanja po tipovima (koliko ih je AI uspio napraviti).

Raspored se automatski prilagođava (4 nivoa: 11pt → 10pt → 10pt zbijenije → 9pt) dok test ne stane u zadati broj strana. Kod grupa se provjerava da svaki test stane u zadati broj strana. Ako ni najzbijeniji raspored ne stane, PDF se i dalje prikazuje uz jasno upozorenje koliko strana test (ili koja grupa) zauzima. Banka pitanja nema ograničenje broja strana.

## Privatnost i sigurnost ključa

- **Ključ se ne čuva na serveru.** Ako je uključena opcija „Zapamti ključ u ovom pregledniku“, ključ se čuva u `localStorage` tvog preglednika; ako nije, ostaje samo u memoriji stranice do zatvaranja.
- Ključ se šalje isključivo kroz serverless rutu `/api/generate` ka izabranom AI provajderu, za taj jedan zahtjev. Server ga ne upisuje u bazu, ne loguje i ne vraća ga u odgovorima.
- **Server može imati svoje ključeve** ako se postave kao env varijable (npr. `GROQ_API_KEY` na Vercelu). Tada posjetioci mogu generisati i bez svog ključa; ako posjetilac ipak unese svoj ključ, koristi se njegov.
- **PDF se čita lokalno** u pregledniku (pdf.js — fajlovi u `vendor/`), ne šalje se na server. AI modelu se šalje samo izvučeni tekst (do 20.000 znakova).
- **PDF kompajliranje** koristi javne servise [latex.ytotech.com](https://latex.ytotech.com) i, kao rezervu, [texlive.net](https://texlive.net). Tamo se šalje samo generisani `.tex` sadržaj (bez API ključa). Ako direktno kompajliranje iz preglednika ne uspije (npr. istekne kvota ytotech-a), zahtjev se prosljeđuje kroz serverless rutu `/api/compile` koja ponovo pokuša ytotech, pa texlive.net sa servera (time se zaobilazi i CORS ograničenje texlive.net preusmjerenja). Ako to ne želiš, možeš skinuti `.tex` i kompajlirati ga lokalno ili u Overleafu.
- Preuzimanje/otvaranje PDF-a radi lokalno u pregledniku preko `blob:` URL-ova, pa PDF ne prolazi kroz naš server.

## Lokalno pokretanje

Potreban je [Node.js](https://nodejs.org/) 18+ i [Vercel CLI](https://vercel.com/docs/cli) (može i preko `npx`).

```bash
git clone https://github.com/adiadnanadi/testmoj.git
cd testmoj
npx vercel dev
```

Otvori `http://localhost:3000`. Prvi put `vercel dev` traži prijavu na Vercel (besplatan nalog je dovoljan).

> Običan statički server (npr. `python3 -m http.server`) nije dovoljan za generisanje jer ne izvršava `/api/generate` — stranica će se učitati, ali će generisanje javiti da API ruta nije pronađena.

### Opcioni serverski ključevi za lokalni rad

Kopiraj `.env.example` u `.env.local` i popuni željene ključeve (`.env.local` je u `.gitignore` i ne ide na GitHub):

```bash
cp .env.example .env.local
```

Ako nemaš nijedan serverski ključ, jednostavno unesi svoj ključ u aplikaciji — sve radi i tako.

## Automatsko objavljivanje (GitHub → Vercel)

- **Svaki push na granu `main` automatski se objavljuje** na https://testmoj-app.vercel.app.
- U repozitoriju je hook [`.githooks/post-commit`](.githooks/post-commit) (uključen komandom `git config core.hooksPath .githooks`), pa se **svaki lokalni `git commit` na grani `main` sam pusha na GitHub**, a Vercel zatim za nekoliko desetina sekundi objavi novu verziju.
- Ručna objava (ako ikad zatreba): `npx vercel --prod`.
- Ime Vercel projekta je **`testmoj-app`**, pa je produkcijska adresa `https://testmoj-app.vercel.app`.
- U **Project → Settings → Environment Variables** možeš (opciono) dodati `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `MISTRAL_API_KEY` i/ili `CEREBRAS_API_KEY`.
- `vercel.json` produžava maksimalno trajanje funkcije `api/generate.js` na **300 sekundi**, a rezervne rute `api/compile.js` na **120 sekundi**.

## Struktura projekta

```
testmoj/
├── .githooks/
│   └── post-commit     # automatski git push na GitHub nakon svakog commita na main
├── index.html          # stranica aplikacije (forma, provajderi, izvor, tipovi pitanja, rezultat)
├── styles.css          # dizajn: tamna pozadina, papirna kartica, zlatno-plava paleta
├── app.js              # logika: provajderi, ključevi, PDF izvor, AI upiti, normalizacija, kompajliranje, pregled
├── latex.js            # Unicode → LaTeX, sigurnosni filter formula, HTML/SVG prikaz formula i shema, TikZ crtanje, sastavljanje .tex testa/grupa/pripreme
├── vendor/
│   ├── pdf.min.js      # pdf.js 3.11.174 (UMD) — čitanje PDF-a u pregledniku
│   └── pdf.worker.min.js
├── api/
│   ├── generate.js     # serverless proxy: sigurno prosljeđuje zahtjeve provajderima
│   └── compile.js      # rezervno server-side kompajliranje LaTeX-a (ytotech → texlive.net)
├── vercel.json         # podešavanja Vercel funkcija i headera
├── package.json        # naziv projekta i skripta za lokalni razvoj
└── .env.example        # primjer opcionih serverskih ključeva
```

### Kako radi AI sloj

1. Aplikacija pošalje `/api/generate` zahtjev sa izabranim provajderom, modelom i tvojim ključem (ili se koristi serverski ključ ako tvoj nije unesen).
2. Serverless funkcija poziva odgovarajući API (Gemini, Groq, OpenRouter, Mistral ili Cerebras) — isti proxy kao u projektu Priprema, sa prevodom grešaka na bosanski i automatskim prilagođavanjem limita tokena.
3. Model vraća strogi JSON (`{naslov, upute, pitanja:[...]}`). Aplikacija JSON popravi (LaTeX backslashovi u JSON stringovima), normalizuje pitanja svih sedam tipova (uključujući strukturirane sheme), provjeri broj pitanja po tipovima i po potrebi ponovi upit. Kod grupa se ovaj korak ponavlja za svaku grupu (A, B, C) uz spisak već iskorištenih pitanja; kod banke pitanja sistemski i korisnički upit traže i objašnjenje za svako pitanje. Iz JSON-a se **sama** gradi LaTeX (bez sirovog LaTeX koda iz AI odgovora); formule su dozvoljene samo kao sigurnosno filtrirani inline `$...$` izrazi koji se prikazuju i u HTML pregledu (bez vanjskih biblioteka) i u PDF-u. Sheme se iz strukturiranog opisa crtaju kao TikZ (PDF) i SVG (pregled).
4. PDF se kompajlira direktno iz preglednika preko `latex.ytotech.com` (`pdflatex`, pa `xelatex`/`lualatex` kao rezerva; kod kvote `429` odmah se prelazi na rezervu). Ako to ne uspije, poziva se `/api/compile` (ytotech sa servera, pa `texlive.net`), a na kraju i direktni `texlive.net`. Broj strana se provjeri pdf.js-om: ako test prelazi zadati broj strana (npr. 1 strana + rješenja → 3 strane), raspored se automatski zbija i ponovo kompajlira. Kod grupa se u PDF-u prepoznaju početak i broj strana svakog testa i rješenja prema oznakama `GRUPA A/B/C` i naslovima rješenja; kod banke pitanja početak rješenja se prepoznaje po naslovu `RJEŠENJA I OBJAŠNJENJA`.
5. Ako kompajliranje i tada ne uspije, dokument ostaje dostupan kao HTML pregled i `.tex` fajl, uz dugme za Overleaf.

### API ruta

`GET /api/generate` vraća koji provajderi imaju serverski ključ:

```json
{ "ok": true, "configured": { "gemini": false, "groq": true, "openrouter": false, "mistral": false, "cerebras": false } }
```

`POST /api/generate` prima:

```json
{
  "provider": "groq",
  "apiKey": "opciono — ako nije poslat koristi se serverski ključ",
  "model": "openai/gpt-oss-120b",
  "system": "opciono sistemsko uputstvo",
  "prompt": "tekst upita",
  "maxTokens": 16000,
  "temperature": 0.35,
  "json": true
}
```

Za osvježavanje liste modela: `{ "action": "listModels", "provider": "groq", "apiKey": "opciono" }`.

`POST /api/compile` prima `{ "latex": "..." }` (najviše 300.000 znakova) i vraća PDF (`application/pdf`) ili `{ "errors": [...] }`. Ne zahtijeva ključ i ne čuva sadržaj; koristi se kao rezerva kada direktno kompajliranje iz preglednika ne uspije.

## Ograničenja i savjeti

- Besplatni planovi imaju stroge limite (broj zahtjeva po minuti/danu). Ako dobiješ poruku o limitu ili kvoti, sačekaj malo ili pređi na drugi provajder/model.
- Odgovor provajdera se čita kao stream: ako provajder ućuti 60 s ili generisanje pređe 3 minute, zahtjev se prekida uz jasnu poruku, a brzi zastoj (npr. veza bez odgovora) automatski se ponovi još jednom. Ako i tada ne uspije, probaj drugi model ili smanji broj pitanja.
- Ako je PDF skeniran (nema tekstualni sloj), čitanje neće dati tekst — tada zalijepi tekst ručno u polje.
- Za jednostrani test preporučuje se do ~16 pitanja, za dvostrani do ~28 pitanja; previše pitanja se ne može fizički smjestiti ni uz najzbijeniji raspored. Kod grupa to važi po grupi, a banka pitanja nema ograničenje strana.
- Ako model vrati prekinut odgovor ili nevalidan JSON, pokušaj ponovo ili izaberi drugi model (npr. `gemini-3.5-flash-lite` ili `openai/gpt-oss-120b`).
- Generisani sadržaj uvijek pregledaj prije upotrebe u nastavi; AI može pogriješiti u stručnim detaljima.
- Podrazumijevane vrijednosti (škola, nastavnik) možeš promijeniti u `index.html` ili ih jednostavno prepiši u formi.

## Autor

Adnan Sahanić — [github.com/adiadnanadi](https://github.com/adiadnanadi)
