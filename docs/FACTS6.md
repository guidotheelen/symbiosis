# Fact check of the notebook (Naturalist, round 6)

98 food pairs checked, ids 8-63: **25 real, 52 plausible, 10 doubtful, 11 wrong**. No source file was changed.

- **Real**: a source names this prey, or its direct group, for the species or genus.
- **Plausible**: fits what the group eats; no source for this pair.
- **Doubtful**: no support found, and size or usual prey speaks against it.
- **Wrong**: contradicts the known diet of the species or its genus, or is far off in size.
- Habitat alone never makes a pair wrong, because the game mixes habitats on purpose (section 4).
- Most sources were read as search summaries or abstracts, not as full papers.

## 1. Wrong pairs and the fix
`eats` drives the notebook and the aimed hunt, so deleting a key normally changes both. Some animals also swallow whatever small thing is at the mouth through their own filter (`gulp`, or the jump of copep), whatever the list says. "Text" means behaviour can stay. "Behaviour" needs a balance run.

| Pair | Why | Proposed fix | Kind |
|---|---|---|---|
| foram > gastro, elegans, coleps | Elphidium grazes on diatoms | Rename to `Ammonia tepida`: in the laboratory it catches nematodes and copepods [5] (not shown in the field; I read only a search summary of the abstract). Its shell is also a spiral of many rooms, so the fact stays true. Prey and code stay. Gastrotrichs and Coleps become plausible, not proven, and elegans stays a habitat mix. Check that the plate drawing still fits | Text (name) |
| kino > gastro, elegans | It eats diatoms, bacteria and detritus | `eats: ['rod']`, or an empty list. Its strike at the player stays a game idea | Behaviour, a real balance question: bacteria are everywhere, and a fed hunter stops seeing the player |
| copep > clost | A bacterium is too small to hunt | Remove `clost` | Behaviour, small: it stops aiming at clostridia, but still swallows those in the path of its jump |
| vampy > nostoc | This species drinks green algae only | Rename to `A vampyrellid amoeba`: some of that order do eat filamentous cyanobacteria. Nostoc itself is still unproven. Do not just delete the key: nostoc is its only listed prey in its own stratum, without it only the player's cyanobacterium is left | Text (name) |
| vampy > eugle | Same | Remove `eugle`: they never share a stratum | Text in effect |
| plana > clost, dicty | Far too small for a worm hunter | `eats: ['elegans', 'aeolo']`, and `does`: "Hunts worms, not you. Cut it, and two hunters grow." | Behaviour: it stops clearing clostridia and the many dicty amoebae of the soil |
| plana > vampi | Same | Remove: they never share a stratum | Text in effect |

If balance cannot move, a notebook-only filter that hides these pairs in `MEAL` (src/ui.js) makes the text right without touching the hunt.

**Doubtful, optional:** noose > kino; lacry > coleps, synura; philod > eugle; hydra > param, eugle, synura; actino > param; suct > eugle; bryo > phage. For noose, philod and bryo the list hardly matters: they catch through their own filter, so removing the key is a text change (noose names kino in its own test; keeping kino out of the soil cast would be the real cure). lacry > coleps never meet. The others change behaviour. Hydra comes first: it hunts small animals and keeps four real or plausible kinds of prey; its filter will still swallow a Euglena at its mouth.

## 2. All pairs
A star marks prey that never shares a stratum with its hunter in `CAST`: the notebook shows a meal the player will not see from the starting cast.

| Hunter | Real | Plausible | Doubtful | Wrong | Ground |
|---|---|---|---|---|---|
| folli (Folliculinopsis sp.) |  | rod, clost, vampi, chrom |  |  | The family eats bacteria and other microbes [1]. Which ones: no source. |
| vampi (Vampirococcus lugosii) | chrom |  |  |  | Preys on purple sulfur bacteria [2]. |
| spiros (Spirostomum ambiguum) |  | rod |  |  | Bacteria eater by general knowledge; no source found. |
| vorti (Vorticella campanula) |  | rod, clost |  |  | Bacteria eater by general knowledge; no source found. |
| lacry (Lacrymaria olor) |  | param, eugle | coleps*, synura |  | Eats small ciliates and flagellates, tears pieces out of larger ciliates [3]. Armour (coleps) and a whole colony (synura): no source. |
| foram (Elphidium crispum) |  |  |  | gastro, elegans, coleps | Elphidium feeds on diatoms and keeps their chloroplasts [4]. That work is on E. williamsoni, not E. crispum. Another foram, Ammonia tepida, does catch nematodes and copepods [5]. |
| kino (Echinoderes dujardinii) |  |  |  | gastro, elegans | Echinoderes eats diatoms, bacteria and detritus [6]. |
| nocti (Noctiluca scintillans) | rod | eugle |  |  | Bacteria found in its diet by sequencing [7]. Euglena gracilis is a freshwater cell. |
| gromia (Gromia sphaerica) |  | rod, beggi |  |  | No source on what it eats; bacteria are found on its surface only [8]. |
| noose (Drechslerella dactyloides) | elegans |  | kino |  | Traps nematodes with three-celled rings [42]; C. elegans itself not named in what I read. Only nematodes are documented; a marine mud dragon is also a habitat mix. |
| elegans (Caenorhabditis elegans) | rod |  |  |  | [10] |
| dicty (Dictyostelium discoideum) | rod |  |  |  | [9] |
| physar (Physarum polycephalum) |  | rod |  |  | General knowledge; the search returned nothing on it. |
| philod (Philodina roseola) | rod | chrom* | eugle |  | Bdelloids eat bacteria, small algae, yeasts [11]. Euglena is large for it; the rotifer Brachionus mostly rejected E. gracilis (search summary). |
| milnes (Milnesium tardigradum) | elegans, philod | eugle, gastro* |  |  | Nematodes, rotifers, algae [12]. No source for gastrotrichs. |
| hydra (Hydra viridissima) | copep | elegans, aeolo*, philod | param, eugle, synura |  | Eats small animals, worms, Cyclops [13]. No source for single swimming cells. H. viridissima takes young copepods and rejects large adults [14]. |
| peran (Peranema trichophorum) | eugle | rod, chrom |  |  | Euglena and algae [15]; this kind of euglenid also takes bacteria. |
| stentor (Stentor coeruleus) | rod, eugle | clost, param, synura |  |  | Bacteria, ciliates, flagellates; Euglena in feeding tests [16]. |
| param (Paramecium caudatum) | rod |  |  |  | Bacteria eater [17]. |
| didin (Didinium nasutum) | param |  |  |  | [18] |
| dilep (Dileptus margaritifer) | param* | gastro, coleps |  |  | Paramecium: escape study [19]. A close relative was seen swallowing a gastrotrich [20]. |
| blepha (Blepharisma japonicum) | blepha | rod |  |  | Cannibal giants are documented [21]. |
| helio (Actinosphaerium eichhornii) | gastro | param*, coleps |  |  | Gastrotrichs named in a review [22]; ciliates in general [23]. |
| actino (Actinobolina vorax) | eugle | philod | param |  | Mainly the rotifer Anuraea; euglenoids now and then [24]. No source for Paramecium. |
| coleps (Coleps hirtus) |  | param* |  |  | Living and dead ciliates [25]. Paramecium: only a hobby report [26]. |
| bursa (Bursaria truncatella) | param, stentor | coleps*, eugle, rod, synura, clost |  |  | Paramecium [27]; Stentor seen in the footage (hyV3iKiP_1g, 117 s). The rest: no source, fits a cell that swallows all. |
| aeolo (Aeolosoma hemprichi) |  | rod |  |  | General knowledge; no source found. |
| gastro (Chaetonotus sp.) | rod |  |  |  | Chaetonotus: detritus, bacteria, small protozoa, algae [28]. |
| copep (Cyclops sp.) |  | param, eugle, synura, coleps, philod |  | clost | Cyclops eats ciliates [29], cyclopoids eat rotifers. A single bacterium is far too small to hunt (judged by size, no source). |
| diffl (Difflugia sp.) |  | rod |  |  | Mainly algae and fungi; small species also bacteria [30]. |
| vampy (Vampyrella lateritia) |  | closte* |  | nostoc, eugle* | V. lateritia is known only from filamentous green algae: Spirogyra, Zygnema, Mougeotia [31]. V. closterii eats Closterium [32]. Bacteria eating is rare in its order, and then mostly filamentous cyanobacteria [33]. |
| plana (Dugesia sp.) | elegans | aeolo |  | clost, vampi*, dicty | A Dugesia ate up to 94 adult C. elegans in 3 hours [34]; oligochaetes are main prey [35]. Single bacteria and amoebae are far too small (judged by size, no source). |
| suct (Tokophrya sp.) | param | coleps*, didin* | eugle |  | Lives on free-swimming ciliates, rarely on flagellates [36]. |
| collo (Collotheca sp.) | eugle | param, synura, coleps*, rod, clost |  |  | Euglenids (Euglena or Phacus) and rhodobacteria seen in the gut of C. atrochoides [37]. |
| bryo (Plumatella sp.) | rod |  | phage |  | Bacteria are eaten and digested [38]. No source for viruses. |

Never together (14): lacry > coleps; philod > chrom; milnes > gastro; hydra > aeolo; dilep > param; helio > param; coleps > param; bursa > coleps; vampy > eugle; vampy > closte; plana > vampi; suct > coleps; suct > didin; collo > coleps.

## 3. Names, facts and does of ids 36-63
All 28 facts were compared by script with SPECIES6.md. 27 are word for word the same.

| Row | Finding | Proposed fix |
|---|---|---|
| tubew | Drifted on purpose: Lamellibrachia satsuma instead of Spirorbis. An earlier search supports the fact (no mouth, no gut, bacteria feed it) [39]; the Wikipedia page of the species does not mention it. That the plume snaps back: not checked | None in the game. The tubew row of SPECIES6.md is out of date |
| closte, does | "Snaps in two" was marked in SPECIES6 as a game idea, not a fact | Keep as a rule of play, or "A dash breaks it in two." |
| aeolo, does | It divides and regrows, but shedding the tail at a touch is unconfirmed | Keep as a rule of play; do not present it as a fact |
| coleps, does | "Comes to the wounded": only a hobby observer reports it [26]. SPECIES6 does not claim it | Keep, or "A pack that hangs on to one victim." (supported [25]) |
| bryo, does | "Filters phages": no source | "A reef that filters the water." |
| vampy, does | "Only what is green": right for algae; the attack on your cyanobacterium is a game idea | Keep |
| collo, fact | Eating its own young rests only on the video episode | Safer: "Its funnel folds shut over the catch." |
| plana, fact | 1/279 is the classic figure; SPECIES6 already notes that a 2018 review gives 1/100, a bigger smallest piece | "A tiny piece can regrow a whole worm." |
| coleps, fact | "Chalk plates under its skin" holds: they lie in sacs under the cell membrane [43]. Wikipedia words it differently | None |
| blepha, does | "Light drives it off" is supported: it turns back at a sudden rise in light and disperses [40] | None |
| synura, magneto, nostoc, kentro, wmite, does | Blinding scales, the way to the exit, sharing food, towing: rules of play, not claims about nature | None |

Of what SPECIES6 marks "unconfirmed", nothing returns in a `fact`. In `does` only the closte game idea does; the aeolo, coleps and bryo claims above were never in SPECIES6.

Names: closte (moniliferum), aeolo (hemprichi) and blepha (japonicum) are examples from SPECIES6 that became the name. Acceptable. suct (Tokophrya) and wmite (Arrenurus) are likewise one genus picked from a wider group. The other names match.

## 4. Mixing the game does knowingly
- **Eras:** each stratum has an age (3.8 to 0.4 billion years), but the species are all living ones.
- **Sea with fresh water or soil:** nocti > eugle, Didinium gargantua (id 3, mostly marine) > param, foram and kino > elegans, dilep, helio, gastro, coleps, copep and bryo (mainly freshwater here) in the marine stratum.
- **Size:** everything is drawn within one scale. Real bacteria are 100 to 1000 times smaller than the worms and copepods that share the screen.
- One line in the notebook would cover it: "Strata mix eras, waters and sizes."

Outside the request: ids 3 and 4. Didinium > param is right for the genus. Amoeba proteus > rod, clost, param, eugle fits: it takes bacteria, flagellates and large ciliates [41].

## 5. Still uncertain
- No source for the diet of gromia, or for bacteria as food of physar, spiros, vorti and aeolo. All are plausible.
- Whether Elphidium crispum ever takes animals: "wrong" rests on the diet of its genus.
- Whether Hydra eats single cells at all.
- The size arguments for copep and plana are mine, not from a paper.

## 6. Follow-up: the new prey of Coleps
Checked after the fixes above went in. Not part of the counts at the top, which describe the first check.

| Pair | Verdict | Ground | Proposed fix |
|---|---|---|---|
| coleps > dilep (sediment) | Plausible | Coleps eats living and dead ciliates and hangs on in groups [25, 44]; a group was seen attacking Didinium, also a hunter with toxic darts [26]. No source names Dileptus as its prey | None. Read it as a wounded or dead one |
| coleps > blepha (soil) | Wrong | Blepharisma species were found able to defend themselves against Coleps hirtus, with the same red pigment our `fact` calls a poison [44]. Whether a wounded one is still protected: not found | Replace `blepha` by `aeolo`: `eats: ['aeolo', 'dilep']` |

Why aeolo: it shares the soil stratum with Coleps and is a freshwater animal. Coleps eats tissue of living and dead small animals (rotifers, crustaceans, midge larvae) [44]. Aeolosoma itself is not named, so the pair is plausible, not real. Blepharisma is the only other ciliate in the soil cast, so no ciliate can take its place there.

Kind: behaviour. `eats` decides what Coleps may swallow, and also lets it hunt wounded prey that is no threat. Blepharisma is a threat, so a pack will still bite a wounded one without the key; it only stops eating it.

## Sources
1 en.wikipedia.org/wiki/Folliculinidae. 2 PMC8080830. 3 nies.go.jp/chiiki1/protoz refere 7579; en.wikipedia.org/wiki/Lacrymaria_olor. 4 PMC8857221; nature.com/articles/s41396-021-01128-0. 5 hal.archives-ouvertes.fr/hal-01248040 (search summary; the page itself refused access). 6 animaldiversity.org/accounts/Kinorhyncha. 7 nature.com/articles/s41598-017-05991-w. 8 en.wikipedia.org/wiki/Gromia. 9 en.wikipedia.org/wiki/Dictyostelium_discoideum. 10 pubmed 27317746. 11 en.wikipedia.org/wiki/Bdelloid. 12 en.wikipedia.org/wiki/Milnesium_tardigradum; animaldiversity.org/accounts/Milnesium_tardigradum. 13 en.wikipedia.org/wiki/Hydra_(genus) (page read). 14 scielo.br/j/bn/a/NVQnpnKzfCcCkn3c4rpyRMP. 15 en.wikipedia.org/wiki/Peranema. 16 nies refere 1343; en.wikipedia.org/wiki/Stentor_(ciliate). 17 search summary, "bacterivorous ciliate"; uchicago physzool.13.4.30151591 (P. multimicronucleata). 18 en.wikipedia.org/wiki/Didinium. 19 nies refere 7328. 20 doi 10.1080/24750263.2022.2095048. 21 en.wikipedia.org/wiki/Blepharisma. 22 par.nsf.gov/servlets/purl/10440759. 23 realmicrolife.com/actinosphaerium-eichhornii. 24 archive.org biostor-6909. 25 en.wikipedia.org/wiki/Coleps (page read). 26 microcosmos.foldscope.com/post/transfer_136316. 27 PMC8540807. 28 encyclopedia.com and thorp_covich_gastrotrichs_2010 (caryinstitute.org). 29 nature.com/articles/s41598-022-14301-y. 30 en.wikipedia.org/wiki/Difflugia. 31 en.wikipedia.org/wiki/Vampyrella_lateritia (page read). 32 PMC3280292. 33 en.wikipedia.org/wiki/Vampyrellida. 34 Beier et al. 2004, pub.uni-bielefeld.de/record/1609360. 35 doi 10.1007/s10750-018-3642-8. 36 nies refere 786. 37 plingfactory.de, Collotheca atrochoides. 38 research.unipg.it/handle/11391/1423290 and kmae-journal.org 2018008. 39 doi 10.2108/zs130259. 40 nies refere 906; scilit "Action Spectra for Step-Up Photophobic Response in Blepharisma". 41 scientificamerican.com/blog/ocelloid (gluttonous ciliate postscript). 42 PMC11596859; en.wikipedia.org/wiki/Arthrobotrys_dactyloides. 43 protisten.de/?p=28297; pubmed 23228488. 44 Coleps toxicyst chapter, intechopen.com/chapters/62301 (page read through a summarising tool); the Blepharisma tests: doi 10.1080/24750263.2017.1353145 (full text refused access).
