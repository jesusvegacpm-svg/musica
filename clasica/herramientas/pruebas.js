// Comprueba que el motor reconoce cada obra en títulos reales de Spotify.  Uso: node clasica/herramientas/pruebas.js
const M = require("../motor.js"), cat = M.crear(require("../obras.json"));
const W=q=>M.buscar(cat,q,1).obras[0].obra;
const c=[ // obra, título, artistas, álbum, esperado
['beethoven 7 sinfonia','Beethoven: Symphony No. 7 in A Major, Op. 92: II. Allegretto','Ludwig van Beethoven|Nikolaus Harnoncourt','x',1],
['beethoven 7 sinfonia','Sinfonía Nº 7 Beethoven','Vladimir Fedoseyev','x',1],
['beethoven 7 sinfonia','Beethoven: Symphonies Nos. 1 - 9','Ludwig van Beethoven','x',1],
['beethoven 7 sinfonia','Beethoven: Symphony No. 5','Ludwig van Beethoven|Kurt Masur','x',0],
['beethoven 7 sinfonia','Beethoven: Symphonies Nos. 7 & 8 - Overture from the Ruins of Athens','Ludwig van Beethoven','x',1],
['mahler 5','Mahler Adagietto from 5th Symphony','Mahler|Benjamin Yusupov','x',1],
['mahler 5','Symphony No. 5 in C-Sharp Minor: IV. Adagietto','Gustav Mahler|Leonard Bernstein','x',1],
['mahler 5','Mahler: Symphony No. 3','Gustav Mahler','x',0],
['mahler 5','Symphony No. 5 in C Minor, Op. 67: I','Ludwig van Beethoven|Leonard Bernstein','x',0],
['requiem mozart','Requiem, K. 626: Lacrimosa','Wolfgang Amadeus Mozart|Stephen Cleobury','x',1],
['requiem mozart','Réquiem en Re Menor KV 626: Lacrimosa','Wolfgang Amadeus Mozart','x',1],
['requiem mozart','Mozart: Requiem - Lacrimosa - Excerpt','Wolfgang Amadeus Mozart','x',1],
['requiem mozart','Messa da Requiem: II. Dies irae','Giuseppe Verdi','x',0],
['mozart 40 sinfonia','Mozart: Symphony No. 40 in G Minor, K. 550: I. Molto allegro','Wolfgang Amadeus Mozart','x',1],
['mozart 40 sinfonia','Mozart: Symphony No. 41 in C, K. 551 "Jupiter"','Wolfgang Amadeus Mozart','x',0],
['mozart 40 sinfonia','Mozart Sinfonía Nº 40','Wolfgang Amadeus Mozart','x',1],
['claro de luna beethoven','Beethoven: Piano Sonata No. 14 in C-Sharp Minor, Op. 27 No. 2 "Moonlight": I. Adagio sostenuto','Ludwig van Beethoven|Moura Lympany','x',1],
['claro de luna beethoven','Beethoven: Piano Sonata No. 13 in E-Flat Major, Op. 27 No. 1: I','Ludwig van Beethoven','x',0],
['claro de luna beethoven','Moonlight Sonata','Ludwig van Beethoven','x',1],
['claro de luna beethoven','Beethoven: Piano Sonatas Nos. 8 "Pathétique", 14 "Moonlight" & 23 "Appassionata"','Ludwig van Beethoven','x',1],
['cuatro estaciones vivaldi','The Four Seasons (Concerti Op.8 Nos.1-4) Spring (La Primavera) Op.8 No.1 E Major: Allegro','Baroque Festival Orchestra','Vivaldi - The Four Seasons',1],
['cuatro estaciones vivaldi','Spring (La Primavera) Op.8 No.1 E Major: Allegro','Antonio Vivaldi','x',1],
['cuatro estaciones vivaldi','Violin Concerto in E Major, RV 269 "La primavera": I. Allegro','Antonio Vivaldi','x',1],
['cuatro estaciones vivaldi','Las 4 Estaciones: Otoño','Antonio Vivaldi','x',1],
['cuatro estaciones vivaldi','Gloria in D Major, RV 589: I. Gloria','Antonio Vivaldi','x',0],
['pasion san mateo bach','Bach, JS: Matthäus-Passion, BWV 244, Pt. 1: No. 1, Chor.','Johann Sebastian Bach|Nikolaus Harnoncourt','x',1],
['pasion san mateo bach','Matthäus-Passion, BWV 244: Erbarme dich mein Gott','Yo-Yo Ma|Ton Koopman','Essential Yo-Yo Ma',0],
['pasion san mateo bach','Johannes-Passion, BWV 245: Herr, unser Herrscher','Johann Sebastian Bach','x',0],
['pasion san mateo bach','St. Matthew Passion: I','Carl Philipp Emanuel Bach','x',0],
['bella molinera','Schubert: Die schöne Müllerin, Op. 25, D. 795: No. 3, Halt!','Franz Schubert|Ian Bostridge','x',1],
['goldberg','Goldberg Variations, BWV 988: Aria','Johann Sebastian Bach|Glenn Gould','x',1],
['goldberg','Goldberg-Variationen: Variatio 1','Johann Sebastian Bach','x',1],
['violin concierto beethoven','Concerto for Violin and Orchestra in D Major, Op. 61: I','Ludwig van Beethoven','x',1],
['violin concierto beethoven','Triple Concerto for Violin, Cello and Piano in C, Op. 56','Ludwig van Beethoven','x',0],
['hob iii 77','String Quartet No. 62 in C Major, Op. 76 No. 3 "Emperor": I','Franz Joseph Haydn','x',1],
['clave bien temperado','Prelude and Fugue No. 1 in C Major, BWV 846: I. Prelude','Johann Sebastian Bach','x',1],
['heroica beethoven','Symphony No. 3 in E-Flat Major, Op. 55 "Eroica": I','Ludwig van Beethoven','x',1],
['pastoral beethoven','Piano Sonata No. 15 in D Major, Op. 28 "Pastoral": I','Ludwig van Beethoven','x',0],
['patetica beethoven','Piano Sonata No. 8 in C Minor, Op. 13 "Pathétique": II','Ludwig van Beethoven','x',1],
['danubio azul','An der schönen blauen Donau, Op. 314','Johann Strauss II|Carlos Kleiber','x',1],
['carmen bizet','Carmen, WD 31, Act I: Habanera','Georges Bizet','x',1],
['suite para violonchelo 1 bach','Unaccompanied Cello Suite No. 1 in G Major, BWV 1007: Prélude','Johann Sebastian Bach|Yo-Yo Ma','x',1],
['suite para violonchelo 1 bach','Cello Suite No. 2 in D Minor, BWV 1008','Johann Sebastian Bach','x',0],
['danzas eslavas','Slavonic Dances, Op. 72: No. 2','Antonín Dvořák','x',1],
['rachmaninov 2 concierto piano','Piano Concerto No. 2 in C Minor, Op. 18: I. Moderato','Sergei Rachmaninov|Sviatoslav Richter','x',1],
];
let mal=0;for(const [q,t,ar,al,e] of c){const o=W(q),a=ar.split('|');const r=M.corresponde(o,t)&&M.esDelCompositor(o.c,a,[t,al]);if(!!r!==!!e){mal++;console.log('MAL',q,'→',o.titulo,'|',t,r)}}
// Álbumes que pueden llevar la obra dentro, aunque no la nombren
const albumes = [
  ["beethoven op 2 n1", "Beethoven: The Complete Piano Sonatas", 1], ["beethoven op 2 n1", "Beethoven: Piano Sonatas, Vol. 4", 1],
  ["beethoven op 2 n1", "Glenn Gould plays Beethoven: Piano Sonatas Nos. 1-3; 5-10; 12-14", 1], ["beethoven op 2 n1", "Beethoven: Piano Sonatas Nos. 17, 21, and 26", 0],
  ["beethoven op 2 n1", "Beethoven: Complete Cello Sonatas", 0], ["beethoven op 2 n1", "A Beethoven Odyssey - Complete Piano Sonatas - III. Early Sonatas (Op. 2 - Prelude Op. 39/1)", 1],
  ["beethoven op 2 n1", "Beethoven: Piano Sonatas, Op. 10", 0], ["mahler 5", "Mahler: Complete Symphonies", 1], ["goldberg", "Bach: Complete Variations", 0],
];
for (const [q, t, e] of albumes) if (M.puedeContener(W(q), t) !== !!e) { mal++; console.log("MAL álbum", q, t); }
// Primera obra que debe salir en la búsqueda
for (const [q, t] of [["beethoven op.2 n1", "Piano Sonata no. 1 in F minor"], ["chopin op 9 n2", "Nocturnes, op. 9"], ["op 27 no 2", "Piano Sonata no. 14"], ["schubert op 90 n3", "4 Impromptus"], ["haydn op 76 n3", "String Quartet in C major, Hob.III:77"]])
  if (!W(q).titulo.startsWith(t)) { mal++; console.log("MAL búsqueda", q, "→", W(q).titulo); }
console.log(`${mal} fallos en ${c.length + albumes.length + 5} casos`);
process.exitCode = mal ? 1 : 0;
