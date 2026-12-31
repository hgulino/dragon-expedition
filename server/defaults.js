export const DEFAULTS = {
  machineName: 'Orient Expedition',
  port: 8080,
  // Every expedition starts with a spin of this wheel, for its first studs. Twelve slices, all equally likely. Silver x1 costs 500 a spin, purple x1 costs 500,000.
  wheel: [1000000, 100000, 200000, 150000, 250000, 100000, 500000, 150000, 200000, 100000, 250000, 150000],
  startingCredits: 250000, // studs to start with when the wheel is off ([])
  idleResetSeconds: 90,
  odds: { holdOneIn: 35, freeOneIn: 50, grandOneIn: 3000 },
  luckAfter: 12, // "Luck has arrived" plays after this many spins in a row without a real win. 0 = off
  powerSpins: 10, // how many spins the Luck, Speed and Strength on a villain's card last. 0 = cards are only for show
  grandPrizeName: 'LEGO SET',
  prizeImage: 'default', // 'default' = public/art/prize.webp, null = no picture. Set it on the Attendant page
  prizeMode: 'both', // 'both' = the Grand (filling all 15 places) wins the prize, and if nobody hits it, the highest ticket at the end of the day; 'jackpot' = only the Grand; 'ticket' = only the highest ticket
  phoneScores: true, // whether tickets from games played on a phone count for the boards and the prize
  publicUrl: '', // address in the QR codes; empty = work it out
  wifi: { name: '', pass: '' }, // shown as a "join the Wi-Fi" QR code when filled in
  screens: null, // locked list of devices that may be the main screen or button deck; null = any
  majorSeed: 10000, // in bet units; shown multiplied by the stud value and the bet multiplier in play
  ntfy: { enabled: true, server: 'https://ntfy.sh' },
};
