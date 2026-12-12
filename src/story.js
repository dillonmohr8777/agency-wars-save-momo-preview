// Each line is a playable beat. The number selects a course size, round count or wave count.
export const districts = [
  [
    'Brickside',
    1,
    1,
    7,
    7,
    'Hype Collective',
    '#ff6544',
    'Dough & Co|Rafi’s Garage|The El|Nadia’s Market|Iron Liberty|Momentum',
  ],
  [
    'Old Kettle',
    8,
    1,
    14,
    6,
    'Search Party',
    '#41c9b8',
    'The Brass Key|Liberty Square|Ducks!|Backlink Bistro|Kettle Press|Radio 88.8',
  ],
  [
    'Southside',
    1,
    8,
    7,
    14,
    'Invoice Kings',
    '#ffbb36',
    'Ninth St|Kings Yard|The Ballpark|Angelo’s|Fresh Ice|Southside Auto',
  ],
  [
    'The Quarterly',
    8,
    7,
    14,
    11,
    'Crownline',
    '#bca4ff',
    'Blazer Barn|Crowne Plaza|The Gallery|Next Slide|Q4|Crownline',
  ],
  ['Dockyard', 8, 12, 14, 15, 'Crownline', '#6dcaff', 'Pier 4|Dry Dock|Cargo|Cold Storage|Port Office|Gate 12'],
]
export const acts = ['Brickside mornings', 'Out of office', 'The Quarterly', 'Save Momo']
export const founders = ['Dillon', 'Mac', 'Sean', 'Momo']
export const talents = ['Faster specials', 'Quicker on his feet', 'Hits harder', 'Pulse and roll']
export const bosses = [
  'Brayden Hype',
  'Page-One Paxton',
  'Big Ledger Lou',
  'Deckard Slade',
  'Preston Crowne III',
]
export const story = []
function job(name, contact, brief, wrap, ...beats) {
  const id = story.length + 1
  const act = id <= 12 ? 0 : id <= 26 ? 1 : id <= 36 ? 2 : 3
  const district =
    id < 14
      ? 0
      : id < 20
        ? 1
        : id <= 25
          ? 2
          : id === 26 || (id >= 37 && id <= 39) || id === 44
            ? 0
            : id >= 40 || id === 34
              ? 4
              : 3
  const steps = beats.map((s) => ({
    kind: s[0],
    amount: parseInt(s.slice(1)),
    title: s.slice(s.indexOf(' ') + 1),
  }))
  story.push({ id, name, contact, brief, wrap, steps, district, act })
}
job(
  'Clock in',
  'Beth',
  'Momo went for two coffees. The Hype crew came back with his cup and a bucket of paint. Go get our little guy.',
  'Momo brings home both coffees. One is full of paint.',
  'C1 Find Momo at the overlook',
  'B2 Get Hype off our wall',
  'G5 Take the red car around the block',
  'F5 Pick up the dropped flyers',
  'K3 Win back the bakery corner',
  'E9 Shake the company cars',
)
job(
  'Rafi’s garage',
  'Rafi',
  'Somebody wrapped my van in a six-foot picture of their face. Bring it back before it gets a following.',
  'Peel off one influencer. Find another underneath. Rafi hands over his spare keys.',
  'T12 Follow the wrap crew',
  'B3 Clear the impound lot',
  'P2 Open the service doors',
  'L12 Bring the van home intact',
  'H3 Protect the fresh paint',
  'R14 Test the new engine',
)
job(
  'Momo’s first day',
  'Beth',
  'Hype looped their jingle through every speaker on the block. Momo just volunteered for the vents.',
  'The jingle stops. Three dozen speakers make a very small, very satisfied beep.',
  'M5 Cross the ductwork',
  'P2 Wake the first switchboard',
  'U6 Free the service bots',
  'M7 Slip past the studio patrol',
  'P3 Cut the loop',
  'J2 Send the all-clear',
)
job(
  'Sidewalk showdown',
  'Nadia',
  'There’s a pop-up shop selling photos of my market in front of my actual market. Clear the line.',
  'First customer through the door buys a postcard of the line.',
  'F8 Collect the real price tags',
  'J3 Win over the queue',
  'B4 Clear the pop-up',
  'L12 Return the fruit crates',
  'K4 Reopen the market',
)
job(
  'Cold call',
  'Jason',
  'That courier is carrying a phone with every shop owner on speed dial. Follow the ringtone.',
  'Forty missed calls. All from one dentist.',
  'T14 Stay on the scooter’s tail',
  'F10 Follow the alley trail',
  'B3 Break up the handoff',
  'M7 Get Momo through the phone bank',
  'P3 Redirect the calls',
  'E14 Lose the dialers',
)
job(
  'Block by block',
  'Nadia',
  'Frankford Row has had enough. Get the shutters up before Hype turns it into one big photo booth.',
  'Our first volunteer asks about dental. Momo opens his mouth. He does not have one.',
  'G12 Reach Frankford Row',
  'K4 Claim the print shop',
  'L11 Deliver paint to the block captains',
  'K4 Open the corner deli',
  'J3 Recruit the night shift',
  'H5 Defend the new mural',
)
job(
  'The merch drop',
  'Melissa',
  'The line wraps around the school. Someone printed SOLD OUT on five thousand shirts.',
  'The shirts sell out. Legally, that makes them accurate.',
  'L12 Bring water to the crowd',
  'B4 Separate the front row',
  'F10 Retrieve the lost wristbands',
  'J4 Take over the sound system',
  'H4 Hold the exit',
  'T14 Follow the last merch truck',
  'K4 Shut the loading bay',
)
job(
  'Gym rats',
  'Sean',
  'Coach Deadline has a rule. If you can say “circle back” mid-round, you’re going too easy.',
  'Coach puts a tiny sweatband on Momo’s antenna.',
  'F9 Run the warm-up',
  'B3 Spar with the morning crew',
  'J3 Match Coach’s footwork',
  'H4 Protect the belt',
  'B5 Go five with the closers',
)
job(
  'Founders’ night out',
  'Tess & Theo',
  'First one under the El gets the garage key. Second one has to tell Rafi we took the garage key.',
  'Rafi wins on foot. He has a second key.',
  'G10 Scout the lights',
  'R16 Qualify under the tracks',
  'D14 Slide through the switchbacks',
  'T15 Chase Theo’s ghost car',
  'R19 Win the midnight cup',
  'E16 Get home before Rafi',
)
job(
  'Hype house',
  'Momo',
  'Three rings of studio lights. One guy in a silk robe. A blinking blue dot on the back door.',
  'Brayden asks for a rematch in portrait mode. His sponsor calls before he can stand up.',
  'T15 Locate the secret studio',
  'B4 Get past the guest list',
  'M7 Find the lighting booth',
  'P3 Kill the ring lights',
  'K4 Take the soundstage',
  'H4 Hold off the fan club',
  'Y1 Bring down Brayden',
)
job(
  'The offer',
  'Preston Crowne III',
  'A car pulls up. “I’ll buy every sign on this street. I only need one little blue signature.” Momo wants a second opinion.',
  'Momo taps NO on the glass. Crowne smiles for three seconds too long.',
  'L10 Take the offer door to door',
  'F9 Collect the owners’ replies',
  'J4 Give the neighborhood a voice',
  'U6 Carry the vote to the roof',
  'P3 Light up the answer',
)
job(
  'Block party',
  'Nadia',
  'The whole neighborhood is out dancing. Those black sedans aren’t here for the music. Keep Momo close.',
  'The van is empty. His antenna cap rolls under a seat. HQ now reads ACQUIRED.',
  'L13 Get the speakers in place',
  'J4 Start the block party',
  'H5 Guard the stage',
  'B4 Keep the lane open',
  'T16 Chase the gray van',
  'E17 Evade Crownline Response',
  'R19 Beat the bridge closure',
  'F8 Search the abandoned van',
)
job(
  'Squatters’ rights',
  'Rafi',
  'They padlocked HQ. My garage has two cots, a couch and a microwave that thinks it’s a radio. Move in.',
  'The microwave picks up a familiar three-note pattern. Somebody’s broadcasting.',
  'G12 Find the spare garage',
  'B4 Remove the repo team',
  'L14 Move the workshop',
  'K4 Take the forecourt',
  'P3 Tune the receiver',
  'H4 Keep the antenna up',
)
job(
  'Lights out',
  'Momo',
  'Dark office. Locked door. A strip of light under the wall. Somewhere outside, a radio is looking for you.',
  'A floor polisher catches Momo and carries him back. He keeps the map.',
  'M7 Escape the charging dock',
  'P3 Open the low vents',
  'M8 Get past housekeeping',
  'U7 Wake the cleaning crew',
  'P3 Turn on the rooftop sign',
  'M8 Find a view of the river',
)
job(
  'Liberty Duck',
  'Iris',
  'Search Party bought every tour guide in Old Kettle. Mine is still taking passengers. You’re driving.',
  'The tourists give the chase five stars. They take one back for legroom.',
  'L14 Collect the stranded tourists',
  'R17 Make the Liberty loop',
  'T14 Tail the fake guide',
  'B4 Take back the dock',
  'D16 Skid past the barricade',
  'E19 Lose the parade',
)
job(
  'Keyword stuffing',
  'Iris',
  'Every restaurant sign now points to Backlink Bistro. Even the one inside the bathroom. Get the real menus back.',
  'The special is soup. Singular. Somebody finally fixed the menu.',
  'F11 Track the counterfeit menus',
  'B4 Clear the bistro steps',
  'P3 Restore the street directory',
  'H4 Hold the kitchen door',
  'L15 Return the menus',
  'K5 Claim the square',
)
job(
  'Pitch battle',
  'Melissa',
  'A candle maker is about to sell her shop for six months of exposure. Get the whole block behind her.',
  'She names a candle Unpaid Invoice. It smells like burnt coffee.',
  'G12 Find the pop-up stage',
  'J4 Land the opening line',
  'F9 Bring samples to the crowd',
  'P3 Fix the marquee',
  'J5 Close the deal',
  'K4 Light the square',
)
job(
  'Signal boost',
  'Momo',
  'A rooftop receiver hums at 88.8. If you can reach it, Iris might finally hear you.',
  'Three beeps come through the static. Iris plays them twice. The city learns the tune.',
  'M8 Find the lift controls',
  'P3 Power the lift',
  'U8 Recruit the roof bots',
  'M9 Cross the transmitter deck',
  'P4 Patch into the tower',
  'J4 Tap out the distress call',
)
job(
  'Ranked number one',
  'Iris',
  'Paxton’s ads are drowning out the signal. Pull the plug on his billboards and bring our station back.',
  'Paxton slips to page two. Nobody goes looking for him.',
  'R16 Beat the billboard crews',
  'K4 Claim the east corner',
  'B4 Storm the glass lobby',
  'P4 Cut the sponsored feed',
  'H5 Protect the live line',
  'Y2 Unseat Paxton',
  'E16 Get Iris out',
)
job(
  'Southside collections',
  'Nadia',
  'The Kings have my cousin’s food truck on a hook. Catch it before the soft serve turns into a river.',
  'We saved the truck. For the next hour, every order comes with seventeen scoops.',
  'T16 Follow the tow truck',
  'B4 Open the tow yard',
  'F11 Pick up the missing keys',
  'L15 Get the truck back cold',
  'H5 Hold the lunch line',
  'D16 Drift off the tail',
)
job(
  'Net 30',
  'Jesse',
  'Thirty lunches, four construction crews, one truck. The guys in gray are trying to eat for free.',
  'One crew tips us with a forklift key. Keep that.',
  'L17 Run the lunch route',
  'H4 Protect the tip jar',
  'R18 Beat the second shift',
  'B4 Clear the alley',
  'L14 Finish the deliveries',
  'K5 Win the market stand',
)
job(
  'Inventory',
  'Momo',
  'They’ve put your face on a box. They’re packing more faces every second. Find out where they go.',
  'The next thousand plushies all wink. Beneath them is a shipping label for Crownline Tower.',
  'U7 Wake the packers',
  'M8 Slip through the sorting room',
  'P4 Reverse the belt',
  'M9 Find the shipping cage',
  'U8 Send the rejects home',
  'P3 Print a duplicate label',
)
job(
  'The late fee',
  'Rafi',
  'A stadium full of people owes a late fee for a game that hasn’t kicked off. Bring the signs. Bring everybody.',
  'The scoreboard reads LOCAL 1, COMPOUND INTEREST 0.',
  'G13 Meet the tailgate crew',
  'J4 Rally the fans',
  'B5 Break the turnstile line',
  'K4 Take the south lot',
  'L13 Bring the banners',
  'H6 Hold the stadium gates',
)
job(
  'King of collections',
  'Nadia',
  'Big Ledger Lou keeps the block’s leases in his scrapyard. That forklift key is about to earn its keep.',
  'Lou tears up his own contract. He charges himself for the paper.',
  'D15 Slip into the salvage yard',
  'B4 Clear the weigh station',
  'P3 Start the freight lift',
  'T15 Catch the shredder truck',
  'H5 Guard the originals',
  'K4 Take the weighbridge',
  'Y3 Settle up with Lou',
)
job(
  'Chip off the block',
  'Dispatch',
  'The van driver knew Momo’s route. Only one freelancer asked for a map of the block party. Chip is running.',
  'Chip trades the tower address for a ride home. Nobody offers him the front seat.',
  'F10 Collect Chip’s trail',
  'T16 Stay with his cab',
  'B4 Shake his entourage',
  'F12 Search Ninth Street',
  'P4 Open the courier locker',
  'R17 Get the map to Iris',
)
job(
  'Radio Free Brickside',
  'Iris',
  'We have a frequency, a roof and the whole city listening. Give that little guy a reason to keep beeping.',
  'One request comes in from a blocked number. “Play it again.”',
  'L14 Deliver the transmitter parts',
  'P4 Tune 88.8',
  'H5 Keep the station on air',
  'J5 Broadcast the three notes',
  'K4 Retake the roof access',
  'E17 Lead the vans away',
)
job(
  'Blazer Barn',
  'Melissa',
  'Every gray lanyard gets through the turnstiles downtown. We’ll need three and a blazer that fits Sean.',
  'The blazers all have tiny pockets for smaller blazers.',
  'G13 Find the outlet',
  'F10 Collect the guest passes',
  'J4 Talk past reception',
  'M8 Scout the badge line',
  'P4 Wake the turnstiles',
  'K4 Open the plaza',
)
job(
  'Elevator pitch',
  'Momo',
  'A hundred floors of identical carpets. Behind the top door, something is repeating your voice half a beat late.',
  'Project Crowne Jewel. A thousand copies of Momo. Every one is programmed to say yes.',
  'M8 Escape the lift',
  'P4 Restore the service floor',
  'U8 Gather the lost prototypes',
  'M10 Cross the mirror room',
  'P4 Read the project reel',
  'J4 Teach one copy to say no',
)
job(
  'Synergy summit',
  'Iris',
  'The summit is rolling out the copies tomorrow. Find the launch stage. Try to look inspired.',
  'The breakout room lives up to its name. We keep the complimentary pens.',
  'L13 Get the crew inside',
  'J5 Blend into the keynote',
  'M9 Scout the green room',
  'P4 Jam the demo',
  'B5 Clear the breakout session',
  'H5 Guard the prototype',
  'E16 Beat the valet',
)
job(
  'Q4 heat',
  'Dispatch',
  'Buy the tower crew some space. Take the loudest car Rafi has and make sure every gray sedan sees it.',
  'Quarterly report for Crownline Response. Fuel costs up. Arrests flat.',
  'D16 Make an entrance',
  'R17 Pull the patrol east',
  'H5 Keep them at the fountain',
  'T15 Catch the lead sedan',
  'E22 Disappear under the El',
)
job(
  'The gala',
  'Melissa',
  'The seating chart puts us next to a ficus. The shipment schedule is on the podium. Everyone has a part.',
  'Mac tips the valet. Sean leaves with the ficus. Dillon has a container number.',
  'R17 Get Mac to the carpet',
  'J5 Cover for Dillon',
  'F10 Hunt down the place cards',
  'B5 Take the kitchen with Sean',
  'P4 Light the podium',
  'K5 Hold the museum steps',
  'L14 Escort the guests out',
  'E18 Make the getaway',
)
job(
  'Overtime',
  'Rafi',
  'A gray coupe took the other half of the shipping list. They think the garage is a shortcut. Prove them wrong.',
  'The list says Cold Storage. Rafi packs Momo’s smallest scarf.',
  'T17 Follow the coupe',
  'D17 Cut the corners',
  'B5 Clear the pay station',
  'F10 Retrieve the tickets',
  'R19 Win the rooftop run',
  'H5 Hold the exit',
)
job(
  'Hostile takeover',
  'Nadia',
  'Crownline is closing three blocks at once. Let them hear the shutters go back up, one street at a time.',
  'Every window now has two paper eyes and a blue circle.',
  'K5 Liberate the plaza',
  'L15 Bring the printers online',
  'K5 Reopen the arts district',
  'B4 Break the cordon',
  'J5 Call the night crew',
  'K5 Win the last block',
)
job(
  'Cold storage',
  'Momo',
  'The truck just stopped. There’s salt on the air and ice on the walls. Leave a trail they can see from downtown.',
  'From the tallest tower, a line of blue lamps points straight to Pier Four.',
  'P4 Pop the crate latch',
  'M9 Get out of the trailer',
  'U8 Wake the loading bots',
  'M10 Reach the floodlights',
  'P4 Rewrite the pattern',
  'J4 Blink the pier number',
)
job(
  'The deck',
  'Dispatch',
  'Deckard Slade has the only pier pass. He also has a ninety-slide presentation. Cut him short.',
  'Slade asks if we have any questions. We have the pass.',
  'G14 Reach the investor entrance',
  'J5 Interrupt the pitch',
  'B5 Clear the aisle',
  'P4 Switch the projector',
  'H5 Defend the front row',
  'Y4 End the presentation',
  'E17 Escape with the badge',
)
job(
  'Billboard',
  'Iris',
  'Everyone can see that screen. Put Momo up there so everyone knows who we’re going to get.',
  'Every screen in Philadelphia turns blue. One by one, the shop lights follow.',
  'R16 Beat the maintenance van',
  'F12 Find the rooftop keys',
  'H5 Guard the painters',
  'P4 Load Momo’s portrait',
  'J5 Light the skyline',
  'K5 Secure the broadcast',
)
job(
  'Customer testimonials',
  'Dispatch',
  'Some people owe us a favor. The rest just want him back. Round them up.',
  'Rafi brings tools. Nadia brings sandwiches. Iris brings a transmitter the size of a bus.',
  'L15 Pick up the garage crew',
  'B4 Free the market van',
  'T15 Find the bike couriers',
  'L15 Collect the radio crew',
  'J4 Get the crowd moving',
  'R18 Lead the convoy home',
)
job(
  'Homecoming',
  'Nadia',
  'Our block used to smell like fresh bread. Now it smells like printer toner. Open every door on the row.',
  'The first loaf out of the oven is shaped like a very round little head.',
  'K5 Retake the corner store',
  'H4 Protect the neighbors',
  'K5 Free the bakery',
  'L14 Restore the deliveries',
  'B5 Clear the shutters',
  'K5 Take back Frankford Row',
)
job(
  'Back to the office',
  'Beth',
  'HQ has a giant ACQUIRED banner on it. I saved the scissors.',
  'The banner comes down. On the back Momo drew a map of every shop that gave him a snack.',
  'F10 Find the old staff keys',
  'B5 Clear reception',
  'P4 Restore the elevators',
  'H5 Guard the switchboard',
  'K5 Retake HQ',
  'J5 Call everyone home',
)
job(
  'Dockyard recon',
  'Tess & Theo',
  'Water on three sides. One narrow road in. Mark the turns and leave Iris a place to plug in.',
  'A tiny light answers from the tallest crane.',
  'G14 Scout the outer piers',
  'T16 Track the security convoy',
  'D17 Run the dock bends',
  'M9 Map the loading lanes',
  'P4 Light the relay',
  'E18 Slip back out',
)
job(
  'Uprising',
  'Momo',
  'One copy taps three times. You tap back. You don’t need to get out alone.',
  'A bright blue line of tiny robots waddles after Momo. Every one of them says no.',
  'U8 Free the first batch',
  'P4 Open the nursery',
  'M10 Lead the way to the cranes',
  'U10 Wake the cold room',
  'J5 Pass the signal down the line',
  'P4 Unlock the freight gates',
)
job(
  'All hands',
  'Everyone',
  'Mac on the road. Sean on the ground. Dillon on the switches. Momo on the inside. Meet at the crane.',
  'Four shadows meet in the light. Crowne steps out with one last offer.',
  'R18 Break through the first gate',
  'K5 Take the second gate',
  'P4 Cut the third lock',
  'M9 Find the crane lift',
  'H6 Protect the little ones',
  'L16 Bring everyone across',
  'B5 Clear the pier',
  'U9 Get Momo to the top',
)
job(
  'Crowne Jewel',
  'Preston Crowne III',
  '“Pick a price.” The whole waterfront goes quiet. Momo looks at the crew and raises one tiny hand.',
  'Momo pushes the price tag away. Every copy does the same. For once, Crowne has nothing to say.',
  'T17 Follow Crowne to the crane',
  'B5 Clear the steel deck',
  'Y5 Break the boardroom line',
  'P4 Lower the container',
  'H5 Hold the crane platform',
  'Y5 Take the high ground',
  'U9 Turn the last Crownies blue',
  'Y5 Win the final round',
  'J5 Give Momo the last word',
)
job(
  'Small Business Saturday',
  'Nadia',
  'No invoices. No chase. Just one parade, two coffees and a seat at the head of the table.',
  'Momo takes a sip. It’s paint again. This time, everyone laughs.',
  'L10 Bring the tables down the row',
  'F8 Collect the party flags',
  'J3 Play Momo’s song',
  'C1 Meet the crew at the corner',
)

export const gigs = []
const types = [
  ['Night cup', 'Tess', 'R18', 'D14', 'Leave the quickest lap on the board.'],
  ['Van service', 'Rafi', 'L15', 'T14', 'Bring the equipment home and find the missing van.'],
  ['Office hours', 'Sean', 'B5', 'Y1', 'Clear the undercard and beat the headliner.'],
  ['Street team', 'Melissa', 'J4', 'F10', 'Win the mic and carry the flyers.'],
  ['Blue shift', 'Momo', 'M8', 'U8', 'No bot gets left in the dark.'],
  ['Live wire', 'Iris', 'P3', 'H4', 'Get the station back and keep it broadcasting.'],
  ['Getaway', 'Theo', 'T16', 'E18', 'Stay with the courier. Lose the motorcade.'],
  ['Block watch', 'Nadia', 'K5', 'K4', 'Reopen two neighborhood stores.'],
]
for (const [d, zone] of districts.entries())
  for (const [i, [label, contact, a, b, brief]] of types.entries()) {
    gigs.push({
      id: 100 + gigs.length,
      name: label + ' / ' + zone[0],
      contact,
      brief,
      wrap: zone[0] + ' is on your side. Best times stay on the job board.',
      district: d,
      act: Math.min(d, 3),
      steps: [
        { kind: a[0], amount: +a.slice(1), title: label },
        { kind: b[0], amount: b[0] === 'Y' ? d + 1 : +b.slice(1), title: zone[0] + ' finale' },
      ],
    })
  }
export const modes = {
  C: ['Meet up', 'Walk toward Momo and the golden circle.'],
  B: ['Street fight', 'Clear each wave. Guard when the red ring closes.'],
  K: ['Turf war', 'Hold the gold zone and clear the rival crew.'],
  H: ['Hold the line', 'Keep the crew away from the blue beacon.'],
  Y: ['Showdown', 'Read the red windup. Dodge, then counter.'],
  F: ['Foot race', 'Sprint between flags. Jump the striped hurdles.'],
  G: ['Drive', 'Follow the gold gates. Brake before each turn.'],
  D: ['Drift run', 'Slide through turns to bank extra time.'],
  E: ['Getaway', 'Outrun the gray cars. Watch your bodywork.'],
  T: ['Tail', 'Keep up with the courier and tag every gate.'],
  R: ['Street race', 'Beat the gold car through every gate. Boost on the straights.'],
  L: ['Delivery', 'Slow down inside each drop. Hard impacts cost cargo.'],
  M: ['Night shift', 'Reach the relays. Pulse to stun patrols and reveal the route.'],
  U: ['Uprising', 'Pulse nearby robots to turn them blue and reveal a path.'],
  P: ['Switchboard', 'Rotate tiles to bring power from the top left to every tile.'],
  J: ['On air', 'Hit each symbol as it crosses the gold line.'],
}
export const perks = [
  ['Heart', 'Extra health and stronger recovery', 250],
  ['Torque', 'Faster acceleration and boost', 300],
  ['Grit', 'Heavier hits and quicker Hype', 350],
  ['Coil', 'Faster pulse and longer stuns', 200],
  ['Grip', 'Reduce crash damage and guard the cargo', 300],
  ['Tempo', 'Wider timing window on air', 250],
]
