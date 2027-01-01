# Orient Expedition slot machine

A free-play slot machine for a convention table. One screen shows the dragon and reels, a second is the
button deck, and your phone is the attendant.

## Start it

1. Double-click `Start.bat`. If Windows Firewall asks, allow **Private** networks. Leave the window open.
2. The window prints an address such as `http://192.168.1.20:8080`. Put every device on the same Wi-Fi and open it.
3. Choose **Main screen** on one tablet (tap it once to start sound) and **Button deck** on the other.
4. On your phone choose **Attendant** and enter the PIN from the window.

Quick test on one PC: open the main screen and the deck in two separate, visible windows. Space bar also spins.

## Playing on a phone

1. Start `Start.bat` and leave its window open. This PC is the host; nothing goes on the internet.
2. Connect the phone to the same network as the PC.
3. Open the address the window prints with `/play` on the end, such as `http://192.168.1.20:8080/play`, or scan the SCAN TO PLAY code on the main screen.

The reels are on top and the buttons underneath. Each phone has its own game and its own studs; it never touches the big screen's game.

At a show, a small travel router is the most reliable. Windows' Mobile hotspot also works but takes 8 devices at most. Type the Wi-Fi name and password on
the Attendant page and the screens show a "join the Wi-Fi" code next to the play code. Use a guest network: everybody can read that password.
A phone may warn that this Wi-Fi has no internet; choose to stay connected.

### On GitHub Pages, without a PC

The game also runs from this repository: turn on GitHub Pages (Settings > Pages, branch `main`, folder `/`) and open the address it gives you. It has the reels, all
animations, bonuses, places and sounds, but no tickets, high scores or prize. **SHOW ME** at the top plays any bonus or scene and jumps to any place.

Nothing has to be built: it is always the version that was pushed last. `index.html` is the page and `web/host.js` plays the server. The odds, wheel, prize name and
tuning come from `web/settings.json`, which `Start.bat` keeps up to date when you save changes. The PIN, the alert topic and the Wi-Fi password never go in there.
Your own models show up if the folder `builds` is pushed as well.

### Without internet

The whole game also exists as one file, `public/offline.html` (67 MB): the same game as on GitHub Pages, with everything inside. Save it once and it plays anywhere.

- **From GitHub Pages:** tap **SHOW ME**, then **Save the whole game as one file**. That page is `public/save.html`.
- **From the PC, over Wi-Fi:** with `Start.bat` running, open the printed address with `/save.html` on the end.
- **By cable or cloud:** copy `public/offline.html` to the phone's Download folder and open it with Chrome. On a computer, double-click it.

The file does not update by itself. After changing the game, the tuning or your models, run `runtime\node.exe tools\offline-build.mjs` and save it again. It takes the
odds, prize and tuning from `web/settings.json`, so the PIN, the alert topic and the Wi-Fi password are never in it.

## One expedition, one ticket

Every player starts at stop 1 with a spin of the treasure wheel, which gives 100,000 to 1,000,000 studs (twelve equal slices; change the amounts on the Attendant
page, or empty the box for a fixed start). Finish a bonus at all six stops and, after the finale, the studs that are left become a ticket with a
QR code, next to the picture of the prize. That is the score. The ticket stays up, and the story stays at the end, until a phone scans it; then the next
expedition starts at stop 1. If nobody has a phone, take it down with **Take the ticket off the screen** on the Attendant page. The first phone to scan the ticket owns it and can put a name on it.
A ticket cannot be played on with. NEW GAME on the deck ends the expedition without a ticket.

**Out of studs:** Dr. Kilroy, Johnny Thunder and Pippin Reed are finished off by the villain of the place they are at, blow by blow, in a dark cave that is the same everywhere: the ground behind them falls in, they turn round, he climbs out of the pit, and they run (`public/js/cave.js`; light and reels under Game over on `/tune.html`), and a new expedition starts at stop 1. **Wager Saver:** with too few studs for the
bet, the player picks a smaller bet or risks it all. The chance to win a full spin is the studs divided by the bet, better with Luck; otherwise everything is gone. The villain climbs up to watch, and smashes the board when it is lost.

**Bets:** any stud, lines and multiplier at any stop. There is no limit, so somebody who bets the maximum from the first spin and gets lucky can finish far ahead
of careful players. `runtime\node.exe tools\contest.mjs` plays thousands of expeditions to show how often.
An expedition is about 85 spins. To make it shorter, make Hold & Spin and Free games more frequent on the Attendant page.

Moving a player along the trail with the location switcher makes the ticket a practice ticket, which does not count. Tickets from before this rule do not count either.

**Idle show:** besides the prize, the scores and the QR code to play, a comic strip tells the story so far, how the game works and what to avoid
(`public/js/film.js`). Its speed is on `/tune.html` under Loot and finale.

On the Attendant page:

- **Today** and **Whole show** boards, each with its own reset. Each phone appears once, with its best ticket.
- **Give prize**, **Show QR** again, **Remove name** and **Cancel ticket** for every ticket. Match the check letters with the ones on the player's phone.
- **How the prize is won**: normally the Grand jackpot, and if nobody hits it, the finished expedition with the most studs at the end of the day. It can also be only the ticket, or only the Grand. Phones cannot hit the Grand.
- Whether games played on phones count. On to begin with. Remember that a phone can be played all day.
- **Lock the big screen**: only the main screen and deck connected at that moment can work it. Turn this on at a show.

If a player walks away in the middle, the idle show starts but the expedition waits where it is. The next player carries on with it, or presses NEW GAME. If nobody claims a high ticket, cancel it and the next one moves up.

A web page cannot read a phone's real serial number. The phone's browser keeps a random id instead; it is logged with the type of phone, the name and the times.
Clearing the browser or using a private tab makes a new one. Everything is in `tickets.json`.

## The menu

The yellow MENU button on the main screen and on the deck opens the rules, the payouts at the current bet and the story so far. The numbers
come from the running game. It closes when a spin starts or after 90 seconds without a touch. The story text is in `public/js/story.js`,
the pictures are in `public/art/menu`.

## Best bet, too safe, too risky

The button deck marks every bet for the studs in the purse. `server/advice.js` plays 1,500 expeditions for each number of lines with the odds from the Attendant
page (a few seconds at the start and after a change) and works out how fast the purse grows for every size of bet (Kelly criterion). With the standard odds the
best bet is 10 to 14% of the studs. Below about 2% is "too safe", above about 25% "too risky": less than half of the best growth. Nothing is blocked.

## Luck has arrived

After 12 spins in a row without a real win (a bonus, or at least the bet back), the reels stop one symbol short of a bonus: 5 treasure
chests, or 2 BONUS symbols, with the missing one just out of sight. Then the tables turn: that place's explorer chases the villain across the
reels. The villain leaps and lands so hard that the reel clicks on by
one, the symbol drops in, and the Hold & Spin or free games start for real. It never awards the Grand. The count starts again for each new player
(when the machine goes idle). Nothing gives it away beforehand. Change or switch off the 12 on the Attendant page; the pause, run, leap and reel move are on `/tune.html`.

At Scorpion Palace the dark grey DUPLO boulder of set 7418 rolls after Pippin, who is chasing Lord Sinister. It only comes out for "Luck has arrived".

## The way into the bonus

In the Jungle, at the Yeti's Hideout and at the Passage of Jun-Chi nobody sees the monster at first: the adventurer stands in front with their own card (Dr. Kilroy, Miss Pippin Reed,
Johnny Thunder). When a bonus is won there, a film begins. So it does at the Temple of Mount Everest, where Ngan Pa stands in front all the time. It has two halves:

1. Before the bonus the adventurer takes the gem and the monster wakes up. Its card flips over (`public/js/intro.js`), and the film stops there. The monster now holds on to the reels, and its card counts.
2. After the bonus, when everything is counted, the film goes on and shows how it ends. Then the adventurer stands in front again, and the map opens. On Mount Everest the flight of the Aero Nomad is the bonus between the two.

Everywhere else the villain is in front all the time. For the three monsters in front all the time too, set the first switch under "Chang Wu + guardian" on `/tune.html` to 0.

The films are in cinema format, with black bars and a new camera for every shot, and take 40 to 60 seconds, both halves together. A tap on the button skips the half that is playing. "Stories: the gems" on
`/tune.html` sets the speed, the shape of the picture and how far it tips over when Tygurah appears.

**Jungle** (`public/js/theft.js`), after the comic of set 7411. Dr. Kilroy follows his map over the bridge, pushes a bush aside, lowers the map and finds himself in front of Tygurah. Only a
statue! He puts the map in his pocket and takes the amber gem. Then the statue wakes up. The shot with the whole temple is the picture on the box. On the stone at the end of the
bridge he thinks he is safe, drops his magnifying glass and bends down for it, so Tygurah's claws miss him and his hat knocks the torches. That pulls the frame out, the floorboards tip and fall one after the other, and
only Tygurah goes down with them. Dr. Kilroy never notices a thing. It is played by your own model from `/scenes.html`, which needs the green 16 x 16 baseplate (part 3865);
`public/js/moving.js` finds the floorboards, drawer, bushes, flames and gem by their part numbers. LDraw has no print for the arch (4088) or the map tile: they are drawn by `archPrint`
and `mapPrint` in `public/js/prints.js`. To watch it: "Dr. Kilroy takes the amber gem" on `/tune.html`.

**Yeti's Hideout** (`public/js/hideout.js`), after the comic of set 7412. Pippin photographs the Golden Dingus, and her second flash catches somebody peering out from behind the ice wall, which is a door on the hinge brick
(3830 and 3831). She pulls out a drawer and takes the green gem, but its string pulls the door wide open, and there is the Yeti. He stamps after her until she trips and blinds him with her flash. This needs a model with the baseplate (3865), the
ice wall (6083), the knob (30236) and the gem (30153). To watch it: "Pippin takes the green gem".

**Passage of Jun-Chi** (`public/js/passage.js`), after the comic of set 7413. Johnny takes the red gem off its pedestal, something clicks, and the floor turns: it is the 2 x 2 turntable in the middle of the set, and your model really
turns on it. It spins faster and faster until a torch hits the pillar, and on the other side of the wall stands Jun-Chi. In the second half Johnny pushes him away with the torch, they both go round and round, and Johnny flies out.
This needs the turntable and the gem of the set. To watch it: "Johnny takes the red gem".

**Temple of Mount Everest** (`public/js/summit.js`), after the comic of set 7417. Lord Sinister lands his biplane in front of the temple, has Ngan Pa bar the doors and pulls the pin of the bridge half out. Then he sees
through his binoculars who is coming. The bridge rolls over under Johnny, and he hangs there by one hand until the Aero Nomad comes up. In the second half he is back on the platform, and every trap of your model goes off: the axes swing out
behind the doors, the flap in the floor throws Lord Sinister out through them, and the wall of ice slides away from the Golden Sword. This needs the baseplate (3857) and every moving piece where the instructions put it: bridge and pin,
doors and bar, axes, flap, sliding wall, sword, gem and the four flames. To watch it: "Johnny takes the Golden Sword".

Without such a model the stones simply fall, as in the other places. What the films share (camera, cuts, walking, falling) is in `public/js/play.js`.

## The villain in Hold & Spin

He comes to the front (monsters climb up behind the reels) and stays for the whole bonus. He only throws treasure chests, 2 or 3 of them, when the
last of the 3 spins lands nothing. That puts the spins back to 3. He stops throwing when two places are left. From then on a spin that lands
nothing may make him pound the reels, which doubles 1 to 3 of the chests. The WIN box adds up what is in the chests.

While winnings are counted he gives a golf clap: at the end of a Hold & Spin, after Free Games and after a big win. The dragon only comes for the
award of a Hold & Spin, after the count. "Golf clap" on `/tune.html` plays it; speed and hand height are under "Chang Wu + guardian".

He cannot change the odds of the Grand: whether a Hold & Spin fills all 15 places is drawn at its start. The numbers are at the top of
`server/math.js`: `LAND` (chance that a chest lands in an empty place), `THROW_VALUES` (what his chests hold), `THROW_STOP` (places he leaves),
`POUND` (chance that he pounds). `runtime\node.exe server\simulate.js` shows the payback after a change. "Villain throws chests" and "Villain pounds
the reels" on `/tune.html` play them without a bonus.

Monsters stand right up against the reels all the time: in front of the jackpot signs, their arms in a wide arc, a hand on each end of the frame. They only let go
for a chase. Size and hands: "Chang Wu + guardian" on `/tune.html`.

Human villains (Sinister, Ngan Pa, Chang Wu) stand behind the jackpot signs. For a bonus, a golf clap and now and then in between they sink behind the reels
and rise again in front of the signs.

## Free Games

The total is drawn first, then the reels are dealt to match it: lines of the same symbols that add up to it. A round of Free Games never pays 0.
What a round is worth, and how often, is in `WORTH` in `server/math.js`.

## Everest: the Aero Nomad

On Mount Everest the bonuses are not Ngan Pa's. The balloon of set 7415 comes up over the whole screen, and when it has passed everybody is in the air, with Dr. Kilroy
at the burner cord. Lord Sinister's biplane buzzes them ("VROOOOM!"), and when the winnings are counted he ends up in the snow ("SPLUUUFF!"), as in the comic in the
instructions of the set. The balloon is built from the real parts: canopy 2598 (twice), rigging 6057, ladder 6020, railing 30056, propeller 15790.
"Everest airlift" on `/tune.html` plays it and has the size, height, camera angle, speed, swaying and how often the plane comes. The code is in `public/js/flight.js` (balloon, mountains), `public/js/biplane.js` (his plane, the one of set 7417)
and `public/js/liftoff.js` (what covers the screen).

### "Soft Matte": the style of the painted mountains

A name to use when asking for more backgrounds like these. It means:

- few, big, rounded shapes with blunt, lopsided summits; no needle peaks
- soft streaks running downhill in blue shadow, with a pale rim where the light catches a ridge
- the snow breaks up into frosted grey rock at the foot of the same mountain, never as separate dark mountains
- haze between the layers: the farther away, the paler and bluer
- no hard edges and no small detail, so nothing competes with what is in front

The layers are pictures in `public/art/flight`: `sky`, `far`, `mid`, `near`, `crag`, `cloud` (webp with transparency, left and right edges join). Any of them can be replaced by a picture
of your own with the same name and size. `tools/backdrop.mjs` paints them.

## Your own LEGO builds in the background

Open `/scenes.html` on this server (the tuning page links to it), pick a place, and drop in a model from BrickLink Studio or another LDraw program: `.io`, `.ldr` or `.mpd`. Use the `.io` file if you
have it; an `.ldr` export leaves out groups inside groups. Drag the model to its spot, turn and scale it, hide parts of the built-in scenery if they are in the way, and save. The game shows it right away.

Saving makes the model light enough for a tablet: faces nobody can see are thrown away and the shading in corners is worked out once and stored. It stays a real 3D model, so
the camera, the light and the seasons still act on it. Parts come from the LDraw library that Studio installs on the PC. Your models are in the folder `builds`; keep it when you update.

## Which sound is playing?

"Sounds: what is playing" on `/tune.html` puts a list on the main screen: every sound with its cue, file and loudness while it plays. The same lines go to the browser's
console (F12). Then change the file or loudness in `public/js/sounds.js`.

## The celebration

After the finale everybody is outside in daylight: Johnny in front, Dr. Kilroy and Pippin beside him, and the dragon free in the sky. SPIN turns a wheel (by itself after ten
seconds) that gives 5 to 15 free spins with a giant symbol, at the bet of the last spin. They win about 50 times that bet on average and never less than 5 times. There are no chests and no
Grand in it. What they win is on the ticket that follows. "Celebration round" on `/tune.html` plays it.

## The Grand prize

On the Attendant page set the prize's name and picture: upload one, or paste a link that ends at the picture itself (right-click it, "Copy image address").
The picture is copied to `prize-image.bin` next to `config.json`, so it works without internet. A shine sweeps over it, and with nobody playing it floats from the TOP TICKET WINS sign to the middle of the screen and back. It shows on the GRAND sign, the "WIN A" screen,
the jackpot and hand pay screens, the deck and the menu. The first picture, set 40889, is `public/art/prize.webp` (picture by the LEGO Group).

## Who chases whom

During a bonus the human villains stand right behind the reels, behind the jackpot signs. The monsters (Tygurah, Yeti, Jun-Chi) stand in front of the signs and hold on to the reels. Now and then
the villain chases the explorer across the background; in "Luck has arrived" it is the other way round. For a chase a monster lets go, drops behind the reels and
runs in the distance. Afterwards he climbs up again in the middle: his hands first, then the rest of him. He never comes in from the sides.
With your models of sets 7411, 7412 and 7413 in their places there is no chase in between there: the monster only comes out for the bonus.

On `/tune.html`: "Villains: height", "Monsters: height", how close each stands, how often he chases (0 = never), how fast, and a "Play: Chase" button. Faces and shirts are drawn in
`public/js/prints.js`.

The dragon never flies in the background until the finale has set him free, and is not seen at Dragon Fortress at all before that. At the other stops he comes for the award of a Hold & Spin and in the idle show. "Flies in the background" on `/tune.html` brings him back everywhere.

## The cards count

Each villain's card has the three factors from the 2003 board game. When the card flips over they switch on for 10 spins:

| Icon | Factor | Each point, on ordinary spins | In the big moments |
|---|---|---|---|
| clover | Luck | 4% chance that a losing spin is dealt again as a winner | Wager Saver: the chance is 6% better per point (50% becomes 59% with Luck 3), at most 95% |
| wing | Speed | "Luck has arrived" comes 1 spin sooner | Free games: 1 more game for every 2 points |
| armour badge | Strength | line wins pay 10% more | Hold & Spin: 1 chest doubles before the first spin for every 2 points |

Treasures already found add 1 each and do not run out: amber and red gems Luck, green gem and helmet Speed, shield and sword
Strength. Now and then an icon rides in on a symbol; it recharges that factor. The card in play is under the logo, with a ring round
each icon for the spins left. The factors never change the odds of the Grand; the numbers are at the top of `server/math.js`. Set the 10 on the Attendant page (0 = off).

## The expedition trail

Six places: Tygurah's Roar, Scorpion Palace, Yeti's Hideout, Temple of Mount Everest, Passage of Jun-Chi, Dragon Fortress.
Each finished bonus (Hold & Spin or Free Games) opens the map and moves one stop along. The scene, weather, symbols and music
scale change; pays and odds stay the same apart from the card factors below.

Each stop also has a piece of loot: amber gem, Golden Shield, green gem, Golden Sword, red gem, Golden Helmet. Cards already won
lie face up on the small trail under the GRAND sign with their treasure on them. Finishing a bonus at Dragon Fortress plays the ending of the comic in set 7419: inside the dark
temple the explorers give the stone Guardian his golden sword, shield and helmet; the temple rumbles, the wall behind him falls, and
the Golden Dragon stands in the light. THE END ...? Then a new expedition starts.
This is only for show: it is separate from the GRAND and alerts nobody.

On arrival the place's villain is introduced by its board game card, which flies in face down and flips over.

With nobody playing, the attract mode tours the places by itself.

**Dev tools** (`/tune.html`, PIN) has the location switcher, demo features and every animation curve.

Studs are worth the same as in the TT Games titles: silver 10, gold 100, blue 1,000, purple 10,000.

## Phone alerts for the Grand

Install the free **ntfy** app and subscribe to the topic shown on the Attendant page, then press **Send test alert**.
The PC needs internet for this. If it drops, the Attendant page still beeps while it is open on your phone.
The alert repeats every minute (up to 10 times) until you press **Prize handed over**.

## Convention checklist

- Bring your own router or use a phone hotspot. Venue Wi-Fi often blocks devices from seeing each other.
- Tablets: set Auto-Lock / screen timeout to Never, and plug them in.
- iPad: Share > Add to Home Screen gives a full-screen view. Turn off silent mode. Use Guided Access to lock it to the game.
- Android: tapping goes full screen. Use screen pinning to lock it to the game.
- Turn on **Lock the big screen**, and scan a play code with your own phone on the show's Wi-Fi before opening.
- If the Grand jackpot decides the prize: set **Grand prizes left** to the number of sets you actually brought. At 0 the Grand cannot be won.
- Run a Grand from **Demo** to rehearse.

## Change things

| What | Where |
|---|---|
| Animation curves, timing, flight paths | `/tune.html` (Save writes `tuning.json`) |
| Prize name, prizes left, odds | Attendant page |
| How long before "Luck has arrived" (0 = off) | Attendant page |
| Shapes of Tygurah, the Yeti and Jun-Chi | `tools/monster-build.mjs`, then `runtime\node.exe tools\monster-build.mjs`. Their printing is in `public/js/monsters.js` |
| High scores and tickets | `server/scores.js` |
| The game each player gets | `server/game.js` |
| Phone page | `public/play.html` |
| The main screen | `public/js/display.js` starts it and draws each frame. `layout.js` places everything, `hud.js` has the numbers, `words.js` the big words and talk bubbles, `round.js` plays a round, `bonus.js` the bonuses, `journey.js` the trail and finale, `endings.js` Wager Saver and game over, `signs.js` prize, scores and tickets, `pages.js` the menu, `attract.js` the idle show, `preview.js` the previews. What they share is in `shared.js` |
| Small helpers used everywhere | `public/js/util.js` |
| Settings, pictures and network of the server | `server/settings.js`, `server/pictures.js`, `server/network.js` |
| The game on GitHub Pages | `index.html` and `web/host.js`; its settings are written by `server/web.js` |
| The one file that works without internet | `tools/offline-build.mjs` and `tools/offline`; the page to save it from is `public/save.html` |
| PIN, port, starting studs without the wheel, idle reset | `config.json` (restart afterwards) |
| Pays and symbol weights | `server/math.js`, then `runtime\node.exe server\simulate.js` to check |
| Places: names, symbols, card stats, sky, weather | `public/js/regions.js` |
| Landmarks and scenery | `public/js/scenes.js`; the elephant is `public/js/elephant.js` |
| Landscape paintings behind the sets | `public/art/bg/<id>.webp`; `photo` in `regions.js` sets width, height and sideways shift |
| The country around the Passage of Jun-Chi, after the front page of the 7413 instructions | dirt, grass, bamboo and ripples: `public/js/nature.js`. The Great Wall and the mountains go half way round the place, and `tools/passage-backdrop.mjs` paints them and the dirt |
| The country around the Temple of Mount Everest, after the front page of the 7417 instructions | rubble, snow and stones: `public/js/highland.js`. `tools/everest-backdrop.mjs` paints the mountains and the rubble. What both countries share: `public/js/ground.js` and `tools/paint.mjs` |
| What each character does on the reels | `public/js/gestures.js`; how often under Reels (`reel.idleSec`) on `/tune.html` |
| The celebration | `celebrate` in `public/js/bonus.js`, `PARTY` in `public/js/regions.js`, `PARTY_WHEEL` in `server/math.js` |
| Letters A K Q J, built from bricks | `public/js/letters.js`; colours in `regions.js` |
| Travel map | `public/js/boxmap.js` (paper, border, trail, dragon); the places of the stops are in `stopAt` in `public/js/fx.js` |
| Characters and gear | `public/js/cast.js`, `public/js/models.js` |
| Dragon | `public/js/dragon.js`; how he flies in from the side: `nearDragon` in `public/js/stage.js` |
| What the villains do during spins (climb, peek, run, nod) | `public/js/acts.js` |
| The Aero Nomad over the mountains | `public/js/flight.js`, `public/js/liftoff.js`; paintings in `public/art/flight`, painted by `tools/backdrop.mjs` |
| Your own LEGO builds | `/scenes.html`; code in `public/js/editor.js`, `public/js/bake.js`, `server/ldraw.js` |
| LEGO flames, 12 poses a second | `public/js/flame.js` |
| Game over: the villain with his revolver, scimitar, fists or (Chang Wu) his two guards, the running explorers, Lord Sinister's golf clap and his hook | `public/js/gameover.js` |
| The films: Dr. Kilroy and the amber gem (Jungle), Pippin and the green gem (Yeti's Hideout), Johnny and the red gem (Passage of Jun-Chi), Johnny and the Golden Sword (Temple of Mount Everest) | `public/js/theft.js`, `public/js/hideout.js`, `public/js/passage.js`, `public/js/summit.js`; what they share in `public/js/play.js`; the moving pieces of your models in `public/js/moving.js`; stars in `public/js/stars.js` |
| Finale: inside the temple | `public/js/finale.js` |
| Villain cards | `public/js/cards.js` (drawing), `public/js/regions.js` (names and numbers) |
| Real LEGO part shapes | `public/art/ldraw.*`, made by `tools/ldraw-build.mjs` (below) |
| Logo | `public/art/logo.png` |
| Effects: which recording plays when, and how loud | `public/js/sounds.js`; the recordings are in `public/audio/fx` |
| Bonus songs and the old radio | `public/js/radio.js`; songs in `public/audio/radio` |
| Your own music and sounds | drop files into `public/audio` (below) |

Funny warnings at the bottom of the screen: `public/js/warnings.js`. Joke commission page: `public/commission.html`.

## Your own 3D parts

The dragon, bodies, heads, hats and gear are real part shapes from the LDraw library. To add more, including ones you make:

1. Download and unzip the complete library from https://library.ldraw.org/updates?latest
2. Put your own `.dat` or `.ldr` files in `tools\my-parts`.
3. Add the part number to `PARTS` at the top of `tools/ldraw-build.mjs`.
4. Run `runtime\node.exe tools\ldraw-build.mjs <folder with the library>`.

The part can then be used in `cast.js`, `treasure.js` or `dragon.js` by its number.

Credits: LDraw.org Parts Library, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), recoloured and converted.
Parts by Alex Taylor, Andy Westrate, Bernd Broich, Chris Dee, Damien Roux, Don Heyse, Franklin W. Cain, George Barnes, Gerald Lasser, J.C. Tchang, James Jessiman, John Riley, Lutz Uhlmann, Magnus Forsberg, Massimo Maso, Merlijn Wissink, Nils Schmidt, Orion Pobursky, Paul Easter, Philippe Hurbain, Stan Isachenko, Steve Bliss, Tore Eriksson, William Howard, Willy Tschager.
Fonts: Akaya Kanadaka and Lilita One (cards), Bangers (titles) and Arimo (labels), all SIL Open Font License 1.1.
Talk bubbles: CCMeanwhile Regular 1.10, and Bold Italic for what is written between \*stars\* (`meanwhile-shout.ttf`), (c) 2000 Active Images/Comicraft, designed by JG (`public/art/fonts/meanwhile.ttf`). All rights reserved: a commercial font from comicbookfonts.com.

Landscape backdrops: painted for this game in the style of the 2002 box art, no photographs.

QR codes: qrcode-generator by Kazuhiko Arase, MIT License. 3D: three.js r188, MIT License, in `public/vendor`.

## Your own music

In the background, `music-base-jungle.mp3` (In the Jungle) plays from the opening until the expedition leaves the jungle, and `music-base.mp3` in every other place.

During bonuses a pile of six swing records plays through an old radio: Sing, Sing, Sing, In the Mood, Count G, Etcetera Etcetera, Mark the Strong and Smitten. Every
bonus takes the next record, and the pile is shuffled again once all have been heard. The first two hop between matching beats, so they last as long as the bonus. The
others (`straight` in `radio.json`) start at one of their strong moments and play to their real ending; then the next record goes on. The pile is `SONGS` in `public/js/radio.js`. Long drum breaks are cut down to a short fill: `cuts` in `public/audio/radio/radio.json` lists them by beat, and the first of `starts` is where a song begins. When only one place is empty in Hold & Spin, the band stops and the drummer of Sing, Sing, Sing plays on alone, a little louder; a spin that lands nothing scratches him off the record (`public/js/drums.js`; `drums` in `radio.json` holds the loop; length and loudness under Hold & Spin on `/tune.html`). At the end it jumps to its own
ending; if that would not join cleanly, the needle is scratched off the record. Speed, loudness, age and static are under **Bonus radio** on `/tune.html`.

Effects are recordings from your "Miscellaneous - Sound Effects" folder, copied to `public/audio/fx`. To pick another one, copy it there and put its name in `public/js/sounds.js`.

A file with a matching name in `public/audio` replaces a song or an effect. Reload the main screen after.
Accepts mp3, ogg, wav, m4a (use mp3 or m4a for iPad). For variety, add numbered takes and one is picked each time: `brick-1.wav`, `brick-2.wav`...

| To replace | Name the file |
|---|---|
| stud pickup, while a win counts up / each chest collected (climbs in pitch) | `count`, `collect` |
| end of a count-up | `countEnd` |
| one brick / everything smashing apart | `brick`, `smash` |
| booby trap: temple rumbling / a stone landing / the floor giving way | `rumble`, `rock`, `collapse` |
| a card factor kicking in | `power` |
| reel stopping / treasure chest landing | `stop`, `pearl` |
| treasure found / treasure clicks into place | `loot`, `lock` |
| whip crack when the explorers set off | `whip` |
| big win fanfare | `big` |
| villain's footsteps in "Luck has arrived" | `step` |

Villain and animal recordings, picked at random. They are evened out in loudness:

| Who | Files |
|---|---|
| Tygurah: card flip, big moments, "Luck has arrived" / now and then in the background | `lion_roar_01`... / `lion_idle_01`... |
| Yeti | `rhino_roar_01`... |
| Jun-Chi | `camel_vocal_01`... |
| elephants in the jungle and at Scorpion Palace | `elephant_trumpet_01`... |

Only use recordings you have the right to play in public.

Music (loops): `music-base`, `music-hold`, `music-free`, `music-grand`. For one place only, add its id: `music-base-yeti`. Set how loud your
files are with "Your own music file" on `/tune.html`, and the jungle's beside the others with "Opening music in the jungle".
(ids: jungle, palace, yeti, everest, junchi, fortress)

Every place has its own wind and wildlife Nothing with a melody plays as wildlife, so it never clashes with the background music. The bonus song keeps playing through the bonus total until the map unfolds. All of it is listed in `public/js/places.js`. Loudness is under **Sound** on the tuning page.

Background loops: `ambience-jungle`, `ambience-palace` and so on replace everything heard behind the music there.
Single calls: `elephant monkey scarab cobra hen tiger camel drip ice moan crunch longhorn eagle flag horse bamboo wardrums clapper march shout`

Effects: `tap spin stop pearl gate tease win count countEnd big gong roar fire rumble rock boulder bounce collapse power whoosh collect reset bell brick thunder paper trail stamp step growl laugh studfall loot lock wake whip smash snap clap breakup award`

## The lettering

Big words copy the "Thrills! Chills! Action!" lettering of a 2002-03 LEGO Magazine ad (font: Protest Strike, free under the SIL Open Font License,
`public/art/fonts/ad.ttf`). The line under the reels copies the slanted headlines on the magazine's cover.
