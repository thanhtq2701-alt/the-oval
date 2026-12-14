// Content for Fleet Council (team multiplayer mode).
// Every option is built so its weighted value (see optionValue in app/world-core.js)
// lands close to the other options on the same card: no option is a free win.
(function (root) {
  function o(text, effects, outcome) {
    return { text, effects, outcome };
  }

  const WORLD_TEMPLATES = [
    { id: 'aurora', name: 'Aurora Prime', hue: 188 },
    { id: 'nova', name: 'Nova Kepler', hue: 32 },
    { id: 'vega', name: 'Vega Drift', hue: 280 },
    { id: 'orion', name: 'Orion Forge', hue: 136 }
  ];

  // Stats are 0-100 and every world starts at 50 in each.
  const STATS = {
    morale: { label: 'Morale', short: 'MOR' },
    economy: { label: 'Economy', short: 'ECO' },
    energy: { label: 'Energy', short: 'NRG' },
    security: { label: 'Security', short: 'SEC' }
  };

  const RESOURCES = {
    gold: { label: 'Gold' },
    ore: { label: 'Ore' },
    ships: { label: 'Ships' }
  };

  // Rise-of-Kingdoms style base: the Command Core level caps every other building.
  const BUILDINGS = {
    core: {
      name: 'Command Core', maxLevel: 3, cost: { gold: 25, ore: 25 },
      describe: level => `Other buildings can reach level ${level}.`
    },
    mine: {
      name: 'Gold Mine', maxLevel: 3, cost: { gold: 15, ore: 15 }, produces: 'gold', rate: 10,
      describe: level => `Produces ${10 * level} gold per turn into storage.`
    },
    refinery: {
      name: 'Ore Refinery', maxLevel: 3, cost: { gold: 15, ore: 10 }, produces: 'ore', rate: 10,
      describe: level => `Produces ${10 * level} ore per turn into storage.`
    },
    reactor: {
      name: 'Reactor', maxLevel: 3, cost: { gold: 15, ore: 15 },
      describe: level => `+${3 * level} Energy per turn.`
    },
    shipyard: {
      name: 'Shipyard', maxLevel: 3, cost: { gold: 15, ore: 15 },
      describe: level => level ? `Build ships. Fleet cap ${3 + 3 * level}.` : 'Needed to build ships. Fleet cap 3.'
    },
    shield: {
      name: 'Shield Array', maxLevel: 3, cost: { gold: 15, ore: 20 },
      describe: level => `+${20 * level}% defence in battle.`
    },
    habitat: {
      name: 'Habitat Ring', maxLevel: 3, cost: { gold: 20, ore: 15 },
      describe: level => `+${2 * level} Morale per turn.`
    }
  };

  const SHIP_COST = { gold: 8, ore: 8 };

  // Personal cards found while harvesting. Each player may play one per turn.
  const SPECIAL_CARDS = {
    overclock: { name: 'Overclock', target: 'none', text: 'Your world produces +50% this turn.' },
    shield_matrix: { name: 'Shield Matrix', target: 'none', text: 'Your world defends at double strength this turn.' },
    sabotage: { name: 'Sabotage', target: 'world', text: 'A rival world loses half its uncollected storage and 4 Energy.' },
    convoy: { name: 'Trade Convoy', target: 'none', text: 'Your world gains 15 gold and 10 ore now.' },
    veto: { name: 'Veto', target: 'option', text: 'Strike one option from your world\'s current poll.' },
    rally: { name: 'Rally', target: 'none', text: 'Your world gains 6 Morale now.' },
    recruit: { name: 'Recruit Crew', target: 'none', text: 'Your world gains 1 ship now (fleet cap applies).' }
  };

  // Crew stations: every world has all four, one per pilot, with one action per turn. A station nobody
  // used when the vote ends runs on autopilot, so every crew size gets the same help.
  const STATIONS = {
    engineer: { name: 'Engineer', boost: 0.5, text: 'Put one building on overtime: it produces 50% more this turn.' },
    quartermaster: { name: 'Quartermaster', amount: 10, text: 'Trade 10 gold for 10 ore, or the other way round.' },
    navigator: { name: 'Navigator', bonus: 0.1, text: 'Set the course of the fleet: 10% more attack or 10% more defence this turn.' },
    envoy: { name: 'Envoy', gain: 2, text: 'Speak to your people: raise one stat by 2.' }
  };

  // Titles a pilot can wear, unlocked by reaching the solo story's endings (same ids and names as
  // ENDINGS in data/content.js, which this page does not load). Decoration only.
  const TITLES = {
    impeached: 'The Impeached',
    resigned: 'The Resignation',
    warmonger: 'The Warmonger',
    peacemaker: 'The Peacemaker',
    pacifist: 'The Pacifist',
    lazarus: 'The Lazarus Protocol',
    tyrant: 'The Tyrant',
    martyr: 'The Martyr',
    populist: 'The Populist',
    bankrupt: 'The Bankrupt',
    statesman: 'The Statesman',
    technocrat: 'The Technocrat',
    survivor: 'The Survivor',
    neutral: 'The Neutral'
  };

  const SIGNALS = [
    'Requesting a trade 🤝',
    'Truce? 🕊️',
    'Nice move 👏',
    'You will regret that ⚔️',
    'Need help here 🆘',
    'GG 🚀'
  ];

  const SITUATIONS = [
    {
      id: 'derelict_freighter', art: 'ship', title: 'Derelict Freighter',
      body: 'A freighter drifts across your orbit. The hull is intact. The crew is silent.',
      options: [
        o('Strip it for parts.', { gold: 16, ore: 12, morale: -4 }, 'The scrap market loves you. The families of the missing crew do not.'),
        o('Tow it in and repair it.', { ships: 1, ore: -6, energy: -1 }, 'Your engineers bring an old hull back to life.'),
        o('Search for survivors first.', { morale: 6, gold: -10, energy: -1 }, 'Three survivors are found. The rescue becomes a story every child knows.')
      ]
    },
    {
      id: 'solar_flare', art: 'storm', title: 'Solar Flare Warning',
      body: 'Your star is about to throw a flare large enough to fry unshielded circuits.',
      options: [
        o('Raise every shield.', { security: 6, energy: -5, economy: 2 }, 'The flare passes. The grid is drained but nothing burns.'),
        o('Catch the flare in open collectors.', { energy: 9, security: -4, morale: -2 }, 'Batteries fill to the brim. Two sensor towers do not survive.'),
        o('Evacuate the outer rings.', { morale: 6, economy: -5, ore: 8 }, 'Everyone is safe, and evacuees clear old ore stockpiles on the way out.')
      ]
    },
    {
      id: 'miners_strike', art: 'crowd', title: 'Miners\' Strike',
      body: 'The deep-shaft miners lay down their drills and demand a share of the profits.',
      options: [
        o('Raise their wages.', { morale: 7, gold: -16 }, 'The drills spin again, and the miners sing your name.'),
        o('Automate the shafts.', { economy: 6, morale: -5, ore: 8 }, 'Machines never strike. People notice who was replaced.'),
        o('Order security to clear the picket.', { ore: 12, security: 2, economy: 3, morale: -5 }, 'Production resumes under armed watch.')
      ]
    },
    {
      id: 'pirate_toll', art: 'pirates', title: 'Pirate Toll Gate',
      body: 'Raiders have parked across your busiest trade lane and are charging a toll.',
      options: [
        o('Pay the toll.', { gold: -12, economy: 6 }, 'Trade flows. The pirates will remember who pays.'),
        o('Break the blockade.', { security: 6, ships: -1, morale: 2 }, 'One ship is lost, but the lane is yours again.'),
        o('Hire the pirates.', { ships: 1, gold: -6, morale: -1 }, 'Yesterday\'s raiders now fly your colours, for a price.')
      ]
    },
    {
      id: 'alien_signal', art: 'alien', title: 'Signal from the Dark',
      body: 'A repeating signal arrives from beyond the charted edge. It is not natural.',
      options: [
        o('Answer the signal.', { morale: 4, economy: 3, security: -4 }, 'Something answers back. Your people are thrilled and nervous.'),
        o('Jam the frequency.', { security: 5, morale: -2 }, 'Silence returns. Some citizens call it cowardice.'),
        o('Decode it quietly.', { energy: 5, gold: -8 }, 'The signal hides an efficient power design. Your labs adopt it.')
      ]
    },
    {
      id: 'reactor_overload', art: 'reactor', title: 'Reactor Overload',
      body: 'Demand has outgrown the core. Coolant alarms are ringing in the habitat decks.',
      options: [
        o('Cut power to homes.', { energy: 6, morale: -5, economy: 2 }, 'The factories hum. The homes go cold.'),
        o('Pay for an emergency repair.', { energy: 6, gold: -6, ore: -6 }, 'A costly fix, but the reactor is stable.'),
        o('Run it hot.', { energy: 10, security: -7 }, 'Output soars. So does the risk of a breach.'),
        o('Import power from a neighbour.', { energy: 4, morale: 2, gold: -12 }, 'The lights stay on, paid for in foreign credit.')
      ]
    },
    {
      id: 'trade_caravan', art: 'trade', title: 'Trade Caravan',
      body: 'A caravan of merchant haulers requests docking rights for the season.',
      options: [
        o('Buy their luxury goods.', { morale: 6, gold: -12 }, 'Exotic food and music fill the markets.'),
        o('Sell them surplus ore.', { gold: 16, ore: -12, economy: 2 }, 'Your ore heads off-world at a good price.'),
        o('Tax their passage heavily.', { gold: 16, economy: -2, security: 1 }, 'The treasury grows. Other caravans take note.')
      ]
    },
    {
      id: 'asteroid_rush', art: 'asteroid', title: 'Asteroid Rush',
      body: 'A metal-rich asteroid has drifted into reach. Everyone wants a piece.',
      options: [
        o('Claim it with drones.', { ore: 20, energy: -2 }, 'Drones swarm the rock and haul it home.'),
        o('Open it to settlers.', { morale: 4, economy: 3, security: -4 }, 'A wild frontier town springs up overnight.'),
        o('Fortify the claim.', { security: 4, ore: 8, gold: -12 }, 'Turrets guard the claim while miners dig.')
      ]
    },
    {
      id: 'refugee_fleet', art: 'ship', title: 'Refugee Fleet',
      body: 'Forty battered ships arrive, fleeing a war two systems away.',
      options: [
        o('Welcome them in.', { morale: 5, gold: -12, economy: 1 }, 'New hands, new stories, new mouths to feed.'),
        o('Recruit their pilots.', { ships: 1, morale: -2 }, 'Veteran pilots join your fleet. Their families wait outside.'),
        o('Turn them away.', { security: 4, gold: 4, morale: -2 }, 'Your borders stay closed. Your conscience is quieter.')
      ]
    },
    {
      id: 'spy_in_core', art: 'spy', title: 'Spy in the Core',
      body: 'Counter-intelligence has caught an agent copying fleet schedules.',
      options: [
        o('Hold a public trial.', { security: 5, morale: 2, economy: -4 }, 'Justice is seen to be done. Investors get nervous.'),
        o('Turn the spy into a double agent.', { security: 2, gold: 12, morale: -2 }, 'False schedules now flow back to their masters, for a fee.'),
        o('Quietly exile them.', { morale: 3, economy: 2, security: -2 }, 'No headlines, no drama, no lesson learned.')
      ]
    },
    {
      id: 'ion_storm', art: 'storm', title: 'Ion Storm Season',
      body: 'The ion storms have arrived early. Navigation is a gamble.',
      options: [
        o('Ground the fleet.', { security: -3, energy: 4, economy: 2 }, 'Engines rest and power is saved. Patrols stop.'),
        o('Fly through it for the profit.', { gold: 20, ships: -1, economy: 3 }, 'One ship never returns. The rest return rich.'),
        o('Build storm shelters.', { morale: 5, ore: -8 }, 'Families sleep safely through the howling.')
      ]
    },
    {
      id: 'academy_funding', art: 'academy', title: 'Academy Funding',
      body: 'The Star Academy can only expand one faculty this year.',
      options: [
        o('Fund the engineers.', { economy: 6, gold: -12 }, 'Smarter factories follow within months.'),
        o('Fund the pilots.', { security: 5, ore: -8 }, 'A new class of sharp pilots graduates.'),
        o('Fund the artists.', { morale: 6, gold: -12 }, 'Murals bloom along the corridors.')
      ]
    },
    {
      id: 'rival_ambassador', art: 'diplomat', title: 'The Ambassador',
      body: 'A rival ambassador arrives with a smile, a gift, and a proposal.',
      options: [
        o('Sign a trade pact.', { economy: 5, security: -2 }, 'Markets open both ways.'),
        o('Demand tribute.', { gold: 12, security: 2, morale: -2 }, 'They pay. They will not forget.'),
        o('Host a grand festival.', { morale: 5, gold: -8 }, 'Diplomacy through music and food.'),
        o('Offer a defence pact.', { security: 4, energy: -1 }, 'Two fleets now watch each other\'s backs.')
      ]
    },
    {
      id: 'black_market', art: 'market', title: 'The Black Market',
      body: 'A hidden market on Dock 7 sells everything from weapons to forbidden data.',
      options: [
        o('Shut it down.', { security: 5, economy: -2 }, 'Raids close the stalls. Some merchants leave for good.'),
        o('Tax it quietly.', { gold: 16, security: -1 }, 'The shadows now pay rent.'),
        o('Legalise it.', { economy: 5, morale: 1, security: -3 }, 'Business booms in the open. So do new risks.')
      ]
    },
    {
      id: 'ancient_wreck', art: 'artifact', title: 'Ancient Wreck',
      body: 'Divers find a hull older than any known civilisation, half-buried in ice.',
      options: [
        o('Study it.', { energy: 4, economy: 2, gold: -12 }, 'The wreck teaches your engineers a trick or two.'),
        o('Sell it to collectors.', { gold: 20, morale: -2 }, 'A fortune changes hands. Historians are furious.'),
        o('Enshrine it as a monument.', { morale: 5, economy: -2 }, 'Pilgrims come from every ring to see it.')
      ]
    },
    {
      id: 'deck_nine_plague', art: 'medical', title: 'Fever on Deck 9',
      body: 'A fast-moving fever is spreading through the lower decks.',
      options: [
        o('Quarantine the deck.', { security: 3, economy: -3, morale: 3 }, 'The fever is contained. Deck 9 goes quiet for a month.'),
        o('Rush a cure.', { morale: 5, gold: -8 }, 'The cure works. The bill is steep.'),
        o('Hide it and keep working.', { economy: 4, morale: -5, gold: 16 }, 'Output holds. Rumours spread faster than the fever.')
      ]
    },
    {
      id: 'shipwright_guild', art: 'shipyard', title: 'Shipwright Guild',
      body: 'The guild offers a deal on hulls, but only for this season.',
      options: [
        o('Commission a new cruiser.', { ships: 1, gold: -8 }, 'A fresh cruiser rolls off the slip.'),
        o('Upgrade old hulls.', { security: 4, ore: -8, morale: 1 }, 'The old fleet gets new armour.'),
        o('Sell your oldest hull.', { ships: -1, gold: 20, ore: 12 }, 'Scrap and coin fill the treasury.')
      ]
    },
    {
      id: 'ice_shortage', art: 'ice', title: 'Water Ice Shortage',
      body: 'Your ice reserves are falling. The water ration board needs a decision.',
      options: [
        o('Ration water and sell the rest.', { morale: -3, economy: 2, gold: 16 }, 'Taps run slow. Coffers fill.'),
        o('Mine the passing comet.', { ore: 12, energy: -4, morale: 4 }, 'A daring mission brings back ice and metal.'),
        o('Buy ice from traders.', { morale: 4, gold: -4 }, 'Problem solved, for now.')
      ]
    },
    {
      id: 'rebel_moon', art: 'rebels', title: 'Rebel Moon',
      body: 'Your mining moon declares that it no longer answers to the Council.',
      options: [
        o('Grant it autonomy.', { morale: 5, security: -2 }, 'The moon celebrates. Others wonder if they can ask too.'),
        o('Occupy the moon.', { security: 5, ore: 8, morale: -4 }, 'Order is restored by force. Ore flows again.'),
        o('Bribe the rebel leaders.', { security: 4, morale: 1, gold: -8 }, 'The leaders become very loyal, very fast.')
      ]
    },
    {
      id: 'grid_contract', art: 'reactor', title: 'Energy Contract',
      body: 'A neighbouring world wants to buy power from your grid.',
      options: [
        o('Sell them power.', { gold: 16, energy: -4, economy: 3 }, 'Power flows out, coin flows in.'),
        o('Store it for a hard winter.', { energy: 5, economy: -2 }, 'Your batteries are full. The deal goes elsewhere.'),
        o('Power your own factories.', { economy: 5, energy: -2 }, 'Your factories run a double shift.')
      ]
    },
    {
      id: 'fleet_exercise', art: 'fleet', title: 'Fleet Exercise',
      body: 'Admirals ask how to use the fleet during this quiet season.',
      options: [
        o('Run full war games.', { security: 6, energy: -3 }, 'Gunners are sharper. Fuel tanks are lighter.'),
        o('Escort trade convoys.', { gold: 12, security: 2, energy: -2 }, 'Merchants pay well for safe passage.'),
        o('Stand the crews down.', { morale: 4, energy: 2, security: -3 }, 'Crews go home to their families for a while.'),
        o('Patrol the trade lanes.', { gold: 8, security: 2, morale: -1 }, 'Long patrols, small bounties.')
      ]
    },
    {
      id: 'comet_festival', art: 'festival', title: 'Comet Festival',
      body: 'The once-a-generation comet is passing. People want to celebrate.',
      options: [
        o('Throw a grand celebration.', { morale: 7, gold: -12, energy: -1 }, 'Fireworks light up three rings.'),
        o('Hold a modest gathering.', { morale: 4, economy: -1 }, 'A quiet night under the comet.'),
        o('Keep everyone working.', { economy: 5, morale: -2 }, 'The comet passes over busy factories.')
      ]
    },
    {
      id: 'mercenary_offer', art: 'fleet', title: 'Mercenary Offer',
      body: 'A mercenary captain offers two gunships, paid up front.',
      options: [
        o('Hire both gunships.', { ships: 2, gold: -24, morale: -1 }, 'Two gunships join your fleet.'),
        o('Train local crews instead.', { security: 4, morale: 1, ore: -8 }, 'Slower, but your own people fly the guns.'),
        o('Decline politely.', { economy: 4, security: -1 }, 'The money stays home and works.')
      ]
    },
    {
      id: 'gravity_survey', art: 'planet', title: 'Gravity Well Survey',
      body: 'Surveyors have mapped a stable orbit around a dense, uncharted world.',
      options: [
        o('Build a mining rig there.', { ore: 20, gold: -8 }, 'The rig starts hauling dense metals.'),
        o('Build a navigation beacon.', { security: 3, economy: 2, energy: -2 }, 'Safer lanes for everyone.'),
        o('Leave a research probe.', { energy: 4, ore: -4 }, 'The probe sends back efficient orbit data.')
      ]
    },
    {
      id: 'dockworkers_festival', art: 'festival', title: "Dockworkers' Festival",
      body: 'The dock crews have kept the trade lanes moving through a long season. They want one day to celebrate.',
      options: [
        o('Sponsor the station fair.', { morale: 5, gold: -8 }, 'Music and food fill the docks. The treasury pays the bill.'),
        o('Give crews a paid holiday.', { morale: 5, economy: -2 }, 'The crews rest. Cargo waits one more day.'),
        o('Keep the docks running.', { economy: 5, morale: -2 }, 'Trade keeps flowing, but the crews feel overlooked.')
      ]
    },
    {
      id: 'beacon_auction', art: 'planet', title: 'Beacon Auction',
      body: 'A navigation beacon at a busy junction is up for sale. Several worlds have sent bidders.',
      options: [
        o('Buy the beacon rights.', { security: 5, gold: -8 }, 'Your patrols gain a clear view of the junction.'),
        o('Lease access to the beacon.', { gold: 16, security: -1 }, 'The lease brings in credits, though access is shared.'),
        o('Let a rival claim it.', { economy: 4, security: -1 }, 'Trade continues, but your patrols lose a useful vantage point.')
      ]
    },
    {
      id: 'hydroponics_show', art: 'medical', title: 'Hydroponics Show',
      body: 'Gardeners from every ring have brought their best crops to the annual hydroponics show.',
      options: [
        o('Fund the winning garden.', { morale: 5, energy: -2 }, 'The winning crew earns a place of honor. The grow lights draw more power.'),
        o('Share the seed stock.', { economy: 5, morale: -2 }, 'The seeds spread to new gardens, though the contest feels less special.'),
        o('Sell the harvest contract.', { gold: 16, economy: -1 }, "A trader pays well for next season's harvest.")
      ]
    },
    // ── Crises: every option costs about 3 points of value; the crew chooses the least bad. ──
    {
      id: 'meteor_shower', art: 'asteroid', crisis: true, title: 'Meteor Shower',
      body: 'A swarm of meteors is on course for your habitat rings. There is no good way out.',
      options: [
        o('Raise every shield.', { energy: -6, security: 2, morale: 1 }, 'The shields hold, but the grid is drained.'),
        o('Evacuate the outer rings.', { morale: -4, economy: -2, ore: 12 }, 'Everyone lives. The empty rings are stripped for ore.'),
        o('Ride it out and salvage the debris.', { security: -5, morale: -2, gold: 16 }, 'The damage is real, but the wreckage sells.')
      ]
    },
    {
      id: 'reactor_breach', art: 'reactor', crisis: true, title: 'Reactor Breach',
      body: 'A coolant line has ruptured. Radiation alarms are sounding on every deck.',
      options: [
        o('Seal the core and go dark.', { energy: -7, security: 3, morale: 1 }, 'The leak stops. So does half the grid.'),
        o('Send in the repair crews.', { morale: -4, gold: -8, energy: 3 }, 'The crews fix it, at a cost to their health and your treasury.'),
        o('Vent it into space.', { security: -4, economy: -2, energy: 3 }, 'The reactor survives. The neighbours noticed the plume.')
      ]
    },
    {
      id: 'market_crash', art: 'market', crisis: true, title: 'Market Crash',
      body: 'Prices have collapsed across the sector overnight. Traders are panicking.',
      options: [
        o('Bail out the traders.', { gold: -16, economy: 2, morale: -1 }, 'The markets steady, paid for by the treasury.'),
        o('Let the market fall.', { economy: -5, gold: 8 }, 'You sell before the bottom. Everyone else does not.'),
        o('Stockpile cheap ore.', { ore: 12, gold: -12, economy: -3 }, 'Your warehouses fill while the economy stalls.')
      ]
    },
    {
      id: 'fleet_mutiny', art: 'fleet', crisis: true, title: 'Mutiny in the Fleet',
      body: 'The crew of your flagship refuses orders until their grievances are heard.',
      options: [
        o('Meet their demands.', { gold: -12, morale: 3, security: -3 }, 'The crew returns to duty, richer and bolder.'),
        o('Arrest the ringleaders.', { security: 2, morale: -5 }, 'Order is restored. Nobody on deck is smiling.'),
        o('Let the ship go.', { ships: -1, morale: 2 }, 'The mutineers fly off. The rest of the fleet relaxes.')
      ]
    },
    {
      id: 'rust_plague', art: 'medical', crisis: true, title: 'Rust Plague',
      body: 'A metal-eating microbe is spreading through your hull plating.',
      options: [
        o('Burn the infected sections.', { ore: -12, security: 1, morale: -1 }, 'The spread stops, along with a lot of good metal.'),
        o('Quarantine the docks.', { economy: -4, security: 1 }, 'Trade slows to a crawl while the docks are scrubbed.'),
        o('Research a cure.', { gold: -16, energy: 1 }, 'The cure works. The labs send a large bill.')
      ]
    },
    {
      id: 'pirate_ultimatum', art: 'pirates', crisis: true, title: 'Pirate Ultimatum',
      body: 'A pirate armada demands tribute, or it will blockade your trade lanes.',
      options: [
        o('Pay the tribute.', { gold: -16, security: 1 }, 'The armada leaves, for now.'),
        o('Fight them off.', { ships: -1, security: 3, morale: -1 }, 'One ship is lost, but the lanes stay open.'),
        o('Accept the blockade.', { economy: -5, energy: 2 }, 'Trade stops. At least the engines rest.')
      ]
    },
    {
      id: 'dimming_star', art: 'storm', crisis: true, title: 'Dimming Star',
      body: "Your star's output has dropped. Every system is running on less.",
      options: [
        o('Ration power.', { energy: 2, morale: -3, economy: -2 }, 'The lights stay on, barely.'),
        o('Burn ore for heat.', { ore: -16, morale: 1 }, 'Furnaces roar. The ore stockpile shrinks.'),
        o('Keep everything running.', { energy: -5, economy: 2 }, 'Factories keep working while the batteries drain.')
      ]
    },
    {
      id: 'water_contamination', art: 'medical', crisis: true, title: 'Water Contamination',
      body: 'A toxin has slipped into the ice-melt tanks. Every district is waiting for clean water.',
      options: [
        o('Flush the reserves.', { ore: -16, security: 1 }, 'The toxin is gone. So is a month of ice.'),
        o('Ration every district.', { morale: -5, economy: 2 }, 'The taps run slowly, but the contamination stays contained.'),
        o('Buy clean water off-world.', { gold: -16, energy: 1 }, 'The cargo arrives in time. The treasury takes the hit.')
      ]
    },
    {
      id: 'crop_blight', art: 'medical', crisis: true, title: 'Crop Blight',
      body: 'A fungus is spreading through the habitat gardens. The next harvest is at risk.',
      options: [
        o('Burn the infected gardens.', { ore: -12, energy: 2, morale: -2 }, 'The fungus is stopped, but the gardens are lost.'),
        o('Save seed for next season.', { economy: -5, morale: 2 }, 'The harvest is delayed while seed stock is set aside.'),
        o('Buy imported food.', { gold: -16, economy: 1 }, 'Imports keep the markets supplied, at a steep price.')
      ]
    },
    {
      id: 'navigation_blackout', art: 'storm', crisis: true, title: 'Navigation Blackout',
      body: 'A relay failure has blinded the main shipping lanes. Supply ships are already overdue.',
      options: [
        o('Power down nonessential systems.', { energy: -6, security: 3 }, 'The relay comes back online, but several districts lose power.'),
        o('Guide ships by hand.', { morale: -5, energy: 2 }, 'The ships arrive safely. The crews are exhausted.'),
        o('Hire private navigators.', { gold: -12, economy: 1, security: -1 }, 'Trade resumes, but the navigators charge a premium and patrols thin out.')
      ]
    },
    {
      id: 'night_school', art: 'academy', title: 'Night School',
      body: 'Retired pilots offer to teach anyone who turns up. All they need is a room.',
      options: [
        o('Give them the old hangar.', { morale: 5, economy: -2 }, 'Every seat is taken. The merchants who rented the hangar have to move out.'),
        o('Ask them to train gunners.', { security: 5, morale: -2 }, 'Your gunners improve quickly. Everyone else is told to come back next year.'),
        o('Sell places to other worlds.', { gold: 16, security: -1 }, 'Foreign students pay well. They also look around a lot.')
      ]
    },
    {
      id: 'border_wedding', art: 'diplomat', title: 'A Border Wedding',
      body: 'One of your pilots is marrying a pilot from a rival world. Both families want to host.',
      options: [
        o('Host the wedding.', { morale: 5, gold: -8 }, 'Two crews dance until the lights come back on. You pay for the broken glasses.'),
        o('Hold it on the border.', { security: 5, energy: -2 }, 'Both fleets attend. For one night, nobody aims at anybody.'),
        o('Let the rival host.', { economy: 4, morale: -1 }, 'Your guests come home with trade contracts. Your own cooks are offended.')
      ]
    },
    {
      id: 'surprise_census', art: 'crowd', title: 'The Surprise Census',
      body: 'The first census in thirty years finds 4,000 people living in decks marked as empty.',
      options: [
        o('Register everyone.', { economy: 5, gold: -8 }, 'The paperwork costs a fortune. Within a month, new shops line the corridor.'),
        o('Offer them work in the mines.', { ore: 20, morale: -2 }, 'Ore output jumps. Some say it was not really an offer.'),
        o('Lose the report.', { morale: 5, security: -2 }, 'The hidden decks send you a cake. The guards would have liked to know.')
      ]
    },
    {
      id: 'frozen_docks', art: 'ice', crisis: true, title: 'Frozen Docks',
      body: 'A coolant tank has burst and locked the main docks in ice. Forty haulers cannot leave.',
      options: [
        o('Thaw them with the reactor.', { energy: -5, economy: 2 }, 'The haulers leave on time. The reactor needs weeks to recover.'),
        o('Cut them out by hand.', { morale: -5, ore: 8 }, 'It takes every crew all night. The hulls you could not save go for scrap.'),
        o('Wait for the thaw.', { economy: -5, energy: 2 }, 'Trade waits too. At least the reactor gets a rest.')
      ]
    },
    {
      id: 'silent_visitor', art: 'alien', crisis: true, title: 'The Silent Visitor',
      body: 'An unknown ship has stopped beside your habitat ring. It answers no calls, and families are packing.',
      options: [
        o('Escort it away.', { ships: -1, security: 2 }, 'It leaves, and the ring is safe. The ship you sent with it never comes back.'),
        o('Turn off the lights and wait.', { economy: -3, morale: -2, energy: 2 }, 'Nine dark days later, it moves on. Nobody worked, and nobody slept.'),
        o('Send it a gift of ore.', { ore: -16, energy: 1 }, 'It takes the ore, leaves behind a warm, humming sphere, and goes.')
      ]
    },
    {
      id: 'stolen_codes', art: 'spy', crisis: true, title: 'Stolen Codes',
      body: 'Your airlock codes are for sale on three stations. Someone on board sold them.',
      options: [
        o('Change every lock.', { gold: -16, security: 1 }, 'New codes, new locks and a very long bill.'),
        o('Search every cabin.', { morale: -6, security: 3 }, 'You find the seller on the second night. Nobody forgets the first.'),
        o('Close the outer gates.', { economy: -5, security: 2 }, 'Nobody gets in. Neither does the cargo.')
      ]
    },
    {
      id: 'hauler_boycott', art: 'trade', crisis: true, title: 'The Haulers\' Boycott',
      body: 'A hauler was crushed by your dock crane. The haulers\' guild will not fly here until someone answers for it.',
      options: [
        o('Admit fault and pay.', { gold: -16, morale: 1 }, 'The guild comes back. Your people respect you for saying it out loud.'),
        o('Fly the cargo yourselves.', { energy: -6, economy: 3 }, 'The shelves stay full. The fuel tanks do not.'),
        o('Wait them out.', { economy: -6, ore: 12 }, 'The docks stand silent while unsold ore piles up in the warehouses.')
      ]
    },
    {
      id: 'detention_riot', art: 'rebels', crisis: true, title: 'Riot in the Detention Ring',
      body: 'Prisoners have taken the detention ring and its air pumps. They want to talk.',
      options: [
        o('Review every sentence.', { security: -5, morale: 2 }, 'The guards walk out unharmed. So do some people you would rather have kept.'),
        o('Storm the ring.', { morale: -5, security: 2 }, 'It is over in eleven minutes. The names are read out for a week.'),
        o('Surround it and wait.', { economy: -4, energy: -1, security: 2 }, 'They give up after twelve days. The workshops inside lose a season of orders.')
      ]
    }
  ];

  const content = {
    WORLD_TEMPLATES, STATS, RESOURCES, BUILDINGS, SHIP_COST, SPECIAL_CARDS, STATIONS, TITLES, SIGNALS, SITUATIONS
  };

  root.FleetCouncilContent = content;
  if (typeof module !== 'undefined' && module.exports) module.exports = content;
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
